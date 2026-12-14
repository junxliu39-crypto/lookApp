const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const redis = require('redis');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const FILE_PATHS = {
  users: path.join(DATA_DIR, 'users.json'),
  wallets: path.join(DATA_DIR, 'wallets.json'),
  coinLogs: path.join(DATA_DIR, 'coin_logs.json'),
  withdrawOrders: path.join(DATA_DIR, 'withdraw_orders.json'),
  referrals: path.join(DATA_DIR, 'referrals.json')
};

// JSON 降级数据存储
const localDb = {
  users: [],
  wallets: {},
  coinLogs: [],
  withdrawOrders: [],
  referrals: []
};

let mysqlPool = null;
let redisClient = null;
let useMySQL = false;
let useRedis = false;

// 数据库与缓存配置
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'rootpass',
  database: process.env.DB_NAME || 'lookapp',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// 加载本地 JSON 数据
function loadLocalAll() {
  for (const [key, filePath] of Object.entries(FILE_PATHS)) {
    if (fs.existsSync(filePath)) {
      try {
        const data = fs.readFileSync(filePath, 'utf-8');
        localDb[key] = JSON.parse(data);
      } catch (e) {
        console.error(`Failed to parse local JSON file ${key}:`, e);
      }
    }
  }
}

function saveLocal(key) {
  if (useMySQL) return; // 启用 MySQL 时无需写入本地 JSON
  fs.writeFile(FILE_PATHS[key], JSON.stringify(localDb[key], null, 2), 'utf-8', (err) => {
    if (err) console.error(`Error saving local database ${key}:`, err);
  });
}

// 自动加载本地 JSON
loadLocalAll();

/**
 * 数据库与缓存初始化入口
 */
async function init() {
  // 1. 尝试连接 Redis 缓存层
  try {
    redisClient = redis.createClient({ 
      url: redisUrl,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 2) {
            // 超过 2 次重试直接报错，避免连接挂起
            return new Error('Redis connection failed');
          }
          return 500; // 每隔 500ms 重试一次
        }
      }
    });
    redisClient.on('error', (err) => {
      // 捕获错误，防止未运行 Redis 服务时导致进程崩溃
      console.warn(`[Redis Client Error]`, err.message);
    });
    await redisClient.connect();
    useRedis = true;
    console.log("Connected to Redis successfully. Caching enabled.");
  } catch (e) {
    console.warn("Redis connection failed. Falling back to in-memory Cache.");
    useRedis = false;
    redisClient = null;
  }

  // 2. 尝试连接 MySQL
  try {
    mysqlPool = mysql.createPool(dbConfig);
    // 验证连接
    const conn = await mysqlPool.getConnection();
    conn.release();
    useMySQL = true;
    console.log(`Connected to MySQL successfully (${dbConfig.host}:${dbConfig.port}).`);
    
    // 初始化数据库表结构
    await createTablesIfNotExist();
  } catch (e) {
    console.warn(`MySQL connection failed: ${e.message}. Falling back to JSON file-based Database.`);
    useMySQL = false;
    mysqlPool = null;
  }
}

/**
 * 创建 MySQL 表结构 (匹配 GORM 模型)
 */
async function createTablesIfNotExist() {
  const queries = [
    `CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      phone VARCHAR(20) NOT NULL UNIQUE,
      device_id VARCHAR(100) NOT NULL,
      invite_code VARCHAR(12) NOT NULL UNIQUE,
      status TINYINT DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

    `CREATE TABLE IF NOT EXISTS user_wallets (
      user_id BIGINT UNSIGNED PRIMARY KEY,
      coin_balance INT UNSIGNED NOT NULL DEFAULT 0,
      cash_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      total_earned_cash DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      version INT UNSIGNED NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

    `CREATE TABLE IF NOT EXISTS coin_logs (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      coin_change INT NOT NULL,
      action_type VARCHAR(30) NOT NULL,
      relation_id VARCHAR(64),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_user_action (user_id, action_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

    `CREATE TABLE IF NOT EXISTS withdraw_orders (
      order_no VARCHAR(64) PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      pay_channel VARCHAR(20) NOT NULL,
      pay_account VARCHAR(128) NOT NULL,
      status TINYINT NOT NULL DEFAULT 0,
      risk_level VARCHAR(20) NOT NULL DEFAULT 'PASS',
      out_trade_no VARCHAR(64),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_user_withdraw (user_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,

    `CREATE TABLE IF NOT EXISTS referrals (
      apprentice_id BIGINT UNSIGNED PRIMARY KEY,
      master_id BIGINT UNSIGNED NOT NULL,
      total_contributed_coins INT UNSIGNED NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_master (master_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  ];

  for (const query of queries) {
    await mysqlPool.query(query);
  }
  console.log("MySQL tables verified/created successfully.");
}

module.exports = {
  init,
  saveLocal,
  
  // 1. 用户查询方法
  async findUserByPhone(phone) {
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM users WHERE phone = ?", [phone]);
      return rows[0] || null;
    }
    return localDb.users.find(u => u.phone === phone) || null;
  },

  async findUserById(userId) {
    const id = parseInt(userId, 10);
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM users WHERE id = ?", [id]);
      return rows[0] || null;
    }
    return localDb.users.find(u => u.id === id) || null;
  },

  async findUserByInviteCode(code) {
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM users WHERE invite_code = ?", [code]);
      return rows[0] || null;
    }
    return localDb.users.find(u => u.invite_code === code) || null;
  },
  
  // 2. 创建用户及钱包
  async createUser(phone, deviceId) {
    const inviteCode = `INV${Math.floor(100000 + Math.random() * 900000)}`;
    
    if (useMySQL) {
      const [result] = await mysqlPool.execute(
        "INSERT INTO users (phone, device_id, invite_code, status) VALUES (?, ?, ?, 1)",
        [phone, deviceId, inviteCode]
      );
      const userId = result.insertId;
      
      // 初始化 MySQL 钱包
      await mysqlPool.execute(
        "INSERT INTO user_wallets (user_id, coin_balance, cash_balance, total_earned_cash, version) VALUES (?, 0, 0.00, 0.00, 0)",
        [userId]
      );

      // 如果有 Redis，顺便缓存初始化
      if (useRedis) {
        await redisClient.hSet(`wallet:${userId}`, {
          coin_balance: '0',
          cash_balance: '0.00',
          total_earned_cash: '0.00',
          version: '0'
        });
      }

      return { id: userId, phone, device_id: deviceId, invite_code: inviteCode, status: 1 };
    } else {
      const user = {
        id: localDb.users.length + 1,
        phone,
        device_id: deviceId,
        invite_code: inviteCode,
        status: 1,
        created_at: new Date().toISOString()
      };
      localDb.users.push(user);
      saveLocal('users');
      
      localDb.wallets[user.id] = {
        user_id: user.id,
        coin_balance: 0,
        cash_balance: 0.0,
        total_earned_cash: 0.0,
        version: 0
      };
      saveLocal('wallets');
      return user;
    }
  },

  // 3. 钱包资产查询与缓存优化
  async getWallet(userId) {
    const id = parseInt(userId, 10);
    
    // 优先从 Redis 缓存中获取以减轻并发数据库读压力
    if (useRedis) {
      const cached = await redisClient.hGetAll(`wallet:${id}`);
      if (cached && cached.version) {
        return {
          user_id: id,
          coin_balance: parseInt(cached.coin_balance, 10),
          cash_balance: parseFloat(cached.cash_balance),
          total_earned_cash: parseFloat(cached.total_earned_cash),
          version: parseInt(cached.version, 10)
        };
      }
    }

    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM user_wallets WHERE user_id = ?", [id]);
      const wallet = rows[0] || null;
      // 写入缓存
      if (wallet && useRedis) {
        await redisClient.hSet(`wallet:${id}`, {
          coin_balance: String(wallet.coin_balance),
          cash_balance: String(wallet.cash_balance),
          total_earned_cash: String(wallet.total_earned_cash),
          version: String(wallet.version)
        });
      }
      return wallet;
    }
    return localDb.wallets[id] || null;
  },

  // 4. 更新钱包余额 (支持高并发 Redis 缓存写 + MySQL 延迟落库)
  async updateWallet(userId, coinDelta, cashDelta = 0.0) {
    const id = parseInt(userId, 10);

    if (useRedis) {
      // 针对金币与现金的 Redis 高性能原子更新
      await redisClient.hIncrBy(`wallet:${id}`, 'coin_balance', coinDelta);
      if (cashDelta !== 0) {
        await redisClient.hIncrByFloat(`wallet:${id}`, 'cash_balance', cashDelta);
        if (cashDelta > 0) {
          await redisClient.hIncrByFloat(`wallet:${id}`, 'total_earned_cash', cashDelta);
        }
      }
      await redisClient.hIncrBy(`wallet:${id}`, 'version', 1);
    }

    if (useMySQL) {
      // 延迟/异步更新 MySQL 钱包
      const totalEarnedSql = cashDelta > 0 ? ", total_earned_cash = total_earned_cash + ?" : "";
      const queryParams = cashDelta > 0 
        ? [coinDelta, cashDelta, cashDelta, id] 
        : [coinDelta, cashDelta, id];
        
      await mysqlPool.execute(
        `UPDATE user_wallets SET coin_balance = coin_balance + ?, cash_balance = cash_balance + ? ${totalEarnedSql}, version = version + 1 WHERE user_id = ?`,
        queryParams
      );
      return true;
    } else {
      const wallet = localDb.wallets[id];
      if (!wallet) return false;
      wallet.coin_balance += coinDelta;
      wallet.cash_balance += cashDelta;
      if (cashDelta > 0) {
        wallet.total_earned_cash += cashDelta;
      }
      wallet.version += 1;
      saveLocal('wallets');
      return true;
    }
  },

  // 5. 提现订单
  async createWithdrawOrder(userId, amount, channel, account) {
    const orderNo = `WD${Date.now()}${userId}`;
    
    if (useMySQL) {
      await mysqlPool.execute(
        "INSERT INTO withdraw_orders (order_no, user_id, amount, pay_channel, pay_account, status, risk_level) VALUES (?, ?, ?, ?, ?, 0, 'PASS')",
        [orderNo, userId, amount, channel, account]
      );
      return { order_no: orderNo, user_id: userId, amount, pay_channel: channel, pay_account: account, status: 0, risk_level: 'PASS' };
    } else {
      const order = {
        order_no: orderNo,
        user_id: userId,
        amount,
        pay_channel: channel,
        pay_account: account,
        status: 0,
        risk_level: 'PASS',
        created_at: new Date().toISOString()
      };
      localDb.withdrawOrders.push(order);
      saveLocal('withdrawOrders');
      return order;
    }
  },

  async updateWithdrawOrderStatus(orderNo, status) {
    if (useMySQL) {
      await mysqlPool.execute("UPDATE withdraw_orders SET status = ? WHERE order_no = ?", [status, orderNo]);
    } else {
      const order = localDb.withdrawOrders.find(o => o.order_no === orderNo);
      if (order) {
        order.status = status;
        saveLocal('withdrawOrders');
      }
    }
  },

  // 6. 金币日志明细
  async insertCoinLog(userId, coinChange, actionType, relationId) {
    if (useMySQL) {
      await mysqlPool.execute(
        "INSERT INTO coin_logs (user_id, coin_change, action_type, relation_id) VALUES (?, ?, ?, ?)",
        [userId, coinChange, actionType, relationId]
      );
    } else {
      const log = {
        id: localDb.coinLogs.length + 1,
        user_id: userId,
        coin_change: coinChange,
        action_type: actionType,
        relation_id: relationId,
        created_at: new Date().toISOString()
      };
      localDb.coinLogs.push(log);
      saveLocal('coinLogs');
    }
  },

  // 7. 师徒裂变体系
  async bindReferral(apprenticeId, masterCode) {
    const apprentice = await this.findUserById(apprenticeId);
    if (!apprentice) return { success: false, msg: "Apprentice user not found" };

    // 检查是否已绑定过推荐人
    let alreadyBound = null;
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM referrals WHERE apprentice_id = ?", [apprenticeId]);
      alreadyBound = rows[0];
    } else {
      alreadyBound = localDb.referrals.find(r => r.apprentice_id === apprenticeId);
    }
    if (alreadyBound) return { success: false, msg: "You have already bound an inviter" };

    const master = await this.findUserByInviteCode(masterCode);
    if (!master) return { success: false, msg: "Invalid invitation code" };

    // 禁止自绑定
    if (master.id === apprenticeId) {
      return { success: false, msg: "You cannot bind your own invitation code" };
    }

    if (useMySQL) {
      await mysqlPool.execute(
        "INSERT INTO referrals (apprentice_id, master_id, total_contributed_coins) VALUES (?, ?, 0)",
        [apprenticeId, master.id]
      );
    } else {
      const relation = {
        apprentice_id: apprenticeId,
        master_id: master.id,
        total_contributed_coins: 0,
        created_at: new Date().toISOString()
      };
      localDb.referrals.push(relation);
      saveLocal('referrals');
    }

    return { success: true, msg: "Inviter bound successfully", data: master };
  },

  async getReferral(apprenticeId) {
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM referrals WHERE apprentice_id = ?", [apprenticeId]);
      return rows[0] || null;
    }
    return localDb.referrals.find(r => r.apprentice_id === apprenticeId) || null;
  },

  async getDisciples(masterId) {
    const masterIdInt = parseInt(masterId, 10);
    let relations = [];

    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM referrals WHERE master_id = ?", [masterIdInt]);
      relations = rows;
    } else {
      relations = localDb.referrals.filter(r => r.master_id === masterIdInt);
    }

    const list = [];
    for (const r of relations) {
      const apprentice = await this.findUserById(r.apprentice_id);
      list.push({
        user_id: r.apprentice_id,
        phone: apprentice ? apprentice.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2") : "Unknown",
        contributed_coins: r.total_contributed_coins,
        bound_at: r.created_at
      });
    }
    return list;
  },

  async incrementContribution(apprenticeId, coins) {
    if (useMySQL) {
      await mysqlPool.execute("UPDATE referrals SET total_contributed_coins = total_contributed_coins + ? WHERE apprentice_id = ?", [coins, apprenticeId]);
    } else {
      const relation = localDb.referrals.find(r => r.apprentice_id === apprenticeId);
      if (relation) {
        relation.total_contributed_coins += coins;
        saveLocal('referrals');
      }
    }
  },

  async getAllWithdrawOrders() {
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM withdraw_orders ORDER BY created_at DESC");
      return rows;
    }
    // For local dev, map user phone and risk parameters for UI consistency
    const list = [];
    for (const o of localDb.withdrawOrders) {
      const user = await this.findUserById(o.user_id);
      list.push({
        ...o,
        user_phone: user ? user.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2") : "Unknown",
        risk_score: o.risk_level === 'PASS' ? 95 : o.risk_level === 'CHECK' ? 54 : 18
      });
    }
    return list;
  },

  async getAllUsers() {
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM users ORDER BY id ASC");
      return rows;
    }
    return localDb.users;
  },

  async findWithdrawOrder(orderNo) {
    if (useMySQL) {
      const [rows] = await mysqlPool.execute("SELECT * FROM withdraw_orders WHERE order_no = ?", [orderNo]);
      return rows[0] || null;
    }
    return localDb.withdrawOrders.find(o => o.order_no === orderNo) || null;
  }
};
