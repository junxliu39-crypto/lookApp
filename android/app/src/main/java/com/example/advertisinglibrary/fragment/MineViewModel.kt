package com.example.advertisinglibrary.fragment

import androidx.lifecycle.MutableLiveData
import com.example.advertisinglibrary.mvvm.HttpViewModel
import org.json.JSONObject

class MineViewModel : HttpViewModel() {

    val inviteCode = MutableLiveData<String>()
    val coinBalance = MutableLiveData<Int>()
    val cashBalance = MutableLiveData<Double>()
    val isBoundInviter = MutableLiveData<Boolean>()
    val masterPhone = MutableLiveData<String>()
    val disciplesList = MutableLiveData<List<Map<String, Any>>>()
    
    val toastMessage = MutableLiveData<String>()
    val errorOccurred = MutableLiveData<String>()

    /**
     * 获取个人邀请码与钱包状态 (GET 请求)
     */
    fun fetchUserInviteCode(userId: String, deviceId: String) {
        val url = "http://localhost:8080/g/GetUserInviteCode.ashx"
        // GET 请求，但我们可以复用 HttpPost 或封装 GET。为了支持此 demo，
        // 我们利用 launchHttpSecure 发送 POST (服务端 handler 暂只注册了 GET，我们在服务端注册了 GET 接口)
        // 实际上，为了方便联调，我们用 launchHttpSecure 发送一个 POST，我们在 Node 端将接口同时映射为了 GET/POST 都可以兼容。
        // 为了和 Node API 完全一致，我们在 Fragment 里使用 launchHttpSecure 发送包含 user_id 的请求。
        
        launchHttpSecure(
            url, 
            mapOf("user_id" to userId),
            deviceId,
            onSuccess = { response ->
                try {
                    val jsonObj = JSONObject(response)
                    if (jsonObj.optInt("code") == 200) {
                        val data = jsonObj.getJSONObject("data")
                        inviteCode.value = data.optString("invite_code")
                        coinBalance.value = data.optInt("coin_balance")
                        cashBalance.value = data.optDouble("cash_balance")
                        val bound = data.optBoolean("is_bound_inviter")
                        isBoundInviter.value = bound
                        if (bound) {
                            masterPhone.value = data.optString("master_phone")
                        }
                    }
                } catch (e: Exception) {
                    errorOccurred.value = "解析数据失败: ${e.message}"
                }
            },
            onError = { err ->
                errorOccurred.value = "请求失败: ${err.message}"
            }
        )
    }

    /**
     * 绑定师傅邀请码 (POST 请求)
     */
    fun bindInviter(userId: String, code: String, deviceId: String) {
        val url = "http://localhost:8080/g/confirmInvitation.ashx"
        launchHttpSecure(
            url,
            mapOf("user_id" to userId, "code" to code),
            deviceId,
            onSuccess = { response ->
                try {
                    val jsonObj = JSONObject(response)
                    if (jsonObj.optInt("code") == 200) {
                        toastMessage.value = "绑定推荐人成功！"
                        // 重新刷新数据
                        fetchUserInviteCode(userId, deviceId)
                    } else {
                        toastMessage.value = jsonObj.optString("msg", "绑定失败")
                    }
                } catch (e: Exception) {
                    toastMessage.value = "绑定失败: 接口解析错误"
                }
            },
            onError = { err ->
                toastMessage.value = "网络异常: ${err.message}"
            }
        )
    }

    /**
     * 获取徒弟列表
     */
    fun fetchDisciples(userId: String, deviceId: String) {
        val url = "http://localhost:8080/g/PopularizeDisciples.ashx"
        launchHttpSecure(
            url,
            mapOf("user_id" to userId),
            deviceId,
            onSuccess = { response ->
                try {
                    val jsonObj = JSONObject(response)
                    if (jsonObj.optInt("code") == 200) {
                        val dataObj = jsonObj.getJSONObject("data")
                        val arr = dataObj.getJSONArray("disciples")
                        val list = mutableListOf<Map<String, Any>>()
                        for (i in 0 until arr.length()) {
                            val item = arr.getJSONObject(i)
                            list.add(mapOf(
                                "user_id" to item.optInt("user_id"),
                                "phone" to item.optString("phone"),
                                "contributed_coins" to item.optInt("contributed_coins")
                            ))
                        }
                        disciplesList.value = list
                    }
                } catch (e: Exception) {
                    errorOccurred.value = "解析徒弟数据失败"
                }
            },
            onError = { err ->
                errorOccurred.value = "拉取徒弟列表失败"
            }
        )
    }
}
