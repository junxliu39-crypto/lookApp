const express = require('express');
const db = require('../db');
const coinConsumer = require('../worker/coinConsumer');
const payService = require('../service/payService');

const router = express.Router();

// 1. Get ad configs
router.get('/GetConfigs.ashx', (req, res) => {
  res.json({
    code: 200,
    msg: "Success",
    data: {
      ad_strategy: {
        version: "2026070712",
        waterfall: {
          splash_ad: [
            { platform: "windmill", slot_id: "wm_sp_9918", weight: 70 },
            { platform: "beizi", slot_id: "bz_sp_0023", weight: 30 }
          ],
          reward_video: [
            { platform: "windmill", slot_id: "wm_rv_8871", weight: 60 },
            { platform: "beizi", slot_id: "bz_rv_5561", weight: 40 }
          ]
        },
        luckycat_sync_ms: 30000
      },
      withdraw_settings: {
        levels: [0.3, 1.0, 10.0, 30.0, 50.0],
        daily_limit: 100.0,
        need_binding: true
      }
    }
  });
});

// 2. User login and wallet init
router.post('/logins.ashx', async (req, res) => {
  const { phone, device_id } = req.body;

  if (!phone || !device_id) {
    return res.status(400).json({ code: 400, msg: "Phone and DeviceId are required" });
  }

  let user = await db.findUserByPhone(phone);
  if (!user) {
    user = await db.createUser(phone, device_id);
    console.log(`New user registered: ${phone}`);
  }

  res.json({
    code: 200,
    msg: "Login successful",
    data: {
      token: `TOKEN_${user.id}_SESSION`,
      user_id: user.id,
      invite_code: user.invite_code,
      session_secret: "HnRwKj_2026_TopSecurity_Salt"
    }
  });
});

// 3. Ad reward receive (async push to batch worker queue)
router.post('/AdrewardReceive.ashx', (req, res) => {
  const { user_id, action_type, relation_id } = req.body;

  const userId = parseInt(user_id, 10);
  if (isNaN(userId) || userId <= 0) {
    return res.status(400).json({ code: 400, msg: "Invalid user_id" });
  }

  let rewardCoins = 300;
  if (action_type === 'PUZZLE_BASE') {
    rewardCoins = 100;
  } else if (action_type === 'PUZZLE_DOUBLE') {
    rewardCoins = 500;
  }

  coinConsumer.pushEvent({
    user_id: userId,
    coin_change: rewardCoins,
    action_type: action_type || "WATCH_AD",
    relation_id: relation_id || ""
  });

  res.json({
    code: 200,
    msg: "Reward request queued successfully",
    data: {
      user_id: userId,
      reward_coins: rewardCoins,
      display_toast: `Gained +${rewardCoins} coins`
    }
  });
});

// 4. Client withdraw request
router.post('/withdrawalApply.ashx', async (req, res) => {
  const { user_id, amount: amountStr, channel, account } = req.body;

  const userId = parseInt(user_id, 10);
  const amount = parseFloat(amountStr);

  if (isNaN(userId) || isNaN(amount) || amount <= 0 || !account || (channel !== "WXPAY" && channel !== "ALIPAY")) {
    return res.status(400).json({ code: 400, msg: "Invalid arguments" });
  }

  const wallet = await db.getWallet(userId);
  if (!wallet) {
    return res.status(404).json({ code: 404, msg: "Wallet not found" });
  }

  const requiredCoins = Math.floor(amount * 10000);
  if (wallet.coin_balance < requiredCoins) {
    return res.status(400).json({ code: 400, msg: "Insufficient coin balance" });
  }

  // Deduct user coins immediately
  await db.updateWallet(userId, -requiredCoins);
  
  // Create pending order
  const order = await db.createWithdrawOrder(userId, amount, channel, account);

  // Auto payout for micro amounts (<= 1.0 RMB)
  if (amount <= 1.0) {
    let payResult;
    try {
      if (channel === 'WXPAY') {
        payResult = await payService.payOutToWeChat(order.order_no, order.pay_account, order.amount);
      } else if (channel === 'ALIPAY') {
        payResult = await payService.payOutToAlipay(order.order_no, order.pay_account, order.amount);
      }
      
      if (payResult && payResult.success) {
        console.log(`[Auto Pay Success] Order ${order.order_no} auto-dispatched successfully.`);
        order.status = 2; // PAID
        await db.updateWithdrawOrderStatus(order.order_no, 2);
      } else {
        console.warn(`[Auto Pay Failure] Order ${order.order_no} payout failed: ${payResult ? payResult.errMsg : 'unknown error'}`);
      }
    } catch (payErr) {
      console.error(`[Auto Pay Fatal Error] Order ${order.order_no} failed to execute payment:`, payErr.message);
    }
  }

  res.json({
    code: 200,
    msg: "Withdrawal application submitted successfully",
    data: {
      required_coins: requiredCoins,
      withdraw_cash: amount,
      status: order.status === 2 ? "PAID" : "AUDITING"
    }
  });
});

// 5. Bind inviter
router.post('/confirmInvitation.ashx', async (req, res) => {
  const { user_id, code } = req.body;
  const userId = parseInt(user_id, 10);

  if (isNaN(userId) || !code) {
    return res.status(400).json({ code: 400, msg: "Invalid arguments" });
  }

  const result = await db.bindReferral(userId, code.trim());
  if (!result.success) {
    return res.status(400).json({ code: 400, msg: result.msg });
  }

  res.json({
    code: 200,
    msg: "Inviter bound successfully",
    data: {
      master_phone: result.data.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2")
    }
  });
});

// 6. Get invite configs
router.all('/GetUserInviteCode.ashx', async (req, res) => {
  const userIdStr = req.query.user_id || req.body.user_id;
  const userId = parseInt(userIdStr, 10);

  if (isNaN(userId)) {
    return res.status(400).json({ code: 400, msg: "Invalid user_id" });
  }

  const user = await db.findUserById(userId);
  if (!user) {
    return res.status(404).json({ code: 404, msg: "User not found" });
  }

  const wallet = await db.getWallet(userId);
  const referral = await db.getReferral(userId);

  let masterPhone = "";
  if (referral) {
    const master = await db.findUserById(referral.master_id);
    if (master) {
      masterPhone = master.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2");
    }
  }

  res.json({
    code: 200,
    msg: "Success",
    data: {
      invite_code: user.invite_code,
      coin_balance: wallet ? wallet.coin_balance : 0,
      cash_balance: wallet ? wallet.cash_balance : 0.0,
      is_bound_inviter: !!referral,
      master_phone: masterPhone
    }
  });
});

// 7. Get disciples
router.all('/PopularizeDisciples.ashx', async (req, res) => {
  const userIdStr = req.query.user_id || req.body.user_id;
  const userId = parseInt(userIdStr, 10);

  if (isNaN(userId)) {
    return res.status(400).json({ code: 400, msg: "Invalid user_id" });
  }

  const disciples = await db.getDisciples(userId);

  res.json({
    code: 200,
    msg: "Success",
    data: {
      disciples: disciples,
      total_count: disciples.length
    }
  });
});

// ==========================================
// Admin Operations
// ==========================================

// Get all withdraw orders
router.get('/admin/withdraw/list', async (req, res) => {
  try {
    const orders = await db.getAllWithdrawOrders();
    res.json({ code: 200, msg: "Success", data: orders });
  } catch (e) {
    res.status(500).json({ code: 500, msg: e.message });
  }
});

// Audit and execute payment
router.post('/admin/withdraw/audit', async (req, res) => {
  const { order_no, status } = req.body;
  const newStatus = parseInt(status, 10);

  if (!order_no || isNaN(newStatus)) {
    return res.status(400).json({ code: 400, msg: "Invalid arguments" });
  }

  try {
    const order = await db.findWithdrawOrder(order_no);
    if (!order) {
      return res.status(404).json({ code: 404, msg: "Order not found" });
    }

    if (order.status !== 0) {
      return res.status(400).json({ code: 400, msg: "Order already processed" });
    }

    // Approve & execute real payment
    if (newStatus === 2) {
      let payResult;
      if (order.pay_channel === 'WXPAY') {
        payResult = await payService.payOutToWeChat(order.order_no, order.pay_account, order.amount);
      } else if (order.pay_channel === 'ALIPAY') {
        payResult = await payService.payOutToAlipay(order.order_no, order.pay_account, order.amount);
      }

      if (!payResult || !payResult.success) {
        return res.status(500).json({ 
          code: 500, 
          msg: `Payment channel rejection: ${payResult ? payResult.errMsg : 'Unknown error'}` 
        });
      }

      if (payResult.orderId || payResult.batchId) {
        order.out_trade_no = payResult.orderId || payResult.batchId;
      }
    }

    await db.updateWithdrawOrderStatus(order_no, newStatus);
    res.json({ code: 200, msg: "Order status updated successfully", data: { status: newStatus } });
  } catch (e) {
    res.status(500).json({ code: 500, msg: e.message });
  }
});

// Get all registered users
router.get('/admin/users/list', async (req, res) => {
  try {
    const users = await db.getAllUsers();
    res.json({ code: 200, msg: "Success", data: users });
  } catch (e) {
    res.status(500).json({ code: 500, msg: e.message });
  }
});

module.exports = router;
