package com.example.advertisinglibrary.activity

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.appcompat.app.AppCompatActivity
import com.example.advertisinglibrary.R
import com.example.advertisinglibrary.util.TokenManager

/**
 * 欢迎开屏页
 */
class SplashActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_splash)

        // 模拟 1.5 秒开屏，随后路由进入主页面
        Handler(Looper.getMainLooper()).postDelayed({
            // 获取并缓存设备ID指纹
            val deviceId = Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID)
            
            // 预存一个临时 Session（若无历史 Session）
            if (TokenManager.getUserId() == null) {
                TokenManager.saveSession("1", "MOCK_TOKEN_VAL_1", "HnRwKj_2026_TopSecurity_Salt")
            }

            startActivity(Intent(this, MainActivity::class.java))
            finish()
        }, 1500)
    }
}
