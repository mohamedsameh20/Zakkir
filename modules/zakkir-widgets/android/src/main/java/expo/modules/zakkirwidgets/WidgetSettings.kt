package expo.modules.zakkirwidgets

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Build
import android.os.Bundle

/** The settings button on a placed widget. It has no screen of its own: it opens the widget settings in the app. */
class WidgetSettings : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
    setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
    // Before Android 12 this runs whenever a widget is added, where opening the app would be in the way.
    // Android then also leaves the first drawing to us.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) startActivity(appScreen(this, "widgets")) else Widgets.refresh(this)
    finish()
  }
}
