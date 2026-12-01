package io.github.yasirkhan38302_sudo.twa

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlarmManager
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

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

    class AlarmBridge(private val context: Context) {

        @JavascriptInterface
        fun scheduleAlarm(timeInMillis: Long): Boolean {

            if (timeInMillis <= System.currentTimeMillis()) {
                return false
            }

            val manager = context.getSystemService(
                Context.ALARM_SERVICE
            ) as AlarmManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (!manager.canScheduleExactAlarms()) {
                    return false
                }
            }

            AlarmScheduler.schedule(context, timeInMillis)
            return true
        }

        @JavascriptInterface
        fun cancelAlarm() {
            AlarmScheduler.cancel(context)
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
