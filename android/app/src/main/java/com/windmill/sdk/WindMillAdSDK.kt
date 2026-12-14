package com.windmill.sdk

import android.content.Context

class WindMillAdSDK {
    companion object {
        private val instance = WindMillAdSDK()
        @JvmStatic
        fun getInstance(): WindMillAdSDK = instance
    }
    fun init(context: Context, config: WindMillAdSDKConfig) {}
}
