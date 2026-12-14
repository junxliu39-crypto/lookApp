const express = require('express');
const signAuthMiddleware = require('./middleware/auth');
const coinConsumer = require('./worker/coinConsumer');
const apiRouter = require('./handler/api');

const app = express();
const PORT = process.env.PORT || 8080;

// 1. 注册解析 x-www-form-urlencoded 和 json 的 body-parser 中间件
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// 跨域 CORS 支持，保证 React 前端能够顺利请求 8080 后端接口
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Sign, X-Nonce, X-Timestamp, X-Device-Id");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// 打印简易请求日志
app.use((req, res, next) => {
  console.log(`[HTTP] ${req.method} ${req.url} - ${new Date().toISOString()}`);
  next();
});

// 2. 异步启动金币批处理落库 Worker
coinConsumer.start();

// 3. 挂载免加密签名校验的公开 API 路由 (登录与下发参数及管理后台 API)
app.use('/g', (req, res, next) => {
  if (req.url === '/GetConfigs.ashx' || req.url === '/logins.ashx' || req.url.startsWith('/admin')) {
    return apiRouter(req, res, next);
  }
  next();
});

// 4. 挂载强验签和防重放的安全 API 路由
app.use('/g', signAuthMiddleware, apiRouter);

const db = require('./db');

// 5. 优雅关机监听
process.on('SIGINT', () => {
  console.log('Shutting down server gracefully...');
  coinConsumer.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down server gracefully...');
  coinConsumer.stop();
  process.exit(0);
});

// 初始化数据库与缓存后启动端口监听
db.init().then(() => {
  app.listen(PORT, () => {
    console.log(`Node.js lookapp-server running on http://localhost:${PORT}`);
  });
});
