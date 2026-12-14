package com.windmill.sdk.reward

class WindMillRewardAdRequest {
    class Builder {
        fun setUserId(userId: String): Builder = this
        fun setAdUnitId(adUnitId: String): Builder = this
        fun build(): WindMillRewardAdRequest = WindMillRewardAdRequest()
    }
}
