package com.windmill.sdk.reward

import android.content.Context
import android.os.Handler
import android.os.Looper

class WindMillRewardAd(private val context: Context, private val request: WindMillRewardAdRequest) {
    
    var isReady: Boolean = false
    private var listener: WindMillRewardAdListener? = null
    private val handler = Handler(Looper.getMainLooper())

    fun setAdListener(listener: WindMillRewardAdListener) {
        this.listener = listener
    }

    fun loadAd() {
        // 模拟广告加载过程：300ms 后触发加载成功
        handler.postDelayed({
            isReady = true
            listener?.onRewardAdLoadSuccess("mock_unit_id")
        }, 300)
    }

    fun show(options: Map<String, Any>?) {
        if (!isReady) return
        
        // 模拟广告播放动作
        listener?.onRewardAdPlayStart(emptyMap())
        
        // 模拟广告视频播放完毕并派发金币收益证书
        handler.postDelayed({
            listener?.onVideoPlayComplete("mock_unit_id")
            listener?.onRewardAdReward(mapOf("reward_verify" to true))
            
            // 模拟用户关闭广告界面
            handler.postDelayed({
                listener?.onRewardAdClose(emptyMap())
            }, 100)
        }, 500)
    }
}
