package com.example.advertisinglibrary.fragment

import android.app.AlertDialog
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.Button
import android.widget.GridView
import android.widget.TextView
import android.widget.Toast
import androidx.fragment.app.Fragment
import androidx.lifecycle.ViewModelProvider
import com.example.advertisinglibrary.R
import com.example.advertisinglibrary.ad.AdMediationManager
import com.example.advertisinglibrary.ad.AdRewardCallback
import com.example.advertisinglibrary.mvvm.HttpViewModel
import com.example.advertisinglibrary.util.TokenManager
import org.json.JSONObject
import java.util.Random

/**
 * 趣味拼图小游戏控制器
 */
class PuzzleFragment : Fragment() {

    private lateinit var gvBoard: GridView
    private lateinit var btnReset: Button
    private lateinit var btnAutoWin: Button
    private lateinit var btnBack: Button

    private lateinit var httpViewModel: HttpViewModel
    private lateinit var userId: String
    private lateinit var deviceId: String

    // 拼图状态数组，0 代表空格，1-8 代表拼图块数
    private var board = arrayListOf(1, 2, 3, 4, 5, 6, 7, 8, 0)
    private lateinit var adapter: BoardAdapter

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val root = inflater.inflate(R.layout.fragment_puzzle, container, false)
        gvBoard = root.findViewById(R.id.gv_puzzle_board)
        btnReset = root.findViewById(R.id.btn_puzzle_reset)
        btnAutoWin = root.findViewById(R.id.btn_puzzle_auto_win)
        btnBack = root.findViewById(R.id.btn_puzzle_back)
        return root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        userId = TokenManager.getUserId() ?: "1"
        deviceId = Settings.Secure.getString(requireContext().contentResolver, Settings.Secure.ANDROID_ID) ?: "unknown_device"

        httpViewModel = ViewModelProvider(this)[HttpViewModel::class.java]
        
        adapter = BoardAdapter()
        gvBoard.adapter = adapter

        // 打乱拼图
        scrambleBoard()

        // 绑定单元格点击事件
        gvBoard.setOnItemClickListener { _, _, position, _ ->
            if (trySlide(position)) {
                adapter.notifyDataSetChanged()
                if (checkWin()) {
                    showWinDialog()
                }
            }
        }

        btnReset.setOnClickListener {
            scrambleBoard()
        }

        // 测试专用的快捷过关辅助按键 (方便一键通关测试)
        btnAutoWin.setOnClickListener {
            board = arrayListOf(1, 2, 3, 4, 5, 6, 7, 0, 8)
            adapter.notifyDataSetChanged()
            Toast.makeText(context, "已切换为测试通关模式，滑动数字 8 即可通关！", Toast.LENGTH_SHORT).show()
        }

        btnBack.setOnClickListener {
            // 返回上一个 Fragment
            parentFragmentManager.popBackStack()
        }
    }

    /**
     * 判断并执行滑动动作
     */
    private fun trySlide(position: Int): Boolean {
        val emptyIndex = board.indexOf(0)
        
        // 1D 转 2D 坐标
        val clickRow = position / 3
        val clickCol = position % 3
        val emptyRow = emptyIndex / 3
        val emptyCol = emptyIndex % 3

        // 判断是否相邻
        val isAdjacent = (Math.abs(clickRow - emptyRow) + Math.abs(clickCol - emptyCol)) == 1
        if (isAdjacent) {
            // 交换位置
            board[emptyIndex] = board[position]
            board[position] = 0
            return true
        }
        return false
    }

    /**
     * 判断是否拼图还原成功
     */
    private fun checkWin(): Boolean {
        val winState = listOf(1, 2, 3, 4, 5, 6, 7, 8, 0)
        return board == winState
    }

    /**
     * 随机相邻移动打乱拼图，保证 100% 可解
     */
    private fun scrambleBoard() {
        val random = Random()
        // 做 40 次随机相邻交换
        for (i in 0..40) {
            val emptyIndex = board.indexOf(0)
            val neighbors = mutableListOf<Int>()
            
            val row = emptyIndex / 3
            val col = emptyIndex % 3

            if (row > 0) neighbors.add(emptyIndex - 3) // 上
            if (row < 2) neighbors.add(emptyIndex + 3) // 下
            if (col > 0) neighbors.add(emptyIndex - 1) // 左
            if (col < 2) neighbors.add(emptyIndex + 1) // 右

            // 随机选一个邻居交换
            val luckyNeighbor = neighbors[random.nextInt(neighbors.size)]
            board[emptyIndex] = board[luckyNeighbor]
            board[luckyNeighbor] = 0
        }
        adapter.notifyDataSetChanged()
    }

    /**
     * 展示通关奖励选择弹窗
     */
    private fun showWinDialog() {
        val builder = AlertDialog.Builder(context, android.R.style.Theme_DeviceDefault_Dialog_Alert)
        builder.setTitle("挑战成功！🎉")
        builder.setMessage("恭喜您还原拼图！您可以直接收下 100 金币，或看一段激励广告翻倍领取 500 金币！")
        
        builder.setPositiveButton("直接领 100 金币") { dialog, _ ->
            claimBaseReward()
            dialog.dismiss()
            scrambleBoard()
        }

        builder.setNegativeButton("看视频领 500 金币 🎬") { dialog, _ ->
            playAdForDoubleReward()
            dialog.dismiss()
            scrambleBoard()
        }

        builder.setCancelable(false)
        builder.show()
    }

    /**
     * 直接领取基础奖励 100 金币
     */
    private fun claimBaseReward() {
        val url = "http://localhost:8080/g/AdrewardReceive.ashx"
        val params = mapOf(
            "user_id" to userId,
            "action_type" to "PUZZLE_BASE",
            "relation_id" to "puzzle_${System.currentTimeMillis()}"
        )
        httpViewModel.launchHttpSecure(url, params, deviceId, 
            onSuccess = { response ->
                try {
                    val jsonObj = JSONObject(response)
                    val toast = jsonObj.optJSONObject("data")?.optString("display_toast") ?: "金币领取成功"
                    Toast.makeText(context, toast, Toast.LENGTH_SHORT).show()
                } catch (e: Exception) {
                    Toast.makeText(context, "领取奖励成功！", Toast.LENGTH_SHORT).show()
                }
            },
            onError = { err ->
                Toast.makeText(context, "网络异常: ${err.message}", Toast.LENGTH_SHORT).show()
            }
        )
    }

    /**
     * 播放广告以获取翻倍 500 金币
     */
    private fun playAdForDoubleReward() {
        Toast.makeText(context, "正在为您加载视频广告...", Toast.LENGTH_SHORT).show()
        
        AdMediationManager.loadRewardVideo(requireContext(), "wm_rv_8871", object : AdRewardCallback {
            override fun onAdLoaded() {
                // 广告加载成功，AdMediationManager 会自动调起展示
            }

            override fun onAdShowed() {}

            override fun onAdVideoComplete() {
                // 视频完播，调用后台获取 500 金币翻倍奖励
                claimDoubleReward()
            }

            override fun onRewardEarned(rewardInfo: Map<String, Any>) {
                // 奖励回调
            }

            override fun onAdFailed(errorCode: Int, errorMsg: String) {
                Toast.makeText(context, "广告加载失败，自动发放基础 100 金币奖励", Toast.LENGTH_SHORT).show()
                claimBaseReward()
            }

            override fun onAdClosed() {}
        })
    }

    /**
     * 请求后台获取翻倍奖励 (500 金币)
     */
    private fun claimDoubleReward() {
        val url = "http://localhost:8080/g/AdrewardReceive.ashx"
        val params = mapOf(
            "user_id" to userId,
            "action_type" to "PUZZLE_DOUBLE",
            "relation_id" to "puzzle_double_${System.currentTimeMillis()}"
        )
        httpViewModel.launchHttpSecure(url, params, deviceId, 
            onSuccess = { response ->
                try {
                    val jsonObj = JSONObject(response)
                    val toast = jsonObj.optJSONObject("data")?.optString("display_toast") ?: "金币翻倍领取成功"
                    Toast.makeText(context, toast, Toast.LENGTH_SHORT).show()
                } catch (e: Exception) {
                    Toast.makeText(context, "恭喜获得金币翻倍 +500！", Toast.LENGTH_SHORT).show()
                }
            },
            onError = { err ->
                Toast.makeText(context, "奖励申领失败，网络请求故障: ${err.message}", Toast.LENGTH_SHORT).show()
            }
        )
    }

    /**
     * 拼图适配器
     */
    inner class BoardAdapter : BaseAdapter() {
        override fun getCount(): Int = board.size
        override fun getItem(position: Int): Any = board[position]
        override fun getItemId(position: Int): Long = position.toLong()

        override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
            val tv = if (convertView == null) {
                TextView(context).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        240 // 高度固定
                    )
                    gravity = Gravity.CENTER
                    textSize = 24f
                    setTypeface(null, android.graphics.Typeface.BOLD)
                }
            } else {
                convertView as TextView
            }

            val num = board[position]
            if (num == 0) {
                // 空白格
                tv.text = ""
                tv.setBackgroundColor(android.graphics.Color.TRANSPARENT)
            } else {
                // 拼图块，黑底金字
                tv.text = num.toString()
                tv.setTextColor(android.graphics.Color.parseColor("#FFC107"))
                tv.setBackgroundColor(android.graphics.Color.parseColor("#262626"))
            }

            return tv
        }
    }
}
