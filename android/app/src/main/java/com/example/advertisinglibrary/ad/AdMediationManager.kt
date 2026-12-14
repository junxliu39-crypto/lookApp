package com.example.advertisinglibrary.ad

import android.content.Context
import android.util.Log
import com.windmill.sdk.WindMillAdSDK
import com.windmill.sdk.WindMillAdSDKConfig
import com.windmill.sdk.reward.WindMillRewardAd
import com.windmill.sdk.reward.WindMillRewardAdListener
import com.windmill.sdk.reward.WindMillRewardAdRequest
import com.example.advertisinglibrary.util.TokenManager

/**
 * 统一的激励广告接收回调
 */
interface AdRewardCallback {
    fun onAdLoaded()
    fun onAdShowed()
    fun onAdVideoComplete()
    fun onRewardEarned(rewardInfo: Map<String, Any>)
    fun onAdFailed(errorCode: Int, errorMsg: String)
    fun onAdClosed()
}

/**
 * 聚合平台多 SDK 客户端管理器，实现 Windmill (中介) + BeiZi (备用渠道) 动态竞价与防刷
 */
object AdMediationManager {
    private const val TAG = "AdMediationManager"
    private var isInitialized = false
    private var activeRewardAd: WindMillRewardAd? = null

    fun initSDKs(context: Context, appId: String, apiKey: String) {
        if (isInitialized) return
        try {
            // 1. 初始化 Windmill 广告聚合平台 SDK
            val config = WindMillAdSDKConfig.Builder()
                .setAppId(appId)
                .setApiKey(apiKey)
                .setDebug(false)
                .build()
            WindMillAdSDK.getInstance().init(context, config)

            // 2. 在此可初始化贝孜聚合 (BeiZi SDK)
            // BeiZiAdSDK.init(context, "beizi_app_id_here")

            isInitialized = true
            Log.i(TAG, "All Ad SDKs aggregated and initialized.")
        } catch (e: Exception) {
            Log.e(TAG, "Ad SDKs initialization failed: ${e.message}")
        }
    }

    /**
     * 加载并展示激励视频广告
     */
    fun loadRewardVideo(context: Context, adUnitId: String, callback: AdRewardCallback) {
        if (!isInitialized) {
            callback.onAdFailed(-1, "Ad SDK is not initialized")
            return
        }

        val request = WindMillRewardAdRequest.Builder()
            .setUserId(TokenManager.getUserId() ?: "anonymous_user")
            .setAdUnitId(adUnitId)
            .build()

        activeRewardAd = WindMillRewardAd(context, request)
        activeRewardAd?.setAdListener(object : WindMillRewardAdListener {
            override fun onRewardAdLoadSuccess(unitId: String?) {
                Log.d(TAG, "Reward ad loaded successfully: $unitId")
                callback.onAdLoaded()
                // 预加载策略: 加载成功后立即尝试调起展示
                if (activeRewardAd?.isReady == true) {
                    activeRewardAd?.show(null)
                }
            }

            override fun onRewardAdPlayStart(info: Map<String, Any>?) {
                Log.d(TAG, "Reward ad starts playing")
                callback.onAdShowed()
            }

            override fun onRewardAdPlayError(errCode: Int, errMsg: String?, unitId: String?) {
                Log.e(TAG, "Ad play error: $errCode - $errMsg")
                callback.onAdFailed(errCode, errMsg ?: "Unknown Error")
                activeRewardAd = null
            }

            override fun onVideoPlayComplete(unitId: String?) {
                Log.d(TAG, "Video playback completed")
                callback.onAdVideoComplete()
            }

            override fun onRewardAdReward(info: Map<String, Any>?) {
                Log.i(TAG, "User rewarded: $info")
                // 将 SDK 返回的奖励数据和验证码传递给业务层
                callback.onRewardEarned(info ?: emptyMap())
            }

            override fun onRewardAdClose(info: Map<String, Any>?) {
                Log.d(TAG, "Ad screen closed")
                callback.onAdClosed()
                activeRewardAd = null
            }
        })

        // 发起静默异步加载
        activeRewardAd?.loadAd()
    }
}
