package expo.modules.zakkirwidgets

import android.content.Context
import android.graphics.Color
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.sin

private const val DAY = 24 * 60 * 60_000L

/** See src/widgets/colors.ts for what each one is. */
internal class Colors(val bg: Int, val ink: Int, val dot: Int, val slab: Int, val on: Int, val extra: List<Int>) {
  constructor(o: JSONObject) : this(
    Color.parseColor(o.getString("bg")), Color.parseColor(o.getString("ink")), Color.parseColor(o.getString("dot")),
    Color.parseColor(o.getString("slab")), Color.parseColor(o.getString("on")), o.getJSONArray("extra").map { Color.parseColor(getString(it)) },
  )
}

internal class Theme(val scene: String, val colors: List<Colors>) {
  companion object {
    /** The app icon's colours, for before the app has been opened. */
    val DEFAULT = Theme("ink", listOf(Colors(0xFFFFD02E.toInt(), 0xFF1A1A55.toInt(), 0xFFF2412B.toInt(), 0xFF1A1A55.toInt(), 0xFFFFD02E.toInt(), emptyList())))
  }
}

/** Roughly where the sun is: its altitude in degrees, and how far it has come from Fajr (0) to Isha (1), with the prayers on the same scale. */
internal class Sun(val altitude: Float, val way: Float, val prayers: List<Float>) {
  companion object {
    val NOON = Sun(50f, 0.5f, emptyList())

    fun of(day: Day, now: Long): Sun {
      val (fajr, _, _, maghrib, isha) = day.times
      fun part(from: Long, to: Long) = (now - from).toFloat() / (to - from).coerceAtLeast(1)
      val altitude = when {
        now < fajr -> -18f - min(12f, (fajr - now) / 600_000f)
        now < day.sunrise -> -18f + 17f * part(fajr, day.sunrise)
        now < maghrib -> -1f + 51f * sin(part(day.sunrise, maghrib) * PI).toFloat()
        now < isha -> -1f - 17f * part(maghrib, isha)
        else -> -18f - min(12f, (now - isha) / 600_000f)
      }
      return Sun(altitude, part(fajr, isha), day.times.map { (it - fajr).toFloat() / (isha - fajr).coerceAtLeast(1) })
    }
  }
}

internal class Day(val times: LongArray, val sunrise: Long)

/** Where we are in the day: the next prayer, the times to show with it, and how far along we are. */
internal class Moment(val times: LongArray, val index: Int, val at: Long, private val from: Long) {
  fun progress(now: Long) = ((now - from).toFloat() / (at - from)).coerceIn(0f, 1f)

  /** From Maghrib to Fajr. */
  val night get() = index == 0 || index == 4
}

internal class AzkarSet(val title: String, val line: String, val action: String, val progress: Float, val until: Long)

internal class TasbihWords(o: JSONObject) {
  /** `index` is the dhikr's place in the app's Tasbih set. */
  class Item(val index: Int, val text: String)

  val target = o.getInt("target")
  val items = o.getJSONArray("items").map { i -> getJSONObject(i).run { Item(getInt("i"), getString("text")) } }
  val of: String = o.getString("of")
  val done: String = o.getString("done")
  val next: String = o.getString("next")
}

internal class Words(o: JSONObject) {
  val prayers = o.getJSONArray("prayers").map { getString(it) }
  val hijri = o.getJSONArray("hijri").map { getString(it) }
  val countdown: String = o.getString("in")
  val am: String = o.getString("am")
  val pm: String = o.getString("pm")
}

/** What the app last told the widgets. Written by src/widgets/snapshot.ts; change both together. */
internal class Snapshot(json: String) {
  private val o = JSONObject(json)
  val lang: String = o.getString("lang")
  val h24 = o.getBoolean("h24")
  val arabicDigits = o.getBoolean("arabicDigits")
  val hijriAdjust = o.getInt("hijriAdjust")
  val words = Words(o.getJSONObject("words"))
  val date: String = o.getString("date")
  /** Null in a snapshot from before there was a Tasbih widget. */
  val tasbih = o.optJSONObject("tasbih")?.let { TasbihWords(it) }
  val theme = o.getJSONObject("theme").run { Theme(getString("scene"), getJSONArray("colors").map { Colors(getJSONObject(it)) }) }
  private val days = o.getJSONArray("days").map { i -> getJSONObject(i).run { Day(getJSONArray("times").map { getLong(it) }.toLongArray(), getLong("sunrise")) } }
  private val sets = o.getJSONArray("sets").map { i -> getJSONArray(i).let { it.getLong(0) to it.getString(1) } }
  private val azkar = o.getJSONObject("azkar")

  /** Null once the two months of times have run out. */
  fun moment(now: Long): Moment? {
    var from = (days.firstOrNull() ?: return null).times[4] - DAY // about when Isha was last night
    for (day in days) for (i in day.times.indices) {
      val at = day.times[i]
      if (at > now) return Moment(day.times, i, at, from)
      from = at
    }
    return null
  }

  /** From the day whose noon is nearest. */
  fun sun(now: Long) = days.minByOrNull { abs(it.times[1] - now) }?.let { Sun.of(it, now) }

  fun azkar(now: Long): AzkarSet? {
    val i = sets.indexOfLast { it.first <= now }
    if (i < 0 || i == sets.lastIndex) return null
    val set = azkar.getJSONObject("sets").getJSONObject(sets[i].second)
    val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(now))
    val reading = set.getJSONObject(if (azkar.getString("day") == today) "today" else "fresh")
    return AzkarSet(
      set.getString("title"), reading.getString("line"), reading.getString("action"),
      reading.getInt("read").toFloat() / set.getInt("total").coerceAtLeast(1), sets[i + 1].first,
    )
  }

  companion object {
    private const val KEY = "snapshot"
    private fun prefs(context: Context) = context.getSharedPreferences("zakkir.widgets", Context.MODE_PRIVATE)

    fun save(context: Context, json: String) = prefs(context).edit().putString(KEY, json).apply()

    /** Null before the app was first opened, or if an older version wrote something else. */
    fun load(context: Context): Snapshot? = try {
      prefs(context).getString(KEY, null)?.let { Snapshot(it) }
    } catch (_: JSONException) {
      null
    }
  }
}

private fun <T> JSONArray.map(read: JSONArray.(Int) -> T): List<T> = (0 until length()).map { read(it) }
