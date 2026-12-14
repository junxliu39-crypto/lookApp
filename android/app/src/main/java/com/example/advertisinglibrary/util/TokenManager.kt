package com.example.advertisinglibrary.util

import android.content.Context
import android.content.SharedPreferences
import java.security.MessageDigest

/**
 * 封装客户端 Token 与会话加密盐的存储与获取
 */
object TokenManager {
    private const val PREF_NAME = "secure_user_prefs"
    private const val KEY_TOKEN = "auth_token"
    private const val KEY_USER_ID = "user_id"
    private const val KEY_SESSION_SECRET = "session_secret"
    
    private var sharedPreferences: SharedPreferences? = null

    fun init(context: Context) {
        sharedPreferences = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
    }

    fun saveSession(userId: String, token: String, sessionSecret: String) {
        sharedPreferences?.edit()?.apply {
            putString(KEY_USER_ID, userId)
            putString(KEY_TOKEN, token)
            putString(KEY_SESSION_SECRET, sessionSecret)
            apply()
        }
    }

    fun getUserId(): String? {
        return sharedPreferences?.getString(KEY_USER_ID, null)
    }

    fun getToken(): String? {
        return sharedPreferences?.getString(KEY_TOKEN, null)
    }

    fun getSessionSecret(): String {
        // 白盒降级静态盐: 防止未登录前请求抛空
        return sharedPreferences?.getString(KEY_SESSION_SECRET, null) ?: "HnRwKj_2026_TopSecurity_Salt"
    }

    fun clearSession() {
        sharedPreferences?.edit()?.clear()?.apply()
    }

    /**
     * 生成接口动态防篡改 MD5 签名
     * 算法公式: MD5(deviceId + nonce + timestamp + SessionSecret)
     */
    fun generateSignature(deviceId: String, nonce: String, timestamp: String): String {
        val secret = getSessionSecret()
        val rawInput = deviceId + nonce + timestamp + secret
        return try {
            val md = MessageDigest.getInstance("MD5")
            val bytes = md.digest(rawInput.toByteArray())
            bytes.joinToString("") { "%02x".format(it) }
        } catch (e: Exception) {
            ""
        }
    }
}
