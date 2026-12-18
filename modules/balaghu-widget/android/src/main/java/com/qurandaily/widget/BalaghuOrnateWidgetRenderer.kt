package com.qurandaily.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.TextUtils
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews
import androidx.core.graphics.ColorUtils
import java.util.Locale
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Draws the ornate widget: a gradient card with a faint eight-point-star lattice,
 * a double inner frame, corner stars, a surah cartouche and the ayah in AmiriQuran.
 * Everything decorative is painted into ONE bitmap; only the two buttons are real views.
 */
object BalaghuOrnateWidgetRenderer {
  // Total pixel budget across all size variants of one RemoteViews (ARGB_8888 => 4 bytes/px).
  private const val TOTAL_PIXEL_BUDGET = 1_100_000
  private const val MIN_PIXELS_PER_VARIANT = 300_000

  private const val BUTTON_SIZE_DP = 38f
  private const val BUTTON_BOTTOM_MARGIN_DP = 14f

  @Volatile
  private var cachedUiTypeface: Typeface? = null

  private fun getUiTypeface(context: Context): Typeface {
    cachedUiTypeface?.let { return it }
    val loaded = try {
      Typeface.createFromAsset(context.assets, "fonts/IBMPlexSansArabic-Bold.ttf")
    } catch (_: Throwable) {
      Typeface.DEFAULT_BOLD
    }
    cachedUiTypeface = loaded
    return loaded
  }

  fun buildRemoteViews(
    context: Context,
    appWidgetId: Int,
    options: Bundle?,
    ayah: WidgetAyah,
    themeConfig: WidgetThemeConfig
  ): RemoteViews {
    val isDark = BalaghuWidgetRenderer.isNightModeActive(context, themeConfig.themePreference)
    val palette = if (isDark) themeConfig.dark else themeConfig.light

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && options != null) {
      @Suppress("DEPRECATION")
      val sizes = options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
      if (!sizes.isNullOrEmpty()) {
        val variants = sizes.take(2)
        val budget = max(MIN_PIXELS_PER_VARIANT, TOTAL_PIXEL_BUDGET / variants.size)
        val mapping = LinkedHashMap<SizeF, RemoteViews>(variants.size)
        for (size in variants) {
          mapping[size] = buildForSize(
            context, appWidgetId,
            size.width.coerceAtLeast(110f), size.height.coerceAtLeast(110f),
            ayah, palette, budget
          )
        }
        return RemoteViews(mapping)
      }
    }

    val widthDp = (options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 300) ?: 300)
      .coerceAtLeast(110).toFloat()
    val heightDp = (options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 220) ?: 220)
      .coerceAtLeast(110).toFloat()
    return buildForSize(context, appWidgetId, widthDp, heightDp, ayah, palette, TOTAL_PIXEL_BUDGET)
  }

  private class Colors(
    val card: Int,
    val cardDeep: Int,
    val brandSurface: Int,
    val text: Int,
    val muted: Int,
    val accent: Int,
    val accentText: Int
  )

  private fun buildForSize(
    context: Context,
    appWidgetId: Int,
    widthDp: Float,
    heightDp: Float,
    ayah: WidgetAyah,
    palette: WidgetPalette,
    pixelBudget: Int
  ): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.balaghu_ornate_widget)
    val compact = widthDp < 200f || heightDp < 150f

    val density = context.resources.displayMetrics.density.coerceIn(1f, 3f)
    var scale = min(density, 2.25f)
    val pixels = widthDp * scale * heightDp * scale
    if (pixels > pixelBudget) {
      scale *= sqrt(pixelBudget / pixels)
    }

    val card = palette.parseColor(palette.card, "#FFFFFF")
    val brandSurface = palette.parseColor(palette.brandSurface, "#DDF4EA")
    val colors = Colors(
      card = card,
      cardDeep = ColorUtils.blendARGB(card, brandSurface, 0.85f),
      brandSurface = brandSurface,
      text = palette.parseColor(palette.text, "#151B18"),
      muted = palette.parseColor(palette.mutedText, "#69746E"),
      accent = palette.parseColor(palette.accent, "#1F7A5C"),
      accentText = palette.parseColor(palette.accentText, "#FFFFFF")
    )

    val bitmap = drawCard(
      context,
      widthPx = (widthDp * scale).roundToInt().coerceAtLeast(2),
      heightPx = (heightDp * scale).roundToInt().coerceAtLeast(2),
      s = scale,
      ayah = ayah,
      c = colors,
      compact = compact
    )
    views.setImageViewBitmap(R.id.ornate_card, bitmap)
    views.setContentDescription(R.id.ornate_card, "سورة ${ayah.surah}، ${ayah.reference}: ${ayah.text}")

    // Buttons (hidden in the compact size; tapping the card still opens the app).
    views.setViewVisibility(R.id.ornate_actions, if (compact) View.GONE else View.VISIBLE)
    if (!compact) {
      val btnPx = (BUTTON_SIZE_DP * scale).roundToInt()
      views.setImageViewBitmap(
        R.id.ornate_btn_refresh_bg,
        drawDisc(btnPx, colors.card, colors.accent, 1.2f * scale)
      )
      views.setInt(R.id.ornate_btn_refresh_icon, "setColorFilter", colors.accent)
      views.setImageViewBitmap(
        R.id.ornate_btn_publish_bg,
        drawDisc(btnPx, colors.accent, colors.accent, 0f)
      )
      views.setInt(R.id.ornate_btn_publish_icon, "setColorFilter", colors.accentText)
    }

    bindIntents(context, views, appWidgetId, ayah)
    return views
  }

  private fun bindIntents(context: Context, views: RemoteViews, appWidgetId: Int, ayah: WidgetAyah) {
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }?.let { openApp ->
      val pi = PendingIntent.getActivity(
        context, appWidgetId * 10 + 1, openApp,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.ornate_root, pi)
    }

    // Reuse the classic provider's refresh receiver: it rotates the shared ayah and redraws all widgets.
    val refreshIntent = Intent(context, BalaghuAyahWidgetProvider::class.java).apply {
      action = BalaghuAyahWidgetProvider.ACTION_REFRESH_AYAH
      component = ComponentName(context, BalaghuAyahWidgetProvider::class.java)
      data = Uri.parse("balaghu://widget/ornate/refresh/$appWidgetId")
    }
    views.setOnClickPendingIntent(
      R.id.ornate_btn_refresh,
      PendingIntent.getBroadcast(
        context, appWidgetId * 10 + 2, refreshIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    )

    val publishIntent = Intent(context, BalaghuWidgetActionActivity::class.java).apply {
      action = BalaghuWidgetActionActivity.ACTION_PUBLISH_AYAH
      data = Uri.parse("balaghu://widget/ornate/publish/$appWidgetId/${ayah.globalNumber}")
      putExtra(BalaghuWidgetActionActivity.EXTRA_AYAH_JSON, ayah.toJson().toString())
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    views.setOnClickPendingIntent(
      R.id.ornate_btn_publish,
      PendingIntent.getActivity(
        context, appWidgetId * 10 + 3, publishIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    )
  }

  private fun drawCard(
    context: Context,
    widthPx: Int,
    heightPx: Int,
    s: Float,
    ayah: WidgetAyah,
    c: Colors,
    compact: Boolean
  ): Bitmap {
    val w = widthPx.toFloat()
    val h = heightPx.toFloat()
    fun dp(v: Float) = v * s

    val bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val outer = RectF(0f, 0f, w, h)
    val radius = dp(22f)
    val cardClip = Path().apply { addRoundRect(outer, radius, radius, Path.Direction.CW) }

    // 1. Diagonal gradient ground + soft accent glow from the top.
    canvas.drawRoundRect(outer, radius, radius, Paint(Paint.ANTI_ALIAS_FLAG).apply {
      shader = LinearGradient(0f, 0f, w * 0.35f, h, c.card, c.cardDeep, Shader.TileMode.CLAMP)
    })
    canvas.drawRoundRect(outer, radius, radius, Paint(Paint.ANTI_ALIAS_FLAG).apply {
      shader = RadialGradient(
        w / 2f, 0f, max(w, h) * 0.65f,
        ColorUtils.setAlphaComponent(c.accent, 40),
        ColorUtils.setAlphaComponent(c.accent, 0),
        Shader.TileMode.CLAMP
      )
    })

    // 2. Faint eight-point-star lattice.
    canvas.save()
    canvas.clipPath(cardClip)
    val latticePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = dp(0.8f)
      color = ColorUtils.setAlphaComponent(c.accent, 24)
    }
    val step = dp(30f)
    var row = 0
    var y = 0f
    while (y < h + step) {
      var x = if (row % 2 == 0) 0f else step / 2f
      while (x < w + step) {
        canvas.drawPath(starPath(x, y, dp(7f)), latticePaint)
        x += step
      }
      y += step * 0.75f
      row++
    }
    canvas.restore()

    // 3. Double inner frame.
    val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    val in1 = dp(8f)
    strokePaint.strokeWidth = dp(1.3f)
    strokePaint.color = ColorUtils.setAlphaComponent(c.accent, 150)
    canvas.drawRoundRect(RectF(in1, in1, w - in1, h - in1), dp(16f), dp(16f), strokePaint)
    val in2 = dp(11.5f)
    strokePaint.strokeWidth = dp(0.8f)
    strokePaint.color = ColorUtils.setAlphaComponent(c.accent, 60)
    canvas.drawRoundRect(RectF(in2, in2, w - in2, h - in2), dp(13f), dp(13f), strokePaint)

    // 4. Top band: star — line — ◆ [سورة …] ◆ — line — star
    val cartH = dp(if (compact) 22f else 26f)
    val cartTop = dp(if (compact) 15f else 18f)
    val cartMidY = cartTop + cartH / 2f
    val uiPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      typeface = getUiTypeface(context)
      textSize = dp(if (compact) 11.5f else 13f)
      color = c.accentText
      textAlign = Paint.Align.CENTER
      textLocale = Locale("ar")
    }
    val cornerX = dp(if (compact) 22f else 26f)
    val maxCartTextW = max(dp(40f), w - 2 * cornerX - dp(70f))
    val cartLabel = TextUtils.ellipsize("سورة ${ayah.surah}", uiPaint, maxCartTextW, TextUtils.TruncateAt.END).toString()
    val cartW = uiPaint.measureText(cartLabel) + dp(30f)
    val cartRect = RectF(w / 2f - cartW / 2f, cartTop, w / 2f + cartW / 2f, cartTop + cartH)

    drawOrnamentBand(canvas, c, s, w, cartMidY, cornerX, cartRect.left, cartRect.right)

    // Cartouche: halo outline + filled pill + label.
    strokePaint.strokeWidth = dp(1f)
    strokePaint.color = ColorUtils.setAlphaComponent(c.accent, 110)
    val halo = RectF(cartRect).apply { inset(-dp(3f), -dp(3f)) }
    canvas.drawRoundRect(halo, halo.height() / 2f, halo.height() / 2f, strokePaint)
    canvas.drawRoundRect(cartRect, cartH / 2f, cartH / 2f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = c.accent })
    val fm = uiPaint.fontMetrics
    canvas.drawText(cartLabel, w / 2f, cartMidY - (fm.ascent + fm.descent) / 2f, uiPaint)

    // 5. Bottom band (aligned with the button row when buttons are shown).
    val bottomMidY = if (compact) h - dp(22f) else h - dp(BUTTON_BOTTOM_MARGIN_DP + BUTTON_SIZE_DP / 2f)
    val buttonsHalfW = dp(BUTTON_SIZE_DP + 6f + 10f)
    val gapHalf = if (compact) dp(10f) else buttonsHalfW
    drawOrnamentBand(canvas, c, s, w, bottomMidY, cornerX, w / 2f - gapHalf, w / 2f + gapHalf)
    if (compact) {
      drawDiamond(canvas, w / 2f, bottomMidY, dp(3.5f), c.accent)
    }

    // 6. Ayah text, auto-fitted between the two bands.
    val textTop = cartRect.bottom + dp(if (compact) 8f else 12f)
    val textBottom = bottomMidY - dp(if (compact) 8f else BUTTON_SIZE_DP / 2f + 8f)
    val textLeft = dp(if (compact) 20f else 26f)
    val textWidth = (w - 2 * textLeft).roundToInt().coerceAtLeast(40)
    val textMaxH = (textBottom - textTop).coerceAtLeast(dp(24f))

    val quranPaint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
      typeface = BalaghuWidgetRenderer.getQuranTypeface(context)
      color = c.text
      textLocale = Locale("ar")
    }
    val verse = "﴿ ${ayah.text} ۝${ayah.number}﴾"
    val minSize = dp(10.5f)
    var size = dp(if (compact) 17f else 24f)
    var layout: StaticLayout
    while (true) {
      quranPaint.textSize = size
      layout = StaticLayout.Builder.obtain(verse, 0, verse.length, quranPaint, textWidth)
        .setAlignment(Layout.Alignment.ALIGN_CENTER)
        .setTextDirection(TextDirectionHeuristics.RTL)
        .setLineSpacing(0f, 1.2f)
        .setIncludePad(true)
        .build()
      if (layout.height <= textMaxH || size <= minSize) break
      size = max(minSize, size - dp(0.8f))
    }
    canvas.save()
    canvas.clipRect(textLeft, textTop, textLeft + textWidth, textTop + textMaxH)
    val offsetY = textTop + ((textMaxH - layout.height) / 2f).coerceAtLeast(0f)
    canvas.translate(textLeft, offsetY)
    layout.draw(canvas)
    canvas.restore()

    return bitmap
  }

  /** star — fading line — ◆ … gap … ◆ — fading line — star */
  private fun drawOrnamentBand(
    canvas: Canvas,
    c: Colors,
    s: Float,
    w: Float,
    midY: Float,
    cornerX: Float,
    gapLeft: Float,
    gapRight: Float
  ) {
    val starR = 6f * s
    val starFill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = ColorUtils.setAlphaComponent(c.accent, 210) }
    val starInner = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = c.card }
    for (x in floatArrayOf(cornerX, w - cornerX)) {
      canvas.drawPath(starPath(x, midY, starR), starFill)
      canvas.drawCircle(x, midY, starR * 0.32f, starInner)
    }

    val lineStartL = cornerX + starR + 4f * s
    val lineEndL = gapLeft - 9f * s
    val lineStartR = gapRight + 9f * s
    val lineEndR = w - cornerX - starR - 4f * s
    val faint = ColorUtils.setAlphaComponent(c.accent, 30)
    val strong = ColorUtils.setAlphaComponent(c.accent, 140)
    val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeWidth = 1f * s }
    if (lineEndL > lineStartL) {
      linePaint.shader = LinearGradient(lineStartL, midY, lineEndL, midY, faint, strong, Shader.TileMode.CLAMP)
      canvas.drawLine(lineStartL, midY, lineEndL, midY, linePaint)
      drawDiamond(canvas, gapLeft - 5f * s, midY, 3f * s, c.accent)
    }
    if (lineEndR > lineStartR) {
      linePaint.shader = LinearGradient(lineStartR, midY, lineEndR, midY, strong, faint, Shader.TileMode.CLAMP)
      canvas.drawLine(lineStartR, midY, lineEndR, midY, linePaint)
      drawDiamond(canvas, gapRight + 5f * s, midY, 3f * s, c.accent)
    }
  }

  private fun drawDiamond(canvas: Canvas, cx: Float, cy: Float, r: Float, color: Int) {
    val path = Path().apply {
      moveTo(cx, cy - r); lineTo(cx + r, cy); lineTo(cx, cy + r); lineTo(cx - r, cy); close()
    }
    canvas.drawPath(path, Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color })
  }

  /** Eight-point star (khatam): union of two squares, as a 16-vertex polygon. */
  private fun starPath(cx: Float, cy: Float, r: Float): Path {
    val inner = r * 0.7654f
    val path = Path()
    for (i in 0 until 16) {
      val angle = Math.toRadians(-90.0 + i * 22.5)
      val rr = if (i % 2 == 0) r else inner
      val x = cx + (rr * cos(angle)).toFloat()
      val y = cy + (rr * sin(angle)).toFloat()
      if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    path.close()
    return path
  }

  private fun drawDisc(sizePx: Int, fill: Int, stroke: Int, strokeWidthPx: Float): Bitmap {
    val px = max(2, sizePx)
    val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val half = strokeWidthPx / 2f
    val rect = RectF(half, half, px - half, px - half)
    canvas.drawOval(rect, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fill })
    if (strokeWidthPx > 0f) {
      canvas.drawOval(rect, Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = strokeWidthPx
        color = stroke
      })
    }
    return bitmap
  }
}
