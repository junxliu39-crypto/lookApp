const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AlipaySdk = require('alipay-sdk').default;

// 证书文件存放目录
const CERTS_DIR = path.join(__dirname, '../certs');
if (!fs.existsSync(CERTS_DIR)) {
  fs.mkdirSync(CERTS_DIR, { recursive: true });
}

// 微信商户 API 配置
const WXPAY_CONFIG = {
  appid: process.env.WXPAY_APPID || 'wx1234567890abcdef',
  mch_id: process.env.WXPAY_MCHID || '1900007031',
  serial_no: process.env.WXPAY_SERIAL_NO || '3A76C556A39FA4006198C51E6A8A41E1529D7D62', // API证书序列号
  privateKeyPath: path.join(CERTS_DIR, 'wechat_apiclient_key.pem')
};

// 支付宝商户 API 配置
const ALIPAY_CONFIG = {
  appId: process.env.ALIPAY_APP_ID || '2021000123456789',
  privateKeyPath: path.join(CERTS_DIR, 'alipay_private_key.pem'),
  alipayPublicKeyPath: path.join(CERTS_DIR, 'alipay_public_key.pem'),
  gateway: 'https://openapi.alipay.com/gateway.do'
};

// 微信V3验签加密助手
function buildWeChatV3AuthHeader(method, urlPath, body, timestamp, nonce) {
  if (!fs.existsSync(WXPAY_CONFIG.privateKeyPath)) {
    return null;
  }
  try {
    const privateKey = fs.readFileSync(WXPAY_CONFIG.privateKeyPath, 'utf8');
    const signatureStr = `${method}\n${urlPath}\n${timestamp}\n${nonce}\n${body}\n`;
    
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signatureStr);
    const signature = signer.sign(privateKey, 'base64');
    
    return `WECHATPAY2-SHA256-RSA2048 mchid="${WXPAY_CONFIG.mch_id}",nonce_str="${nonce}",signature="${signature}",timestamp="${timestamp}",serial_no="${WXPAY_CONFIG.serial_no}"`;
  } catch (e) {
    console.error("[WeChat Pay Sign Error]", e.message);
    return null;
  }
}

/**
 * 微信商家转账到零钱 (V3 API)
 */
async function payOutToWeChat(orderNo, openid, amountYuan, userName = "") {
  console.log(`[Pay Out WeChat] Requesting WeChat Batch Transfer for order: ${orderNo}, target openid: ${openid}, amount: ${amountYuan} Yuan`);

  // 微信V3转账金额以分 (Cent) 为单位，必须为整数
  const amountCents = Math.round(amountYuan * 100);
  
  if (!fs.existsSync(WXPAY_CONFIG.privateKeyPath)) {
    console.warn(`[WeChat Pay SDK Mock] Cert key not found at ${WXPAY_CONFIG.privateKeyPath}. Simulation Mode activated.`);
    return { success: true, channel: 'WXPAY', orderNo, transactionId: `WX_MOCK_TXN_${Date.now()}` };
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  const urlPath = '/v3/transfer/batches';
  const url = `https://api.mch.weixin.qq.com${urlPath}`;

  const payload = {
    appid: WXPAY_CONFIG.appid,
    out_batch_no: `BATCH_${orderNo}`,
    batch_name: 'LookApp Cashout Outflow',
    batch_remark: 'User watch rewards cashout',
    total_amount: amountCents,
    total_num: 1,
    transfer_detail_list: [
      {
        out_detail_no: orderNo,
        transfer_amount: amountCents,
        transfer_remark: 'Rewards Withdraw',
        openid: openid,
        user_name: userName || undefined
      }
    ]
  };

  const bodyStr = JSON.stringify(payload);
  const authHeader = buildWeChatV3AuthHeader('POST', urlPath, bodyStr, timestamp, nonce);

  if (!authHeader) {
    throw new Error("Failed to compile WeChat V3 Authorization Header.");
  }

  // 发起真实 https 请求到腾讯商户后台
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': authHeader,
      'User-Agent': 'LookApp Backend node client'
    },
    body: bodyStr
  });

  const resJson = await response.json();
  if (response.status === 200 || response.status === 201) {
    console.log(`[WeChat Pay SDK Success] Payout created successfully. Batch ID: ${resJson.batch_id}`);
    return {
      success: true,
      channel: 'WXPAY',
      orderNo,
      batchId: resJson.batch_id,
      createTime: resJson.create_time
    };
  } else {
    console.error(`[WeChat Pay SDK Rejected] HTTP status ${response.status}:`, resJson);
    return {
      success: false,
      channel: 'WXPAY',
      orderNo,
      errCode: resJson.code,
      errMsg: resJson.message
    };
  }
}

/**
 * 支付宝单笔转账到支付宝账户 (Aop API)
 */
async function payOutToAlipay(orderNo, alipayAccount, amountYuan, userName = "") {
  console.log(`[Pay Out Alipay] Requesting Alipay Uni-Transfer for order: ${orderNo}, target: ${alipayAccount}, amount: ${amountYuan} Yuan`);

  const hasCerts = fs.existsSync(ALIPAY_CONFIG.privateKeyPath) && fs.existsSync(ALIPAY_CONFIG.alipayPublicKeyPath);
  if (!hasCerts) {
    console.warn(`[Alipay SDK Mock] Private/Public keys not found. Simulation Mode activated.`);
    return { success: true, channel: 'ALIPAY', orderNo, transactionId: `ALI_MOCK_TXN_${Date.now()}` };
  }

  try {
    const privateKey = fs.readFileSync(ALIPAY_CONFIG.privateKeyPath, 'ascii');
    const alipayPublicKey = fs.readFileSync(ALIPAY_CONFIG.alipayPublicKeyPath, 'ascii');

    // 初始化支付宝客户端
    const alipaySdk = new AlipaySdk({
      appId: ALIPAY_CONFIG.appId,
      privateKey: privateKey,
      alipayPublicKey: alipayPublicKey,
      gateway: ALIPAY_CONFIG.gateway,
      signType: 'RSA2'
    });

    // 调用统一单笔转账接口 alipay.fund.trans.uni.transfer
    const result = await alipaySdk.exec('alipay.fund.trans.uni.transfer', {
      biz_content: {
        out_biz_no: orderNo,
        trans_amount: String(amountYuan), // 支付宝需要字符串格式
        product_code: 'TRANS_ACCOUNT_NO_PWD', // 商家转账固定模式
        biz_scene: 'DIRECT_TRANSFER',
        payee_info: {
          identity_type: 'ALIPAY_LOGON_ID', // 账户登录账号邮箱或手机
          identity: alipayAccount,
          name: userName || undefined
        },
        remark: 'LookApp Cashout Outflow'
      }
    });

    // 支付宝返回码 '10000' 代表成功
    if (result && result.code === '10000') {
      console.log(`[Alipay SDK Success] Transfer completed. Pay Date: ${result.pay_date}, Order ID: ${result.order_id}`);
      return {
        success: true,
        channel: 'ALIPAY',
        orderNo,
        orderId: result.order_id,
        payDate: result.pay_date
      };
    } else {
      console.error(`[Alipay SDK Rejected] Code ${result.code}, Sub-Code ${result.sub_code}: ${result.sub_msg}`);
      return {
        success: false,
        channel: 'ALIPAY',
        orderNo,
        errCode: result.sub_code || result.code,
        errMsg: result.sub_msg || result.msg
      };
    }
  } catch (e) {
    console.error("[Alipay SDK System Error]", e.message);
    return {
      success: false,
      channel: 'ALIPAY',
      orderNo,
      errMsg: e.message
    };
  }
}

module.exports = {
  payOutToWeChat,
  payOutToAlipay
};
