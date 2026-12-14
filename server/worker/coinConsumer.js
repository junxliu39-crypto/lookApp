const db = require('../db');

// 本地事件缓冲队列 (模拟 Kafka Topic)
const eventQueue = [];
const BATCH_SIZE = 200;
let isRunning = false;
let flushInterval = null;

/**
 * 将金币变动事件推入处理队列 (代替向 Kafka 发布消息)
 */
function pushEvent(event) {
  eventQueue.push(event);
  
  // 达到批处理阈值，自动触发落库
  if (eventQueue.length >= BATCH_SIZE) {
    flushBatch();
  }
}

/**
 * 启动常驻批处理定时拉取消费
 */
function start() {
  if (isRunning) return;
  isRunning = true;
  console.log("CoinChange batch worker started.");

  // 每 500 毫秒检查一次是否有数据并落库 (限时防饥饿)
  flushInterval = setInterval(() => {
    if (eventQueue.length > 0) {
      flushBatch();
    }
  }, 500);
}

/**
 * 停止工作池
 */
function stop() {
  if (flushInterval) {
    clearInterval(flushInterval);
  }
  isRunning = false;
  // 处理队列中残留的数据
  if (eventQueue.length > 0) {
    flushBatch();
  }
  console.log("CoinChange batch worker stopped.");
}

/**
 * 合并提交事务写入，防止行锁冲突
 */
async function flushBatch() {
  const batch = eventQueue.splice(0, BATCH_SIZE);
  if (batch.length === 0) return;

  console.log(`[Batch Worker] Processing and writing ${batch.length} coin transactions...`);
  
  // 模拟数据库事务，原子更新用户余额并写入日志明细
  for (const event of batch) {
    try {
      const { user_id, coin_change, action_type, relation_id } = event;
      
      // 1. 写入日志
      await db.insertCoinLog(user_id, coin_change, action_type, relation_id);
      
      // 2. 更新钱包余额
      await db.updateWallet(user_id, coin_change);

      // 3. 师徒关系分成派发 (如果是观看广告并且有推荐人)
      if (action_type === 'WATCH_AD' && coin_change > 0) {
        const relation = await db.getReferral(user_id);
        if (relation) {
          const masterId = relation.master_id;
          const commissionCoins = Math.floor(coin_change * 0.10); // 10% 直接推荐奖励
          
          if (commissionCoins > 0) {
            // 给师傅增加金币并记账
            await db.insertCoinLog(masterId, commissionCoins, 'REFERRAL_COMMISSION', `disciple_${user_id}`);
            await db.updateWallet(masterId, commissionCoins);
            // 累计徒弟贡献度
            await db.incrementContribution(user_id, commissionCoins);
            console.log(`[Referral Broker] Disciple ${user_id} watched ad. Master ${masterId} earned 10% commission (+${commissionCoins} coins)`);

            // 二级分成 (师爷 5% 间接推荐奖励)
            const grandRelation = await db.getReferral(masterId);
            if (grandRelation) {
              const grandmasterId = grandRelation.master_id;
              const grandCommission = Math.floor(coin_change * 0.05); // 5% 提成
              if (grandCommission > 0) {
                await db.insertCoinLog(grandmasterId, grandCommission, 'REFERRAL_COMMISSION_L2', `disciple_${user_id}`);
                await db.updateWallet(grandmasterId, grandCommission);
                console.log(`[Referral Broker] Master ${masterId} earned commission. Grandmaster ${grandmasterId} earned 5% indirect commission (+${grandCommission} coins)`);
              }
            }
          }
        }
      }
    } catch (e) {
      console.error("[Batch Worker] Write transaction error:", e);
    }
  }

  // 触发钱包与日志数据写入磁盘持久化 (仅在本地 JSON 降级有效)
  db.saveLocal('wallets');
  db.saveLocal('coinLogs');
}

module.exports = {
  pushEvent,
  start,
  stop
};
