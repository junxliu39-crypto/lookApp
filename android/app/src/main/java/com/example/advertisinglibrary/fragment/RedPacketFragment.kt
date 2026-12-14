package com.example.advertisinglibrary.fragment

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.fragment.app.Fragment
import com.example.advertisinglibrary.R
import com.example.advertisinglibrary.ad.AdMediationManager
import com.example.advertisinglibrary.ad.AdRewardCallback
import com.example.advertisinglibrary.util.TokenManager

/**
 * 任务激励中心 (签到、开红包、双倍收益广告调用)
 */
class RedPacketFragment : Fragment() {

    private lateinit var tvBalance: TextView
    private lateinit var btnSignIn: Button
    private lateinit var btnDoubleCoins: Button
    private lateinit var btnStartPuzzle: Button

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val root = inflater.inflate(R.layout.fragment_redpacket, container, false)
        tvBalance = root.findViewById(R.id.tv_wallet_balance)
        btnSignIn = root.findViewById(R.id.btn_sign_in)
        btnDoubleCoins = root.findViewById(R.id.btn_double_coins)
        btnStartPuzzle = root.findViewById(R.id.btn_start_puzzle)
        return root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        btnSignIn.setOnClickListener {
            performSignIn()
        }

        btnDoubleCoins.setOnClickListener {
            triggerRewardVideo()
        }

        btnStartPuzzle.setOnClickListener {
            parentFragmentManager.beginTransaction()
                .replace(R.id.fragment_container, PuzzleFragment())
                .addToBackStack(null)
                .commitAllowingStateLoss()
        }
    }

    private fun performSignIn() {
        // TODO: 向后台 /g/AdrewardReceive.ashx 接口发送签到金币获取请求
        Toast.makeText(context, "签到成功！金币 +500", Toast.LENGTH_LONG).show()
        tvBalance.text = "账户余额: 500 金币"
        btnDoubleCoins.visibility = View.VISIBLE
    }

    private fun triggerRewardVideo() {
        Toast.makeText(context, "广告加载中，请稍候...", Toast.LENGTH_SHORT).show()
        
        // 调起聚合广告策略
        AdMediationManager.loadRewardVideo(
            requireContext(),
            "windmill_rv_unit_id_9901", // 广告位配置ID
            object : AdRewardCallback {
                override fun onAdLoaded() {
                    // 广告加载就绪由 Manager 自动调起展示
                }

                override fun onAdShowed() {
                    Log("AdReward", "Ad started playing")
                }

                override fun onAdVideoComplete() {
                    Log("AdReward", "Ad video playback completed")
                }

                override fun onRewardEarned(rewardInfo: Map<String, Any>) {
                    // 用户完整看完广告，发放翻倍收益奖励
                    Toast.makeText(context, "双倍金币奖励已发放到账！", Toast.LENGTH_LONG).show()
                    tvBalance.text = "账户余额: 1100 金币"
                    btnDoubleCoins.visibility = View.GONE
                }

                override fun onAdFailed(errorCode: Int, errorMsg: String) {
                    Toast.makeText(context, "广告载入失败 ($errorCode): $errorMsg", Toast.LENGTH_SHORT).show()
                }

                override fun onAdClosed() {
                    Log("AdReward", "Ad closed")
                }
            }
        )
    }

    private fun Log(tag: String, msg: String) {
        android.util.Log.d(tag, msg)
    }
}
