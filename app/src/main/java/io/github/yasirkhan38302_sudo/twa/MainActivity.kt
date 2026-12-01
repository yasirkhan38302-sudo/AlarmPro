package io.github.yasirkhan38302_sudo.twa

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {

    private lateinit var webView: WebView

    companion object {
        private const val NOTIFICATION_PERMISSION_CODE = 101
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        requestNotificationPermission()

        webView = WebView(this)

        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = true

        webView.webViewClient = WebViewClient()

        webView.addJavascriptInterface(
            AlarmBridge(this),
            "AndroidAlarm"
        )

        setContentView(webView)

        webView.loadUrl("file:///android_asset/index.html")
    }

    private fun requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) {
                requestPermissions(
                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                    NOTIFICATION_PERMISSION_CODE
                )
            }
        }
    }

    class AlarmBridge(private val activity: Activity) {

        @JavascriptInterface
        fun scheduleAlarm(timeInMillis: Long): Boolean {

            if (timeInMillis <= System.currentTimeMillis()) {
                return false
            }

            val manager = activity.getSystemService(
                Context.ALARM_SERVICE
            ) as AlarmManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {

                if (!manager.canScheduleExactAlarms()) {

                    activity.runOnUiThread {
                        try {
                            val intent = Intent(
                                Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM
                            )

                            intent.data = Uri.parse(
                                "package:${activity.packageName}"
                            )

                            activity.startActivity(intent)

                        } catch (e: Exception) {
                            e.printStackTrace()
                        }
                    }

                    return false
                }
            }

            AlarmScheduler.schedule(activity, timeInMillis)
            return true
        }

        @JavascriptInterface
        fun cancelAlarm() {
            AlarmScheduler.cancel(activity)
        }
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}
