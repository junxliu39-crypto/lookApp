package com.bytedance.sdk.djx

import android.content.Context
import android.os.Handler
import android.os.Looper

object DJXSdk {
    private var initialized = false
    
    fun isInitialized(): Boolean = initialized
    
    fun asyncInit(context: Context, callback: (Boolean) -> Unit) {
        Handler(Looper.getMainLooper()).postDelayed({
            initialized = true
            callback(true)
        }, 100)
    }
}
