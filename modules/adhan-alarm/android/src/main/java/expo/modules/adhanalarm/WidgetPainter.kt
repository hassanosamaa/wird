package expo.modules.adhanalarm

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.TextUtils
import androidx.core.content.res.ResourcesCompat
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * Draws a widget as one picture, in dp from its top left.
 *
 * A picture and not text views because a launcher will not load an app's
 * fonts, and because a row there follows the phone's direction: drawn, the
 * Arabic is in the app's own faces and Fajr is always on the right.
 */
internal class WidgetPainter(private val ctx: Context, val w: Float, val h: Float, val look: WidgetData.Look) {
  // The launcher is handed the picture whole, and refuses one too large: a big
  // widget on a dense screen is drawn a little coarser than the screen's own.
  private val scale = min(ctx.resources.displayMetrics.density, kotlin.math.sqrt(MOST_PIXELS / (w * h)))
  val bitmap: Bitmap = Bitmap.createBitmap((w * scale).toInt().coerceAtLeast(1), (h * scale).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
  val c = Canvas(bitmap).apply { scale(scale, scale) }

  val ui: Typeface by lazy {
    try { Typeface.createFromAsset(ctx.assets, "fonts/IBMPlexSansArabic-SemiBold.ttf") } catch (_: Exception) { Typeface.DEFAULT_BOLD }
  }
  val quran: Typeface by lazy { font(R.font.widget_quran) }
  val naskh: Typeface by lazy { font(R.font.widget_naskh) }
  private fun font(id: Int) = try { ResourcesCompat.getFont(ctx, id) ?: Typeface.DEFAULT } catch (_: Exception) { Typeface.DEFAULT }

  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private fun stroke(color: Int, width: Float) = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; this.color = color; strokeWidth = width }
  fun filled(color: Int) = fill.apply { this.color = color }

  /** Light ink over a picture casts a shadow, to be read on a bright sky; dark ink, on gold, needs none. */
  private fun <T : Paint> T.shaded(): T = apply {
    if (look.pictured && color != look.onGold) setShadowLayer(3.5f, 0f, 0.8f, SHADE)
  }

  fun faded(color: Int, share: Float) = (color and 0x00FFFFFF) or ((255 * share).toInt() shl 24)

  /** The ground: a picture under a thin veil where the look has one, else the plain surface. */
  fun card(scene: Int) {
    val r = RectF(0.5f, 0.5f, w - 0.5f, h - 0.5f)
    val picture = if (look.pictured) picture(scene) else null
    if (picture == null) return box(r, 22f, look.surface, look.border)
    // Cut to the card's shape, keeping its middle.
    val by = maxOf(w / picture.width, h / picture.height)
    val fit = Matrix().apply {
      setScale(by, by)
      postTranslate((w - picture.width * by) / 2, (h - picture.height * by) / 2)
    }
    val ink = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    ink.shader = BitmapShader(picture, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply { setLocalMatrix(fit) }
    c.drawRoundRect(r, 22f, 22f, ink)
    ink.shader = LinearGradient(0f, 0f, 0f, h, VEIL_TOP, VEIL_FOOT, Shader.TileMode.CLAMP)
    c.drawRoundRect(r, 22f, 22f, ink)
    c.drawRoundRect(r, 22f, 22f, stroke(look.border, 1f))
  }

  private fun picture(id: Int): Bitmap? = try {
    BitmapFactory.decodeResource(ctx.resources, id, BitmapFactory.Options().apply { inScaled = false })
  } catch (_: Throwable) { null }

  fun box(r: RectF, radius: Float, color: Int, edge: Int? = null) {
    c.drawRoundRect(r, radius, radius, filled(color))
    if (edge != null) c.drawRoundRect(r, radius, radius, stroke(edge, 1f))
  }

  /** One line, centred on `y`, made smaller to fit `max` and cut only when it would be too small to read. */
  fun line(s: String, x: Float, y: Float, size: Float, color: Int, align: Paint.Align = Paint.Align.CENTER, face: Typeface = ui, max: Float = w - 20f) {
    val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = size; this.color = color; typeface = face; textAlign = align }.shaded()
    val wide = p.measureText(s)
    if (wide > max) p.textSize = maxOf(size * 0.65f, size * max / wide)
    val shown = if (p.measureText(s) > max) TextUtils.ellipsize(s, p, max, TextUtils.TruncateAt.END).toString() else s
    val m = p.fontMetrics
    c.drawText(shown, x, y - (m.ascent + m.descent) / 2, p)
  }

  /** A paragraph as large as the box allows, centred in it. False when it had to be cut. */
  fun paragraph(s: String, r: RectF, most: Float, least: Float, color: Int, face: Typeface, spacing: Float = 1f): Boolean {
    var size = most
    while (true) {
      val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = size; this.color = color; typeface = face }.shaded()
      fun build(lines: Int) = StaticLayout.Builder.obtain(s, 0, s.length, p, r.width().toInt())
        .setAlignment(Layout.Alignment.ALIGN_CENTER)
        .setTextDirection(TextDirectionHeuristics.RTL)
        .setLineSpacing(0f, spacing)
        .setIncludePad(false)
        .setMaxLines(lines)
        .setEllipsize(TextUtils.TruncateAt.END)
        .build()
      val whole = build(Int.MAX_VALUE)
      val fits = whole.height <= r.height()
      if (fits || size <= least) {
        val shown = if (fits) whole else build(maxOf(1, (0 until whole.lineCount).count { whole.getLineBottom(it) <= r.height() }))
        c.save()
        c.translate(r.left, r.top + (r.height() - shown.height) / 2)
        shown.draw(c)
        c.restore()
        return fits
      }
      size -= 0.5f
    }
  }

  /** The eight-pointed star: two squares, one turned. */
  fun star(x: Float, y: Float, r: Float, color: Int, hollow: Boolean = false) {
    val path = Path()
    val inner = r * 0.765f
    for (i in 0 until 16) {
      val a = PI * i / 8 - PI / 2
      val d = if (i % 2 == 0) r else inner
      val px = x + (d * cos(a)).toFloat()
      val py = y + (d * sin(a)).toFloat()
      if (i == 0) path.moveTo(px, py) else path.lineTo(px, py)
    }
    path.close()
    c.drawPath(path, if (hollow) stroke(color, 1.6f).shaded() else filled(color))
  }

  fun tick(x: Float, y: Float, r: Float, color: Int) {
    val path = Path().apply { moveTo(x - r * 0.42f, y + r * 0.02f); lineTo(x - r * 0.1f, y + r * 0.34f); lineTo(x + r * 0.44f, y - r * 0.3f) }
    c.drawPath(path, stroke(color, r * 0.2f).apply { strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND })
  }

  /** A mihrab: straight sides under a pointed arch. */
  fun mihrab(r: RectF, color: Int, edge: Int) {
    fun shape(i: Float) = Path().apply {
      val spring = r.top + r.height() * 0.36f
      moveTo(r.left + i, r.bottom - i)
      lineTo(r.left + i, spring)
      cubicTo(r.left + i, r.top + r.height() * 0.16f, r.centerX() - r.width() * 0.12f, r.top + r.height() * 0.12f, r.centerX(), r.top + i * 1.3f)
      cubicTo(r.centerX() + r.width() * 0.12f, r.top + r.height() * 0.12f, r.right - i, r.top + r.height() * 0.16f, r.right - i, spring)
      lineTo(r.right - i, r.bottom - i)
      close()
    }
    c.drawPath(shape(0f), filled(color))
    c.drawPath(shape(0f), stroke(edge, 1.4f))
    c.drawPath(shape(5f), stroke(faded(edge, 0.35f), 0.8f))
  }

  /** The beads round their ring from the top, clockwise, as many lit as the share counted. */
  fun beads(x: Float, y: Float, r: Float, share: Float, n: Int = 33) {
    val bead = r * 0.075f
    val lit = (share * n).toInt()
    val ink = Paint(Paint.ANTI_ALIAS_FLAG).shaded()
    for (i in 0 until n) {
      val a = 2 * PI * (i + 0.5) / n - PI / 2
      c.drawCircle(x + (r * cos(a)).toFloat(), y + (r * sin(a)).toFloat(), bead, ink.apply { color = if (i < lit) look.gold else faded(look.soft, if (look.pictured) 0.55f else 0.35f) })
    }
  }

  fun again(x: Float, y: Float, r: Float, color: Int) {
    c.drawArc(RectF(x - r, y - r, x + r, y + r), -50f, 290f, false, stroke(color, 1.6f).apply { strokeCap = Paint.Cap.ROUND })
    // The arrow's head, on the open end and pointing back round the ring.
    val a = -50 * PI / 180
    val ox = cos(a).toFloat(); val oy = sin(a).toFloat()
    val px = x + r * ox; val py = y + r * oy
    val size = r * 0.55f
    c.drawPath(Path().apply {
      moveTo(px + oy * size, py - ox * size)
      lineTo(px + ox * size, py + oy * size)
      lineTo(px - ox * size, py - oy * size)
      close()
    }, filled(color))
  }

  private companion object {
    const val MOST_PIXELS = 1_100_000f
    /** Thin, so the picture is what is seen: the letters stand out by their own shadow (`shaded`). */
    const val VEIL_TOP = 0x400A0907
    const val VEIL_FOOT = 0x610A0907
    const val SHADE = 0xE6000000.toInt()
  }
}
