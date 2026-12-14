const crypto = require('crypto');

const SecretKey = "HnRwKj_2026_TopSecurity_Salt";

/**
 * 接口签名和防重放校验中间件
 */
function signAuthMiddleware(req, res, next) {
  const sign = req.headers['x-sign'];
  const nonce = req.headers['x-nonce'];
  const timestampStr = req.headers['x-timestamp'];
  const deviceId = req.headers['x-device-id'];

  // 检查必要头部参数
  if (!sign || !nonce || !timestampStr || !deviceId) {
    return res.status(401).json({ code: 401, msg: "Missing authentication headers" });
  }

  // 1. 防重放校验：请求的时间戳跟服务器时间不得偏离 30 秒以上
  const timestamp = parseInt(timestampStr, 10);
  const now = Math.floor(Date.now() / 1000);
  
  if (isNaN(timestamp) || Math.abs(now - timestamp) > 30) {
    return res.status(403).json({ code: 403, msg: "Request has expired (Replay Attack blocked)" });
  }

  // 2. 校验签名: Sign = hex(MD5(deviceId + nonce + timestampStr + SecretKey))
  const rawInput = deviceId + nonce + timestampStr + SecretKey;
  const expectedSign = crypto.createHash('md5').update(rawInput).digest('hex');

  if (sign !== expectedSign) {
    return res.status(403).json({ code: 403, msg: "Invalid request signature (Tamper detected)" });
  }

  next();
}

module.exports = signAuthMiddleware;
