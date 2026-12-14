package com.windmill.sdk

class WindMillAdSDKConfig {
    class Builder {
        fun setAppId(appId: String): Builder = this
        fun setApiKey(apiKey: String): Builder = this
        fun setDebug(debug: Boolean): Builder = this
        fun build(): WindMillAdSDKConfig = WindMillAdSDKConfig()
    }
}
