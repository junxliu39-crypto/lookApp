package com.example.advertisinglibrary.fragment

import android.os.Bundle
import android.provider.Settings
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.fragment.app.Fragment
import androidx.lifecycle.ViewModelProvider
import com.example.advertisinglibrary.R
import com.example.advertisinglibrary.util.TokenManager

/**
 * 个人中心与师徒推广 Tab 控制器
 */
class MineFragment : Fragment() {

    private lateinit var viewModel: MineViewModel

    private lateinit var tvUserPhone: TextView
    private lateinit var tvCoinBalance: TextView
    private lateinit var tvCashBalance: TextView
    private lateinit var tvMyInviteCode: TextView
    private lateinit var tvInviterStatus: TextView
    private lateinit var layoutBindInviter: LinearLayout
    private lateinit var etInviteCode: EditText
    private lateinit var btnBindInviter: Button
    private lateinit var tvDisciplesSummary: TextView
    private lateinit var tvDisciplesList: TextView

    private lateinit var deviceId: String
    private lateinit var userId: String

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val root = inflater.inflate(R.layout.fragment_mine, container, false)
        
        tvUserPhone = root.findViewById(R.id.tv_user_phone)
        tvCoinBalance = root.findViewById(R.id.tv_coin_balance)
        tvCashBalance = root.findViewById(R.id.tv_cash_balance)
        tvMyInviteCode = root.findViewById(R.id.tv_my_invite_code)
        tvInviterStatus = root.findViewById(R.id.tv_inviter_status)
        layoutBindInviter = root.findViewById(R.id.layout_bind_inviter)
        etInviteCode = root.findViewById(R.id.et_invite_code)
        btnBindInviter = root.findViewById(R.id.btn_bind_inviter)
        tvDisciplesSummary = root.findViewById(R.id.tv_disciples_summary)
        tvDisciplesList = root.findViewById(R.id.tv_disciples_list)

        return root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        // 1. 初始化会话与设备标识
        deviceId = Settings.Secure.getString(requireContext().contentResolver, Settings.Secure.ANDROID_ID) ?: "unknown_device"
        userId = TokenManager.getUserId() ?: "1"

        // 2. 初始化 ViewModel 并开启数据观察
        viewModel = ViewModelProvider(this)[MineViewModel::class.java]
        observeViewModel()

        // 3. 按钮点击事件
        btnBindInviter.setOnClickListener {
            val code = etInviteCode.text.toString().trim()
            if (code.isEmpty()) {
                Toast.makeText(context, "请输入有效的邀请码", Toast.LENGTH_SHORT).show()
            } else {
                viewModel.bindInviter(userId, code, deviceId)
            }
        }

        // 4. 定时拉取/首次数据加载
        viewModel.fetchUserInviteCode(userId, deviceId)
        viewModel.fetchDisciples(userId, deviceId)
    }

    private fun observeViewModel() {
        // 观察个人邀请码
        viewModel.inviteCode.observe(viewLifecycleOwner) { code ->
            tvMyInviteCode.text = code
        }

        // 观察金币余额
        viewModel.coinBalance.observe(viewLifecycleOwner) { coins ->
            tvCoinBalance.text = "$coins 金币"
        }

        // 观察现金折算
        viewModel.cashBalance.observe(viewLifecycleOwner) { cash ->
            tvCashBalance.text = String.format("折合现金: %.2f 元", cash)
        }

        // 观察师傅绑定状态
        viewModel.isBoundInviter.observe(viewLifecycleOwner) { isBound ->
            if (isBound) {
                layoutBindInviter.visibility = View.GONE
                viewModel.masterPhone.value?.let { phone ->
                    tvInviterStatus.text = "已绑定师傅: $phone"
                }
            } else {
                layoutBindInviter.visibility = View.VISIBLE
                tvInviterStatus.text = "您当前尚未绑定推荐人，绑定师傅立得 1000 金币"
            }
        }

        // 观察师傅手机号变化
        viewModel.masterPhone.observe(viewLifecycleOwner) { phone ->
            if (viewModel.isBoundInviter.value == true) {
                tvInviterStatus.text = "已绑定师傅: $phone"
            }
        }

        // 观察徒弟列表与贡献信息
        viewModel.disciplesList.observe(viewLifecycleOwner) { list ->
            if (list.isEmpty()) {
                tvDisciplesSummary.text = "暂无徒弟加盟"
                tvDisciplesList.text = ""
            } else {
                tvDisciplesSummary.text = "已有 ${list.size} 位徒弟加盟，累计分成表现："
                val sb = StringBuilder()
                list.forEachIndexed { index, map ->
                    val phone = map["phone"] as? String ?: "Unknown"
                    val coins = map["contributed_coins"] as? Int ?: 0
                    sb.append("${index + 1}. 徒弟 ($phone) - 贡献金币: $coins\n")
                }
                tvDisciplesList.text = sb.toString()
            }
        }

        // 提示性消息观察
        viewModel.toastMessage.observe(viewLifecycleOwner) { msg ->
            Toast.makeText(context, msg, Toast.LENGTH_LONG).show()
        }

        viewModel.errorOccurred.observe(viewLifecycleOwner) { err ->
            android.util.Log.e("MineFragment", "Network Error: $err")
        }
    }
}
