package com.windmill.sdk.reward

interface WindMillRewardAdListener {
    fun onRewardAdLoadSuccess(unitId: String?)
    fun onRewardAdPlayStart(info: Map<String, Any>?)
    fun onRewardAdPlayError(errCode: Int, errMsg: String?, unitId: String?)
    fun onVideoPlayComplete(unitId: String?)
    fun onRewardAdReward(info: Map<String, Any>?)
    fun onRewardAdClose(info: Map<String, Any>?)
}
