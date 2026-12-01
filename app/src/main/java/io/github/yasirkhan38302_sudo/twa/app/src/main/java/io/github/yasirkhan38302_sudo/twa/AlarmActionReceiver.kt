
package io.github.yasirkhan38302_sudo.twa

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmActionReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {

        when (intent.action) {

            "STOP_ALARM" -> {
                val serviceIntent = Intent(
                    context,
                    AlarmRingingService::class.java
                )
                context.stopService(serviceIntent)
            }

            "SNOOZE_ALARM" -> {
                val serviceIntent = Intent(
                    context,
                    AlarmRingingService::class.java
                )
                context.stopService(serviceIntent)

                val snoozeTime =
                    System.currentTimeMillis() + (5 * 60 * 1000)

                AlarmScheduler.schedule(context, snoozeTime)
            }
        }
    }
}
 
