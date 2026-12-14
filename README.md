# LookApp - Incentivized Short Video & Drama Platform Codebase

本项目基于对目标 APP 静态反编译逆向分析结果，采用现代化技术栈重新构建了客户端（Android Native Kotlin）与服务端（Node.js Express）的业务骨架。

## 目录结构说明

```
F:\space\lookapp\
├── android\                    # Android 原生客户端模块
│   └── app\src\main\java\com\example\advertisinglibrary\
│       ├── ad\                 # 聚合平台多 SDK 管理器 (Windmill + BeiZi)
│       │   └── AdMediationManager.kt
│       ├── fragment\           # 核心业务界面 (短剧播放、红包任务中心等)
│       │   ├── PlayLetFragment.kt
│       │   └── RedPacketFragment.kt
│       ├── mvvm\               # MVVM 基类，封装动态验签与安全 Header 请求
│       │   └── HttpViewModel.kt
│       └── util\               # 会话管理与签名算法生成器
│           └── TokenManager.kt
└── server\                     # Node.js Express 后端微服务模块
    ├── package.json            # 模块依赖声明 (极简依赖，仅 express)
    ├── index.js                # 服务端引导程序 (运行端口监听、队列启动、路由绑定)
    ├── db.js                   # JSON文件持久化数据层 (Mock 数据库存储)
    ├── middleware\             # 中间件 (防重放、动态盐签名验证)
    │   └── auth.js
    ├── handler\                # 控制器 (登录、下发配置、激励下发、提现扣款)
    │   └── api.js
    └── worker\                 # 批量写库消费队列 (合并金币明细写入，防行锁竞争)
        └── coinConsumer.js
```

## 技术特性与设计模式

1.  **动态签名防篡改 (Anti-Tamper & Anti-Replay)**：
    *   客户端与服务端之间采用基于 `DeviceId + Nonce + Timestamp + SessionSecret` 的 MD5 动态哈希验签。
    *   服务端严格进行 $\pm 30$ 秒时区重放校验。
2.  **金币批量秒级合并更新 (Batch Transaction Sinking)**：
    *   在后台消费队列中实现批量写入。每积攒 `200` 条数据或每隔 `500ms` 执行一次数据落盘，解决热点账户的行级锁等待问题。
3.  **多广告 SDK 中介平台聚合 (Ad SDK Mediation)**：
    *   基于风车聚合 (Windmill SDK) 统一接入穿山甲、广点通、快手等平台，支持通过服务端下发 Waterfall (瀑布流) 竞价策略。
4.  **短剧内容变现 (Drama Lock Mode)**：
    *   完全桥接 ByteDance DJX SDK 播放流，结合应用本地金币/广告锁，实现商业化链路。

## 本地启动与调试指南

### 1. 启动 Node.js 后端
在命令行中执行以下命令安装依赖并运行后端服务：
```bash
cd server
npm install
npm start
```
*注：本地运行数据会自动写入 `server/data/*.json` 文件进行本地状态持久化。*

### 2. 编译 Android 客户端
*   请在 Android Studio 中打开 `android` 目录。
*   主工程采用 Kotlin 1.9+ 编写。在 `AndroidManifest.xml` 中声明 `TokenManager.init(this)` 及相关广告 Activity 即可启动调试。
