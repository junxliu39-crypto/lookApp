package com.example.advertisinglibrary.mvvm

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.advertisinglibrary.util.TokenManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.UUID

/**
 * 带有声明式 HTTP 调用和协程网络环境封装的 Base ViewModel
 */
open class HttpViewModel : ViewModel() {

    /**
     * 发起带防篡改签名的 HTTP POST 请求
     */
    fun launchHttpSecure(
        urlStr: String,
        params: Map<String, String>,
        deviceId: String,
        onSuccess: (response: String) -> Unit,
        onError: (err: Exception) -> Unit
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val url = URL(urlStr)
                val conn = url.openConnection() as HttpURLConnection
                conn.requestMethod = "POST"
                conn.connectTimeout = 5000
                conn.readTimeout = 5000
                conn.doOutput = true

                // 1. 生成防篡改与重放签名
                val nonce = UUID.randomUUID().toString().replace("-", "")
                val timestamp = (System.currentTimeMillis() / 1000).toString()
                val sign = TokenManager.generateSignature(deviceId, nonce, timestamp)

                // 2. 注入核心风控与安全请求头
                conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
                conn.setRequestProperty("X-Sign", sign)
                conn.setRequestProperty("X-Nonce", nonce)
                conn.setRequestProperty("X-Timestamp", timestamp)
                conn.setRequestProperty("X-Device-Id", deviceId)
                
                // 3. 携带用户的 Auth Token
                TokenManager.getToken()?.let {
                    conn.setRequestProperty("Authorization", "Bearer $it")
                }

                // 4. 写入 Body 负载
                val postData = StringBuilder()
                for ((key, value) in params) {
                    if (postData.isNotEmpty()) postData.append("&")
                    postData.append(URLEncoder.encode(key, "UTF-8"))
                    postData.append("=")
                    postData.append(URLEncoder.encode(value, "UTF-8"))
                }

                OutputStreamWriter(conn.outputStream).use { writer ->
                    writer.write(postData.toString())
                    writer.flush()
                }

                val responseCode = conn.responseCode
                if (responseCode == HttpURLConnection.HTTP_OK) {
                    val responseText = conn.inputStream.bufferedReader().use { it.readText() }
                    withContext(Dispatchers.Main) {
                        onSuccess(responseText)
                    }
                } else {
                    withContext(Dispatchers.Main) {
                        onError(Exception("Server returned status: $responseCode"))
                    }
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onError(e)
                }
            }
        }
    }
}
