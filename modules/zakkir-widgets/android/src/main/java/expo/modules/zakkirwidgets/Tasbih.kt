package expo.modules.zakkirwidgets

import android.content.Context
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** The dhikr being counted (its place in the snapshot's list) and how many times so far. */
internal class Tasbih(val item: Int, val count: Int) {
  /** The widget's own count. It starts over each day, like the azkar in the app. */
  companion object {
    private fun prefs(context: Context) = context.getSharedPreferences("zakkir.tasbih", Context.MODE_PRIVATE)
    private fun today() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    @Synchronized
    fun load(context: Context): Tasbih = prefs(context).run {
      if (getString("day", null) == today()) Tasbih(getInt("item", 0), getInt("count", 0)) else Tasbih(0, 0)
    }

    /** After the target, the next tap is the first of the next dhikr. */
    @Synchronized
    fun tap(context: Context, words: TasbihWords) {
      val now = load(context)
      val next = if (now.count >= words.target) Tasbih((now.item + 1) % words.items.size, 1) else Tasbih(now.item % words.items.size, now.count + 1)
      val taps = taps(context)
      val key = words.items[next.item].index.toString()
      save(context, next, taps.put(key, taps.optInt(key) + 1))
    }

    @Synchronized
    fun skip(context: Context, words: TasbihWords) =
      save(context, Tasbih((load(context).item + 1) % words.items.size, 0), taps(context))

    /** Today's taps that the app has not heard of yet, by place in its own Tasbih set. They are handed over once. */
    @Synchronized
    fun take(context: Context): Map<String, Int> {
      val taps = taps(context)
      if (taps.length() > 0) prefs(context).edit().remove("taps").apply()
      return taps.keys().asSequence().associateWith { taps.getInt(it) }
    }

    private fun taps(context: Context) = prefs(context).run {
      JSONObject(if (getString("day", null) == today()) getString("taps", null) ?: "{}" else "{}")
    }

    private fun save(context: Context, now: Tasbih, taps: JSONObject) = prefs(context).edit()
      .putString("day", today()).putInt("item", now.item).putInt("count", now.count).putString("taps", taps.toString()).apply()
  }
}
