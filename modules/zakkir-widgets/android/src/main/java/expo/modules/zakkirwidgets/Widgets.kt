package expo.modules.zakkirwidgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Build
import android.os.Bundle
import android.text.format.DateFormat
import android.util.Base64
import android.util.SizeF
import android.view.View
import android.widget.FrameLayout
import android.widget.RemoteViews
import android.widget.TextClock
import java.io.ByteArrayOutputStream
import java.util.Calendar

private const val MINUTE = 60_000L

/** Draws one kind of widget at a size in dp. */
abstract class ZakkirWidget internal constructor(
  private val width: Float,
  private val height: Float,
  private val draw: Renderer.(Float, Float) -> RemoteViews,
) : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    show(context, manager, ids, Snapshot.load(context))
    Widgets.wakeLater(context)
  }

  internal fun show(context: Context, manager: AppWidgetManager, ids: IntArray, snapshot: Snapshot?) {
    val renderer = Renderer(context, snapshot, System.currentTimeMillis())
    for (id in ids) manager.updateAppWidget(id, renderer.sized(manager.getAppWidgetOptions(id)))
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
    onUpdate(context, manager, intArrayOf(id))

  @Suppress("DEPRECATION")
  private fun Renderer.sized(options: Bundle): RemoteViews {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val sizes = options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
      if (!sizes.isNullOrEmpty()) return RemoteViews(sizes.distinct().take(4).associateWith { draw(it.width, it.height) })
    }
    // Upright the widget has the smaller width and the larger height, and sideways the other way round.
    fun size(key: String, fallback: Float) = options.getInt(key).toFloat().takeIf { it > 0 } ?: fallback
    val upright = draw(size(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, width), size(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, height))
    val sideways = draw(size(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, width), size(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, height))
    return RemoteViews(sideways, upright)
  }
}

class NextPrayerWidget : ZakkirWidget(150f, 150f, { w, h -> next(w, h) })

class DayWidget : ZakkirWidget(320f, 150f, { w, h -> day(w, h) })

class DayClockWidget : ZakkirWidget(320f, 230f, { w, h -> clock(w, h) })

class AzkarWidget : ZakkirWidget(150f, 150f, { w, h -> azkar(w, h) })

/** Counts on the home screen. The app collects the taps when it next opens, see Tasbih.take. */
class TasbihWidget : ZakkirWidget(150f, 150f, { w, h -> tasbih(w, h) }) {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != TAP && intent.action != SKIP) return super.onReceive(context, intent)
    val snapshot = Snapshot.load(context)
    val words = snapshot?.tasbih ?: return
    if (intent.action == TAP) Tasbih.tap(context, words) else Tasbih.skip(context, words)
    val manager = AppWidgetManager.getInstance(context)
    show(context, manager, manager.getAppWidgetIds(ComponentName(context, TasbihWidget::class.java)), snapshot)
  }

  internal companion object {
    const val TAP = "expo.modules.zakkirwidgets.TASBIH_TAP"
    const val SKIP = "expo.modules.zakkirwidgets.TASBIH_SKIP"
  }
}

/** Redraws the widgets when a prayer passes, and when the clock, time zone or language changes. */
class WidgetClock : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = Widgets.refresh(context)
}

internal object Widgets {
  private val all = listOf(NextPrayerWidget::class.java, DayWidget::class.java, DayClockWidget::class.java, AzkarWidget::class.java, TasbihWidget::class.java)

  private fun placed(context: Context) = AppWidgetManager.getInstance(context).let { manager ->
    all.associateWith { manager.getAppWidgetIds(ComponentName(context, it)) }.filterValues { it.isNotEmpty() }
  }

  fun refresh(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    for ((widget, ids) in placed(context)) widget.getDeclaredConstructor().newInstance().onUpdate(context, manager, ids)
  }

  /** What the widgets would look like with this snapshot, as PNG data. For the widget settings; must run on the main thread. */
  fun preview(context: Context, json: String): Map<String, String> {
    val renderer = Renderer(context, Snapshot(json), System.currentTimeMillis())
    val density = context.resources.displayMetrics.density
    fun picture(widget: RemoteViews, w: Float, h: Float): String {
      val view = widget.apply(context, FrameLayout(context))
      // Older Androids leave a clock empty until it is on the screen.
      view.findViewById<TextClock>(R.id.clock)?.run { text = DateFormat.format(format12Hour, System.currentTimeMillis()) }
      val width = (w * density).toInt()
      val height = (h * density).toInt()
      view.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY))
      view.layout(0, 0, width, height)
      val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
      view.draw(Canvas(bitmap))
      val out = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
      return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }
    return mapOf(
      "next" to picture(renderer.next(160f, 160f), 160f, 160f),
      "azkar" to picture(renderer.azkar(160f, 160f), 160f, 160f),
      "tasbih" to picture(renderer.tasbih(160f, 160f), 160f, 160f),
      // web/widgets.js keeps these shapes, 2.1 to 1 and 1.4 to 1
      "day" to picture(renderer.day(336f, 160f), 336f, 160f),
      "clock" to picture(renderer.clock(336f, 240f), 336f, 240f),
    )
  }

  fun canPin(context: Context) =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported

  /** Has the launcher offer one of the widgets. */
  fun pin(context: Context, widget: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !canPin(context)) return
    val provider = when (widget) {
      "day" -> DayWidget::class.java
      "clock" -> DayClockWidget::class.java
      "azkar" -> AzkarWidget::class.java
      "tasbih" -> TasbihWidget::class.java
      else -> NextPrayerWidget::class.java
    }
    AppWidgetManager.getInstance(context).requestPinAppWidget(ComponentName(context, provider), null, null)
  }

  /**
   * Comes back at the next change, or in a quarter of an hour to roll the dot along. The countdown ticks on its own.
   * RTC without WAKEUP never wakes a sleeping phone: the alarm waits until the screen is next on.
   */
  fun wakeLater(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = PendingIntent.getBroadcast(
      context, 0, Intent(context, WidgetClock::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val now = System.currentTimeMillis()
    val snapshot = Snapshot.load(context) ?: return alarms.cancel(intent) // the app refreshes us once it has times
    val midnight = Calendar.getInstance().apply {
      timeInMillis = now
      add(Calendar.DAY_OF_MONTH, 1)
      set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis
    val change = listOfNotNull(snapshot.moment(now)?.at, snapshot.azkar(now)?.until, midnight).min()
    if (change > now + 15 * MINUTE) {
      alarms.setWindow(AlarmManager.RTC, now + 15 * MINUTE, 10 * MINUTE, intent)
    } else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
      alarms.setExact(AlarmManager.RTC, change, intent)
    } else {
      // Android may stretch this to ten minutes. Until then the countdown runs on below zero.
      alarms.setWindow(AlarmManager.RTC, change, MINUTE, intent)
    }
  }
}
