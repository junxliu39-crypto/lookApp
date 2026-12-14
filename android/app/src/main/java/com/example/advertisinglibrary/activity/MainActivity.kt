package com.example.advertisinglibrary.activity

import android.os.Bundle
import android.widget.Button
import androidx.appcompat.app.AppCompatActivity
import androidx.fragment.app.Fragment
import com.example.advertisinglibrary.R
import com.example.advertisinglibrary.fragment.MineFragment
import com.example.advertisinglibrary.fragment.PlayLetFragment
import com.example.advertisinglibrary.fragment.RedPacketFragment

/**
 * 主容器页面
 */
class MainActivity : AppCompatActivity() {

    private lateinit var btnDramaTab: Button
    private lateinit var btnTasksTab: Button
    private lateinit var btnMineTab: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        btnDramaTab = findViewById(R.id.btn_tab_drama)
        btnTasksTab = findViewById(R.id.btn_tab_tasks)
        btnMineTab = findViewById(R.id.btn_tab_mine)

        // 默认显示短剧播放页面
        switchFragment(PlayLetFragment())

        btnDramaTab.setOnClickListener {
            switchFragment(PlayLetFragment())
        }

        btnTasksTab.setOnClickListener {
            switchFragment(RedPacketFragment())
        }

        btnMineTab.setOnClickListener {
            switchFragment(MineFragment())
        }
    }

    private fun switchFragment(fragment: Fragment) {
        supportFragmentManager.beginTransaction()
            .replace(R.id.fragment_container, fragment)
            .commitAllowingStateLoss()
    }
}
