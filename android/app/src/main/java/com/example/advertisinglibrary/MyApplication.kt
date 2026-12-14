package com.example.advertisinglibrary

import android.app.Application
import com.example.advertisinglibrary.ad.AdMediationManager
import com.example.advertisinglibrary.util.TokenManager

class MyApplication : Application() {

    override fun onCreate() {
        super.onCreate()

        // 1. 初始化本地持久化 Token 存储器
        TokenManager.init(this)

        // 2. 初始化广告平台 SDK (传入申请的appid与apikey)
        AdMediationManager.initSDKs(
            this,
            "windmill_app_id_demo_8820",
            "windmill_apikey_demo_key_7718"
        )
    }
}
