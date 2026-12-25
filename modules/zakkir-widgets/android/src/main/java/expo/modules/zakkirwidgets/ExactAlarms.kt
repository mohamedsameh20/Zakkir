package expo.modules.zakkirwidgets

import android.app.AlarmManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings

/** The "Alarms & reminders" permission, without which Android 12 and later may deliver prayer notifications late. */
internal object ExactAlarms {
  fun allowed(context: Context) = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
    (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()

  /** Opens the system screen where it is turned on. There is no dialog for it. */
  fun ask(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    val app = Uri.parse("package:${context.packageName}")
    fun open(action: String) = context.startActivity(Intent(action, app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    try {
      open(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
    } catch (_: ActivityNotFoundException) {
      open(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
    }
  }
}
