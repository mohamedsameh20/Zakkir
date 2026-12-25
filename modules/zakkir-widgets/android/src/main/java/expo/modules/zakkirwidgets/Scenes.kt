package expo.modules.zakkirwidgets

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import kotlin.math.PI
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

private const val LEAN = 0.32f // the slant of the shape in the app icon, as in web/looks/ink.js

/** The five times of the Today widget. `next` is the coming prayer, and top to bottom is the room for a pill behind it. */
internal class Columns(private val start: Float, private val width: Float, val next: Int, val top: Float, val bottom: Float, private val rtl: Boolean) {
  fun center(i: Float) = start + width * (if (rtl) 4.5f - i else i + 0.5f)
  fun band(i: Int) = RectF(center(i.toFloat()) - width / 2, 0f, center(i.toFloat()) + width / 2, 0f)
  val pill get() = band(next).apply { inset(2f, 0f); top = this@Columns.top; bottom = this@Columns.bottom }

  /** Between the last prayer and the next. Before Fajr there is no column to come from. */
  fun at(progress: Float) = if (next == 0) -0.5f + 0.5f * progress else next - 1 + progress
}

/** What a scene has to fill, in dp. The text is laid over it by Renderer. */
internal class Frame(
  val w: Float, val h: Float, val k: Float,
  /** Height of the panel at the bottom, or 0 when there is only room for text. */
  val body: Float,
  /** Height of the strip above the panel that is kept free for the dot, the train or the flowers. May be 0. */
  val rise: Float,
  /** Where the text at the top ends. */
  val clear: Float,
  val progress: Float, val sun: Sun, val rtl: Boolean, val columns: Columns?,
) {
  val floor get() = h - body

  /** From start to end of the widget, whichever side that is. */
  fun across(t: Float, left: Float, right: Float) = left + (right - left) * (if (rtl) 1 - t else t)

  /** Where the thing that moves is now. */
  fun now(left: Float, right: Float) = columns?.run { center(at(progress)).coerceIn(left, right) } ?: across(progress, left, right)
}

/** One look of the app, as a widget. Which colours it gets is decided in src/widgets/colors.ts. */
internal abstract class Scene(protected val c: Colors) {
  /** Space around the panel. */
  open val inset = 0f
  /** Where writing on the panel starts, from the left. */
  open fun footStart(body: Float) = PAD
  open fun columnsStart(body: Float) = 8f

  open val title get() = c.ink
  open val countdown get() = c.ink
  open val foot get() = c.on
  /** The line under the next prayer, or null for scenes that put a pill behind it. */
  open val mark: Int? get() = c.dot
  open fun time(i: Int, next: Boolean, panel: Boolean) = if (panel) c.on else c.ink
  fun name(i: Int, next: Boolean, panel: Boolean) = time(i, next, panel).let { if (next) it else fade(it, 0.78f) }

  abstract fun draw(canvas: Canvas, f: Frame)

  protected val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  protected fun fill(color: Int) = paint.apply { reset(); isAntiAlias = true; this.color = color }
  protected fun stroke(color: Int, width: Float) = fill(color).apply { style = Paint.Style.STROKE; strokeWidth = width; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
  protected fun shade(shader: Shader) = fill(Color.BLACK).apply { this.shader = shader }
  protected fun Canvas.pill(f: Frame, color: Int) { f.columns?.let { drawRoundRect(it.pill, 11f, 11f, fill(color)) } }

  companion object {
    fun of(theme: Theme, moment: Moment?, sun: Sun, darkPhone: Boolean): Scene {
      val sets = theme.colors
      return when (theme.scene) {
        "daylight" -> Daylight(sets[0])
        "flood" -> Flood(sets, moment?.index ?: 1)
        "line" -> MetroLine(sets[if (darkPhone) 1 else 0])
        "grove" -> Grove(sets[if (sun.altitude < -8) 2 else if (sun.altitude < 5) 1 else 0])
        "classic" -> Classic(sets[0])
        else -> Ink(if (sets.size > 1 && moment?.night == true) sets[1] else sets[0])
      }
    }
  }
}

internal fun fade(color: Int, alpha: Float) = (color and 0xFFFFFF) or ((alpha * 255).roundToInt() shl 24)
private fun mix(a: Int, b: Int, t: Float) = Color.rgb(
  (Color.red(a) + (Color.red(b) - Color.red(a)) * t).roundToInt(),
  (Color.green(a) + (Color.green(b) - Color.green(a)) * t).roundToInt(),
  (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t).roundToInt(),
)

/** The shape from the icon. It is the letter ذ, so it leans the same way in both languages; only the dot changes direction. */
internal class Ink(c: Colors) : Scene(c) {
  override fun footStart(body: Float) = body * LEAN + 12f
  override fun columnsStart(body: Float) = if (body > 0) body * LEAN + 4f else 8f

  override fun draw(canvas: Canvas, f: Frame) {
    canvas.drawColor(c.bg)
    if (f.body == 0f) return
    val cut = f.rise * 0.78f
    val round = 20f * f.k
    val top = f.floor - f.rise
    val x = (f.body + f.rise) * LEAN
    canvas.drawPath(Path().apply {
      moveTo(0f, f.h)
      lineTo(x, top)
      lineTo(x + cut, top + cut * 0.5f)
      lineTo(x + cut - (f.rise - cut * 0.5f) * LEAN, f.floor)
      lineTo(f.w - round, f.floor)
      quadTo(f.w, f.floor, f.w, f.floor + round)
      lineTo(f.w, f.h)
      close()
    }, fill(c.slab))
    if (f.rise == 0f) return
    val r = f.rise * 0.45f
    canvas.drawCircle(f.now(x + cut + r, f.w - PAD - r), f.floor - r - 1.5f, r, fill(c.dot))
  }
}

/** The sky at this hour, with the sun on its way over the horizon. */
internal class Daylight(c: Colors) : Scene(c) {
  override val mark: Int? get() = null
  override fun time(i: Int, next: Boolean, panel: Boolean) = if (next) c.extra[0] else c.on

  override fun draw(canvas: Canvas, f: Frame) {
    val (zenith, middle, horizon) = sky(f.sun.altitude)
    val low = if (f.body > 0) horizon else mix(middle, zenith, 0.3f) // text alone needs a darker sky
    val floor = f.floor
    canvas.drawRect(0f, 0f, f.w, floor, shade(LinearGradient(0f, 0f, 0f, floor, intArrayOf(zenith, middle, low), floatArrayOf(0f, 0.62f, 1f), Shader.TileMode.CLAMP)))
    val dark = ((-f.sun.altitude - 5) / 10).coerceIn(0f, 1f)
    if (dark > 0) Random(7).run { // always the same stars
      repeat((f.w * floor / 700).roundToInt()) { canvas.drawCircle(nextFloat() * f.w, nextFloat() * floor, 0.35f + nextFloat() * 0.6f, fill(fade(Color.WHITE, dark * (0.25f + nextFloat() * 0.5f)))) }
    }
    if (f.body > 0) {
      val near = mix(mix(low, zenith, 0.62f), 0xFF061030.toInt(), 0.25f)
      canvas.drawRect(0f, floor, f.w, f.h, shade(LinearGradient(0f, floor, 0f, f.h, near, mix(zenith, 0xFF040A22.toInt(), 0.45f), Shader.TileMode.CLAMP)))
      canvas.drawLine(0f, floor, f.w, floor, stroke(fade(Color.WHITE, 0.45f), 1f))
      if (f.rise > 0) path(canvas, f, zenith)
    }
    canvas.pill(f, c.slab)
  }

  private fun path(canvas: Canvas, f: Frame, zenith: Int) {
    val r = 7.5f * f.k
    val height = (f.floor - f.clear - r - 3f).coerceIn(6f * f.k, 52f * f.k)
    fun x(t: Float) = f.across(t, PAD, f.w - PAD)
    fun y(t: Float) = f.floor - height * sin(t * PI).toFloat()
    fun line(to: Float) = Path().apply { moveTo(x(0f), y(0f)); for (i in 1..48) lineTo(x(to * i / 48), y(to * i / 48)) }
    canvas.drawPath(line(1f), stroke(fade(Color.WHITE, 0.38f), 1.4f))
    val t = f.sun.way
    if (t in 0f..1f) canvas.drawPath(line(t), stroke(Color.WHITE, 2.2f))
    for (p in f.sun.prayers) {
      canvas.drawCircle(x(p), y(p), 3f, fill(if (p <= t) Color.WHITE else zenith))
      canvas.drawCircle(x(p), y(p), 3f, stroke(Color.WHITE, 1.4f))
    }
    if (t in 0f..1f && f.sun.altitude < -1 && f.sun.prayers.isNotEmpty()) { // still under the horizon
      canvas.drawCircle(x(t), y(t), r * 0.8f, fill(zenith))
      canvas.drawCircle(x(t), y(t), r * 0.8f, stroke(fade(Color.WHITE, 0.9f), 1.8f))
    } else if (t in 0f..1f && f.sun.altitude >= -1) {
      val glow = r * 4
      canvas.drawCircle(x(t), y(t), glow, shade(RadialGradient(x(t), y(t), glow, fade(0xFFECBE, 0.7f), fade(0xFFECBE, 0f), Shader.TileMode.CLAMP)))
      canvas.drawCircle(x(t), y(t), r, fill(c.dot))
    } else { // at night a crescent crosses instead
      val mx = f.across(f.progress, PAD + r, f.w - PAD - r)
      val my = f.floor - height * sin((0.15f + f.progress * 0.7f) * PI).toFloat() * 0.75f - r * 0.6f
      val moon = Path().apply { addCircle(mx, my, r, Path.Direction.CW) }
      moon.op(Path().apply { addCircle(mx + r * 0.55f, my - r * 0.25f, r * 0.86f, Path.Direction.CW) }, Path.Op.DIFFERENCE)
      canvas.drawPath(moon, fill(0xFFEEF2FF.toInt()))
    }
  }

  companion object {
    /** Sun altitude, then zenith, middle and horizon. The same as SKY in web/looks/sky.js; tests/widgets.test.ts compares the two. */
    private val SKY = listOf(
      -30f to "#070b1f #0d1433 #1a2553", -18f to "#0a1030 #151e4d #2b3772", -12f to "#101a46 #273375 #51508f",
      -6f to "#1b2f6d #494f96 #b8738f", -1f to "#264a90 #66609d #f0997a", 4f to "#245fa8 #5982ba #f7c89c",
      12f to "#1c66b6 #4087cb #b6d9ee", 40f to "#1560b4 #347fca #9ccff0", 90f to "#105ab0 #2c79c7 #8ac8f0",
    ).map { (altitude, colors) -> altitude to colors.split(" ").map { Color.parseColor(it) } }

    fun sky(altitude: Float): List<Int> {
      val a = altitude.coerceIn(-30f, 90f)
      val i = SKY.indexOfFirst { it.first >= a }.coerceAtLeast(1)
      val (low, from) = SKY[i - 1]
      val (high, to) = SKY[i]
      return List(3) { mix(from[it], to[it], (a - low) / (high - low)) }
    }
  }
}

/** Flat bands, one colour for each prayer. The next one fills up as it comes closer. */
internal class Flood(private val sets: List<Colors>, index: Int) : Scene(sets[index]) {
  override val inset = 8f
  override fun footStart(body: Float) = 22f
  override val mark: Int? get() = null
  override fun time(i: Int, next: Boolean, panel: Boolean) = sets[i].ink

  override fun draw(canvas: Canvas, f: Frame) {
    canvas.drawColor(c.bg)
    val width = f.w * f.progress
    canvas.drawRect(if (f.rtl) f.w - width else 0f, 0f, if (f.rtl) f.w else width, f.h, fill(c.extra[0]))
    if (f.columns != null) {
      for (i in sets.indices) {
        val band = f.columns.band(i)
        if (band.left < 12f) band.left = 0f
        if (band.right > f.w - 12f) band.right = f.w
        val next = i == f.columns.next
        canvas.drawRect(band.left, if (f.body > 0) f.floor else 0f, band.right + 0.5f, f.h, fill(if (next) sets[i].extra[0] else sets[i].bg))
      }
    } else if (f.body > 0) {
      canvas.drawRoundRect(inset, f.floor, f.w - inset, f.h - inset, 14f * f.k, 14f * f.k, fill(c.slab))
    }
  }
}

/** A metro line. The train runs from the last prayer to the next. */
internal class MetroLine(c: Colors) : Scene(c) {
  override val countdown get() = c.extra[2]
  override val mark: Int? get() = c.extra[0]
  override fun time(i: Int, next: Boolean, panel: Boolean) = c.on

  override fun draw(canvas: Canvas, f: Frame) {
    if (f.body == 0f) return canvas.drawColor(if (f.columns != null) c.bg else c.slab)
    canvas.drawColor(c.bg)
    canvas.drawRect(0f, 0f, f.w, f.floor - f.rise, fill(c.slab))
    if (f.rise == 0f) return
    val y = f.floor - f.rise * 0.42f
    val r = 5.5f * f.k
    val ends = PAD + r
    val x = f.now(ends + 4f * f.k, f.w - ends - 4f * f.k)
    val stations = f.columns?.let { col -> List(5) { col.center(it.toFloat()) } } ?: listOf(f.across(0f, ends, f.w - ends), f.across(1f, ends, f.w - ends))
    canvas.drawRect(0f, y - 2.5f * f.k, f.w, y + 2.5f * f.k, fill(c.extra[1]))
    canvas.drawRect(if (f.rtl) x else 0f, y - 2.5f * f.k, if (f.rtl) f.w else x, y + 2.5f * f.k, fill(c.extra[0]))
    for (s in stations) {
      canvas.drawCircle(s, y, r, fill(c.bg))
      canvas.drawCircle(s, y, r, stroke(c.on, 2.6f * f.k))
    }
    val train = RectF(x - 12f * f.k, y - 7f * f.k, x + 12f * f.k, y + 7f * f.k)
    canvas.drawRoundRect(train, 4.5f * f.k, 4.5f * f.k, fill(c.dot))
    canvas.drawRoundRect(train, 4.5f * f.k, 4.5f * f.k, stroke(INK, 2f * f.k))
    val front = if (f.rtl) -1 else 1
    canvas.drawLine(x + front * 6f * f.k, y - 3f * f.k, x + front * 6f * f.k, y + 3f * f.k, stroke(INK, 2.2f * f.k))
    for (i in 0..1) canvas.drawCircle(x - front * (1f + i * 5f) * f.k, y, 1.2f * f.k, fill(INK))
  }

  private companion object { const val INK = 0xFF101318.toInt() }
}

/** A garden that opens flower by flower, as the hours pass or the azkar are read. */
internal class Grove(c: Colors) : Scene(c) {
  override val mark: Int? get() = null
  override fun time(i: Int, next: Boolean, panel: Boolean) = if (next) c.extra[3] else if (panel) c.on else c.ink

  override fun draw(canvas: Canvas, f: Frame) {
    canvas.drawColor(c.bg)
    if (f.body > 0) {
      hill(canvas, f, f.rise * 0.95f + 4f, f.rise * 0.45f, c.extra[0])
      hill(canvas, f, 3f * f.k, f.rise * 0.35f + 4f, c.extra[1])
      if (f.rise > 0) flowers(canvas, f)
      hill(canvas, f, -1f, -5f * f.k, c.slab)
    }
    canvas.pill(f, c.extra[2])
  }

  /** Rises to `left` and `right` above the panel. */
  private fun hill(canvas: Canvas, f: Frame, left: Float, right: Float, color: Int) = canvas.drawPath(Path().apply {
    moveTo(0f, f.h)
    lineTo(0f, f.floor - left)
    cubicTo(f.w * 0.3f, f.floor - left - 5f * f.k, f.w * 0.55f, f.floor - right + 7f * f.k, f.w, f.floor - right)
    lineTo(f.w, f.h)
    close()
  }, fill(color))

  private fun flowers(canvas: Canvas, f: Frame) {
    val tallest = (f.floor - f.clear - 2f).coerceIn(f.rise * 0.8f, 58f * f.k)
    val columns = f.columns
    if (columns != null) {
      for (i in 0..4) flower(canvas, f, columns.center(i.toFloat()), tallest * HEIGHTS[i], i, if (i < columns.next) 1f else if (i == columns.next) f.progress else 0f)
    } else {
      val n = (f.w / 28f).roundToInt().coerceIn(4, 9)
      for (i in 0 until n) flower(canvas, f, f.across((i + 0.5f) / n, 8f, f.w - 8f), tallest * HEIGHTS[i % 5], i, (f.progress * n - i).coerceIn(0f, 1f))
    }
  }

  /** grown: 0 is a sprout, 1 is in full bloom. */
  private fun flower(canvas: Canvas, f: Frame, x: Float, tall: Float, kind: Int, grown: Float) {
    val base = f.floor + 6f * f.k
    val head = min(6.2f * f.k, tall * 0.24f) * (0.35f + 0.65f * grown)
    val top = f.floor - (tall - head * 1.7f) * (0.3f + 0.7f * grown)
    canvas.drawLine(x, base, x, top, stroke(STEM, 1.8f * f.k))
    val leaf = 4.6f * f.k * (0.55f + 0.45f * grown)
    val y = f.floor - (f.floor - top) * 0.3f
    for (side in intArrayOf(-1, 1)) canvas.drawPath(Path().apply {
      moveTo(x, y + leaf * 0.5f)
      quadTo(x + side * leaf * 0.3f, y - leaf * 0.9f, x + side * leaf * 1.5f, y - leaf * 0.8f)
      quadTo(x + side * leaf * 1.4f, y + leaf * 0.5f, x, y + leaf * 0.5f)
      close()
    }, fill(LEAF))
    val (petal, heart) = PETALS[kind % PETALS.size]
    if (grown < 0.25f) return canvas.drawCircle(x, top, max(1.6f, head * 0.7f), fill(petal))
    repeat(7) {
      canvas.save()
      canvas.rotate(360f / 7 * it, x, top)
      canvas.drawOval(x - head * 0.42f, top - head * 1.35f, x + head * 0.42f, top, fill(petal))
      canvas.restore()
    }
    canvas.drawCircle(x, top, head * 0.42f, fill(heart))
  }

  private companion object {
    const val STEM = 0xFF0F7A52.toInt()
    const val LEAF = 0xFF1FA36F.toInt()
    val HEIGHTS = floatArrayOf(0.82f, 1f, 0.74f, 0.94f, 0.8f)
    val PETALS = listOf(0xFFFF6A52.toInt() to 0xFFFFB81F.toInt(), 0xFFFF9EC4.toInt() to 0xFFE0508F.toInt(), 0xFF5D70EE.toInt() to 0xFFFFD45E.toInt())
  }
}

/** Classic's page, card and accent, with a bar that fills. */
internal class Classic(c: Colors) : Scene(c) {
  override val inset = 8f
  override fun footStart(body: Float) = 22f
  override val foot get() = c.dot
  override val mark: Int? get() = null
  override fun time(i: Int, next: Boolean, panel: Boolean) = if (next) c.extra[2] else c.on

  override fun draw(canvas: Canvas, f: Frame) {
    canvas.drawRect(0f, 0f, f.w, f.h, shade(LinearGradient(0f, 0f, 0f, f.h, c.bg, c.extra[0], Shader.TileMode.CLAMP)))
    if (f.body > 0) {
      canvas.drawRoundRect(inset, f.floor, f.w - inset, f.h - inset, 15f * f.k, 15f * f.k, fill(c.slab))
      if (f.rise > 0) {
        val y = f.floor - 9f * f.k
        val from = f.across(0f, PAD, f.w - PAD)
        canvas.drawLine(PAD, y, f.w - PAD, y, stroke(c.extra[1], 5f * f.k))
        if (f.progress > 0) canvas.drawLine(from, y, f.now(PAD, f.w - PAD), y, stroke(c.dot, 5f * f.k))
      }
    }
    canvas.pill(f, c.dot)
  }
}
