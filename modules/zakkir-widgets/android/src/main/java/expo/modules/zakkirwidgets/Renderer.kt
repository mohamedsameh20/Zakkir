package expo.modules.zakkirwidgets

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import android.icu.util.IslamicCalendar
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

internal const val PAD = 16f
private const val ROOM = 4f // above and below a line for tall Arabic letters, which are otherwise cut off
private const val LINE = 1.18f // height of a line of text, for a size of 1

/** Lays the text of the widgets over a Scene. Every size here is in dp. */
internal class Renderer(private val app: Context, private val snapshot: Snapshot?, private val now: Long) {
  private val rtl = (snapshot?.lang ?: Locale.getDefault().language) == "ar"
  private val density = app.resources.displayMetrics.density
  private val textScale = app.resources.configuration.fontScale.coerceIn(0.9f, 1.2f)
  private val moment = snapshot?.moment(now)
  private val sun = snapshot?.sun(now) ?: Sun.NOON
  private val scene = Scene.of(snapshot?.theme ?: Theme.DEFAULT, moment, sun, app.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES)

  // ---------- the five widgets ----------

  fun next(w: Float, h: Float): RemoteViews {
    val words = snapshot?.words ?: return empty(w, h)
    val next = moment ?: return empty(w, h)
    return card(w, h, words.prayers[next.index], next.progress(now), sun, time(next.at, words), launch) { countdown(next.at, it, words) }
  }

  fun azkar(w: Float, h: Float): RemoteViews {
    val set = snapshot?.azkar(now) ?: return empty(w, h)
    // Here the sun follows the reading, not the clock.
    return card(w, h, set.title, set.progress, Sun(sun.altitude, set.progress, emptyList()), set.action, openAzkar) { line(digits(set.line), it) }
  }

  fun tasbih(w: Float, h: Float): RemoteViews {
    val words = snapshot?.tasbih ?: return empty(w, h)
    val now = Tasbih.load(app)
    val text = words.items[now.item % words.items.size].text
    val done = now.count >= words.target
    val progress = (now.count.toFloat() / words.target).coerceAtMost(1f)
    val foot = if (done) words.done else digits(words.of)
    return card(w, h, digits(now.count.toString()), progress, Sun(sun.altitude, progress, emptyList()), foot, count(TasbihWidget.TAP), words.next) {
      line(text, fit(text, it, w - 2 * PAD))
    }
  }

  fun day(w: Float, h: Float): RemoteViews {
    val words = snapshot?.words ?: return empty(w, h)
    val next = moment ?: return empty(w, h)
    val prayers = words.prayers
    val header = h >= 100f // below that there is only room for the times
    val full = h >= 128f // and below this no room for the strip with the dot
    val k = if (full) (h / 160f).coerceIn(0.8f, 1.3f) else 0.8f
    val body = if (header) 62f * k else 0f
    return RemoteViews(app.packageName, R.layout.zakkir_widget_day).apply {
      base(launch)
      setViewVisibility(R.id.top, if (header) View.VISIBLE else View.GONE)
      var clear = 0f
      if (header) {
        pad(R.id.top, PAD, 13f * k - ROOM, PAD, 0f)
        pad(R.id.title, 0f, ROOM, 0f, gap)
        pad(R.id.date, 0f, ROOM, 0f, ROOM)
        val date = dates(words)
        val dateSize = 12.5f * textScale
        text(R.id.date, date.joinToString("\n"), dateSize, scene.title)
        setViewVisibility(R.id.date, if (date.isEmpty()) View.GONE else View.VISIBLE)
        val titleSize = fit(prayers[next.index], 30f * k, w - 2 * PAD - 10f - (date.maxOfOrNull { width(it, dateSize) } ?: 0f))
        val timeSize = 14.5f * k * textScale
        text(R.id.title, prayers[next.index], titleSize, scene.title)
        countdown(next.at, timeSize, words)
        clear = 13f * k + (titleSize + timeSize) * LINE + gap
      }
      times(w, h, k, body, if (full) 20f * k else 0f, clear, next, prayers)
    }
  }

  /** Today's prayers with a clock. The launcher keeps the clock going, as it does the countdown. */
  fun clock(w: Float, h: Float): RemoteViews {
    val words = snapshot?.words ?: return empty(w, h)
    val next = moment ?: return empty(w, h)
    val row = h >= 100f // below that there is only room for the clock and the next prayer
    val full = h >= 150f // and below this no room for the date and the strip with the dot
    val k = (h / 220f).coerceIn(0.8f, 1.3f)
    val body = if (row) 62f * k else 0f
    val rise = if (full) 20f * k else 0f
    val top = if (row) 13f * k else 0f
    val room = w - 2 * PAD
    return RemoteViews(app.packageName, R.layout.zakkir_widget_clock).apply {
      base(launch)
      val name = words.prayers[next.index]
      val wide = fit(name, 23f * k, room * 0.36f)
      val small = 14.5f * k * textScale
      val squeeze = if (row) 1f else min(1f, (h - gap - 2 * ROOM) / ((wide + small) * LINE)) // one cell can be very low
      val nameSize = wide * squeeze
      val leftSize = small * squeeze
      text(R.id.title, name, nameSize, scene.title)
      pad(R.id.title, 0f, ROOM, 0f, gap)
      countdown(next.at, leftSize, words)

      val date = if (full) dates(words).joinToString(if (rtl) "، " else ", ") else ""
      val dateSize = if (date.isEmpty()) 0f else fit(date, 13.5f * k * textScale, room)
      text(R.id.date, date, dateSize, scene.title)
      pad(R.id.date, 0f, ROOM, 0f, ROOM)
      setViewVisibility(R.id.date, if (date.isEmpty()) View.GONE else View.VISIBLE)

      val high = h - body - rise - top - dateSize * LINE - 2 * ROOM // left over for the clock
      val size = min(fit("12:55", 62f * k, room * 0.58f), high / LINE)
      val format = if (snapshot.h24) "HH:mm" else "h:mm"
      setCharSequence(R.id.clock, "setFormat12Hour", format)
      setCharSequence(R.id.clock, "setFormat24Hour", format)
      setTextViewTextSize(R.id.clock, TypedValue.COMPLEX_UNIT_DIP, size)
      setTextColor(R.id.clock, scene.title)

      val first = max(size * LINE, (nameSize + leftSize) * LINE + gap + 2 * ROOM)
      pad(R.id.top, PAD, if (row) top else max(0f, (h - first) / 2), PAD, 0f)
      if (row) {
        times(w, h, k, body, rise, top + first + if (date.isEmpty()) 0f else dateSize * LINE + ROOM, next, words.prayers)
      } else {
        setImageViewBitmap(R.id.art, art(Frame(w, h, k, 0f, 0f, 0f, next.progress(now), sun, rtl, null)))
      }
    }
  }

  // ---------- parts ----------

  /** The scene, and the five times on its panel. Without a panel (body = 0) they fill the widget. */
  private fun RemoteViews.times(w: Float, h: Float, k: Float, body: Float, rise: Float, clear: Float, next: Moment, prayers: List<String>) {
    val header = body > 0
    val start = scene.columnsStart(body)
    val column = (w - start - 8f) / 5
    val scale = textScale * max(k, 0.9f)
    val nameSize = prayers.minOf { fit(it, 12.5f * scale, column - 6f) }
    val timeSize = fit("12:55", 12.5f * scale, column - 14f) // no larger than the names: bold is enough
    val nameGap = if (rtl) 3f else 0f
    val block = (nameSize + timeSize) * LINE + nameGap + if (scene.mark != null) 7f else 0f
    val inset = if (header) scene.inset else 0f
    val panel = (if (header) body else h) - inset
    val middle = h - inset - panel / 2
    val pill = min(block + 10f, panel - 4f) / 2
    setImageViewBitmap(R.id.art, art(Frame(
      w, h, k, body, rise, clear, next.progress(now), sun, rtl,
      Columns(start, column, next.index, middle - pill, middle + pill, rtl),
    )))

    pad(R.id.times, start, 0f, 8f, max(1f, inset + (panel - block) / 2 - 0.5f))
    removeAllViews(R.id.times)
    for (i in prayers.indices) {
      val on = i == next.index
      addView(R.id.times, RemoteViews(app.packageName, R.layout.zakkir_widget_time).apply {
        text(R.id.name, prayers[i], nameSize, scene.name(i, on, header))
        text(R.id.time, time(next.times[i]), timeSize, scene.time(i, on, header))
        pad(R.id.name, 0f, ROOM, 0f, nameGap)
        scene.mark?.let { setInt(R.id.mark, "setColorFilter", it) }
        setViewVisibility(R.id.mark, if (scene.mark == null) View.GONE else if (on) View.VISIBLE else View.INVISIBLE)
      })
    }
  }

  /** A title and a line under it, then the panel with one more line written on it. With `skip`, also a button that moves the Tasbih on. */
  private fun card(
    w: Float, h: Float, title: String, progress: Float, sun: Sun, foot: String, open: PendingIntent,
    skip: String? = null, under: RemoteViews.(Float) -> Unit,
  ) =
    RemoteViews(app.packageName, R.layout.zakkir_widget_card).apply {
      base(open)
      val tall = h >= 106f
      val k = (min(w, h) / 150f).coerceIn(0.72f, 1.35f)
      val titleSize = fit(title, if (tall) 34f * k else min(26f, h * 0.36f), w - 2 * PAD)
      val subSize = (if (tall) 15f * k else 13.5f) * textScale
      val lines = (titleSize + subSize) * LINE + gap
      text(R.id.title, title, titleSize, scene.title)
      pad(R.id.title, 0f, ROOM, 0f, gap)
      under(subSize)
      val body = if (tall) 46f * k else 0f
      setImageViewBitmap(R.id.art, art(Frame(w, h, k, body, if (tall) 22f * k else 0f, 14f * k + lines, progress, sun, rtl, null)))
      setViewVisibility(R.id.foot, if (tall) View.VISIBLE else View.GONE)
      if (tall) {
        val size = 19f * k
        val start = scene.footStart(body)
        val end = max(PAD, if (scene.inset > 0) start else PAD)
        text(R.id.foot, foot, fit(foot, size, w - start - end), scene.foot)
        pad(R.id.foot, start, ROOM, end, scene.inset + (body - scene.inset - size * LINE) / 2)
        pad(R.id.top, PAD, 14f * k - ROOM, PAD, 0f)
        if (skip != null) {
          val above = (body - scene.inset - 24f) / 2 // the arrow is 24 high, and the space around it can be tapped too
          val edge = if (rtl || scene.inset > 0) start else PAD
          setViewVisibility(R.id.skip, View.VISIBLE)
          setInt(R.id.skip, "setColorFilter", scene.foot)
          setContentDescription(R.id.skip, skip)
          pad(R.id.skip, if (rtl) edge else 20f, above, if (rtl) 20f else edge, above + scene.inset)
          setOnClickPendingIntent(R.id.skip, count(TasbihWidget.SKIP))
        }
      } else {
        pad(R.id.top, PAD, max(0f, (h - lines) / 2 - ROOM), PAD, 0f)
      }
    }

  /** Before the app was first opened, or two months after it last was. */
  private fun empty(w: Float, h: Float) = RemoteViews(app.packageName, R.layout.zakkir_widget_card).apply {
    base(launch)
    setImageViewBitmap(R.id.art, art(Frame(w, h, 1f, 0f, 0f, 0f, 0f, sun, rtl, null)))
    val tall = h >= 106f
    val name = app.getString(R.string.zakkir_widget_app)
    text(R.id.title, name, fit(name, if (tall) 28f else 18f, w - 2 * PAD), scene.title)
    pad(R.id.title, 0f, ROOM, 0f, gap)
    line(app.getString(R.string.zakkir_widget_empty), 13.5f * textScale)
    setViewVisibility(R.id.foot, View.GONE)
    pad(R.id.top, PAD, if (tall) 12f else 2f, PAD, 0f)
  }

  /** Under a title. Arabic letters reach further down, as in الصباح. */
  private val gap = if (rtl) 6f else 2f

  private fun RemoteViews.base(open: PendingIntent) {
    setInt(R.id.root, "setLayoutDirection", if (rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR)
    setOnClickPendingIntent(R.id.root, open)
  }

  private fun RemoteViews.text(id: Int, value: String, size: Float, color: Int) {
    setTextViewText(id, value)
    setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_DIP, size)
    setTextColor(id, color)
  }

  private fun RemoteViews.line(value: String, size: Float) {
    text(R.id.sub, value, size, scene.countdown)
    setViewVisibility(R.id.sub, View.VISIBLE)
    setViewVisibility(R.id.countdown, View.GONE)
    pad(R.id.sub, 0f, 0f, 0f, ROOM)
  }

  /** Ticks by itself in the launcher, without waking the app. */
  private fun RemoteViews.countdown(at: Long, size: Float, words: Words) {
    setChronometer(R.id.countdown, SystemClock.elapsedRealtime() + at - now, words.countdown, true)
    setChronometerCountDown(R.id.countdown, true)
    setTextViewTextSize(R.id.countdown, TypedValue.COMPLEX_UNIT_DIP, size)
    setTextColor(R.id.countdown, scene.countdown)
    setViewVisibility(R.id.countdown, View.VISIBLE)
    pad(R.id.countdown, 0f, 0f, 0f, ROOM)
  }

  private fun RemoteViews.pad(id: Int, left: Float, top: Float, right: Float, bottom: Float) {
    fun px(x: Float) = (x * density).roundToInt()
    setViewPadding(id, px(left), px(top), px(right), px(bottom))
  }

  /** Text is set in the phone's own font: Android does not let widgets bring theirs. */
  private val ruler = Paint().apply { typeface = Typeface.DEFAULT_BOLD; textSize = 100f } // small sizes measure too short
  private fun width(value: String, size: Float) = ruler.measureText(value) * size / 100f * 1.03f
  private fun fit(value: String, size: Float, room: Float) = min(size, size * room / width(value, size))

  /** The scene, with the corners the launcher uses. */
  private fun art(f: Frame): Bitmap {
    val scale = min(density, 3f)
    fun blank() = Bitmap.createBitmap(max(1, (f.w * scale).roundToInt()), max(1, (f.h * scale).roundToInt()), Bitmap.Config.ARGB_8888)
    val square = blank()
    scene.draw(Canvas(square).apply { scale(scale, scale) }, f)
    val round = blank()
    val corner = min(f.h / 2, corner()) * scale
    Canvas(round).drawRoundRect(0f, 0f, round.width.toFloat(), round.height.toFloat(), corner, corner, Paint(Paint.ANTI_ALIAS_FLAG).apply {
      shader = BitmapShader(square, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    })
    square.recycle()
    return round
  }

  private fun corner() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
    app.resources.getDimension(android.R.dimen.system_app_widget_background_radius) / density
  } else {
    22f
  }

  // ---------- words and numbers ----------

  private fun digits(text: String) = text.map { c ->
    val d = Character.digit(c, 10)
    if (d < 0) c else if (snapshot?.arabicDigits == true) '٠' + d else '0' + d
  }.joinToString("")

  private fun format(pattern: String, at: Long, locale: Locale) = digits(SimpleDateFormat(pattern, locale).format(Date(at)))

  /** With `words`, says morning or evening too. */
  private fun time(at: Long, words: Words? = null): String {
    if (snapshot?.h24 == true) return format("HH:mm", at, Locale.US)
    val morning = Calendar.getInstance().apply { timeInMillis = at }.get(Calendar.AM_PM) == Calendar.AM
    return format("h:mm", at, Locale.US) + if (words == null) "" else if (morning) " ${words.am}" else " ${words.pm}"
  }

  /** The dates chosen in the widget settings. */
  private fun dates(words: Words) = listOfNotNull(
    if (snapshot?.date == "both" || snapshot?.date == "gregorian") gregorian() else null,
    if (snapshot?.date == "both" || snapshot?.date == "hijri") hijri(words) else null,
  )

  // Egypt's month names (ديسمبر), as in the app.
  private fun gregorian() = format("EEE d MMM", now, if (rtl) Locale("ar", "EG") else Locale.UK)

  private fun hijri(words: Words): String {
    val calendar = IslamicCalendar().apply {
      calculationType = IslamicCalendar.CalculationType.ISLAMIC_UMALQURA
      timeInMillis = now
      add(android.icu.util.Calendar.DAY_OF_MONTH, snapshot?.hijriAdjust ?: 0)
    }
    val month = words.hijri[calendar.get(android.icu.util.Calendar.MONTH)]
    return digits("${calendar.get(android.icu.util.Calendar.DAY_OF_MONTH)} $month")
  }

  // ---------- taps ----------

  private fun activity(code: Int, intent: Intent) =
    PendingIntent.getActivity(app, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

  private val launch: PendingIntent by lazy {
    activity(1, app.packageManager.getLaunchIntentForPackage(app.packageName) ?: Intent().setPackage(app.packageName))
  }

  /** Handled by TasbihWidget, without opening the app. */
  private fun count(action: String): PendingIntent = PendingIntent.getBroadcast(
    app, 3, Intent(app, TasbihWidget::class.java).setAction(action).addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private val openAzkar: PendingIntent by lazy { activity(2, appScreen(app, "azkar")) }
}

/** App.tsx turns this address into a screen: "azkar" for the azkar of the hour, "widgets" for the widget settings. */
internal fun appScreen(context: Context, screen: String): Intent =
  Intent(Intent.ACTION_VIEW, Uri.parse("zakkir://$screen")).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
