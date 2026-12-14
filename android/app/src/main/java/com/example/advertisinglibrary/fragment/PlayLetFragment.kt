package com.example.advertisinglibrary.fragment

import android.os.Bundle
import android.util.Log
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.Toast
import androidx.fragment.app.Fragment
import com.bytedance.sdk.djx.DJXSdk
import com.bytedance.sdk.djx.core.DJXWidgetFactory
import com.example.advertisinglibrary.R

/**
 * 沉浸式短剧播放与解锁模块 (集成 ByteDance 穿山甲短剧 DJX SDK)
 */
class PlayLetFragment : Fragment() {

    private var dramaContainer: FrameLayout? = null

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val root = inflater.inflate(R.layout.fragment_playlet, container, false)
        dramaContainer = root.findViewById(R.id.drama_container)
        return root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        
        // 检查并异步初始化短剧 SDK
        if (!DJXSdk.isInitialized()) {
            initDJXSdkAsync()
        } else {
            embedDramaWidget()
        }
    }

    private fun initDJXSdkAsync() {
        Log.i("PlayLetFragment", "Initializing DJX SDK Async...")
        DJXSdk.asyncInit(requireContext()) { success ->
            if (success) {
                Log.d("PlayLetFragment", "DJX SDK initialized successfully")
                embedDramaWidget()
            } else {
                Log.e("PlayLetFragment", "DJX SDK initialization failed")
                Toast.makeText(context, "短剧加载失败，请重试", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun embedDramaWidget() {
        if (context == null || dramaContainer == null) return
        
        try {
            // 通过 SDK 工厂创建包含自动滑屏和锁集变现的 DramaList 组件
            val dramaWidget = DJXWidgetFactory.createDramaListWidget(
                requireActivity(),
                "drama_main_list_tab" // 后台配置的频道ID
            )
            
            childFragmentManager.beginTransaction()
                .replace(R.id.drama_container, dramaWidget)
                .commitAllowingStateLoss()
        } catch (e: Exception) {
            Log.e("PlayLetFragment", "Failed to embed drama list widget: ${e.message}")
        }
    }
}
