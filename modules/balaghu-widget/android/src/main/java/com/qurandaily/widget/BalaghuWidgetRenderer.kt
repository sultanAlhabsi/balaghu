package com.qurandaily.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.util.SizeF
import android.widget.RemoteViews
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

object BalaghuWidgetRenderer {
  private enum class SizeTier { COMPACT, MEDIUM, LARGE }

  @Volatile
  private var cachedQuranTypeface: Typeface? = null

  internal fun getQuranTypeface(context: Context): Typeface {
    cachedQuranTypeface?.let { return it }
    val loaded = try {
      Typeface.createFromAsset(context.assets, "fonts/AmiriQuran-Regular.ttf")
    } catch (_: Throwable) {
      Typeface.SERIF
    }
    cachedQuranTypeface = loaded
    return loaded
  }

  internal fun isNightModeActive(context: Context, themePreference: String): Boolean {
    return when (themePreference) {
      "dark" -> true
      "light" -> false
      else -> {
        val nightMask = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        nightMask == Configuration.UI_MODE_NIGHT_YES
      }
    }
  }

  private fun resolveSizeTier(widthDp: Float, heightDp: Float): SizeTier {
    if (widthDp < 230f || heightDp < 125f) return SizeTier.COMPACT
    if (heightDp >= 210f && widthDp >= 250f) return SizeTier.LARGE
    return SizeTier.MEDIUM
  }

  fun buildRemoteViews(
    context: Context,
    appWidgetId: Int,
    options: Bundle?,
    ayah: WidgetAyah,
    themeConfig: WidgetThemeConfig
  ): RemoteViews {
    val isDark = isNightModeActive(context, themeConfig.themePreference)
    val palette = if (isDark) themeConfig.dark else themeConfig.light

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && options != null) {
      @Suppress("DEPRECATION")
      val sizes = options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
      if (!sizes.isNullOrEmpty()) {
        val mapping = LinkedHashMap<SizeF, RemoteViews>(sizes.size)
        for (size in sizes) {
          mapping[size] = buildForSize(
            context,
            appWidgetId,
            size.width.coerceAtLeast(110f),
            size.height.coerceAtLeast(100f),
            ayah,
            palette
          )
        }
        return RemoteViews(mapping)
      }
    }

    val widthDp = (options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 280) ?: 280)
      .coerceAtLeast(110)
      .toFloat()
    val heightDp = (options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 140) ?: 140)
      .coerceAtLeast(100)
      .toFloat()

    return buildForSize(context, appWidgetId, widthDp, heightDp, ayah, palette)
  }

  private fun buildForSize(
    context: Context,
    appWidgetId: Int,
    widthDp: Float,
    heightDp: Float,
    ayah: WidgetAyah,
    palette: WidgetPalette
  ): RemoteViews {
    val tier = resolveSizeTier(widthDp, heightDp)
    val layoutId = when (tier) {
      SizeTier.COMPACT -> R.layout.balaghu_widget_compact
      SizeTier.MEDIUM -> R.layout.balaghu_widget_medium
      SizeTier.LARGE -> R.layout.balaghu_widget_large
    }

    val views = RemoteViews(context.packageName, layoutId)
    val density = context.resources.displayMetrics.density.coerceIn(1f, 3f)
    val scale = min(density, 2.25f)

    val cardColor = palette.parseColor(palette.card, "#FFFFFF")
    val borderColor = palette.parseColor(palette.border, "#E4EAE5")
    val subtleBorderColor = palette.parseColor(palette.subtleBorder, "#EEF2EE")
    val brandSurfaceColor = palette.parseColor(palette.brandSurface, "#DDF4EA")
    val textColor = palette.parseColor(palette.text, "#151B18")
    val mutedColor = palette.parseColor(palette.mutedText, "#69746E")
    val accentColor = palette.parseColor(palette.accent, "#1F7A5C")
    val accentTextColor = palette.parseColor(palette.accentText, "#FFFFFF")

    // Card rounded background bitmap
    val bgW = (widthDp * 1.4f).roundToInt().coerceIn(200, 620)
    val bgH = (heightDp * 1.4f).roundToInt().coerceIn(140, 560)
    views.setImageViewBitmap(
      R.id.widget_card_bg,
      drawRoundedRectBitmap(bgW, bgH, 16f * 1.4f, cardColor, borderColor, 1.4f)
    )

    // Refresh pill background + icon tint
    val refreshSize = when (tier) {
      SizeTier.COMPACT -> 30
      SizeTier.MEDIUM -> 34
      SizeTier.LARGE -> 36
    }
    val refreshPx = (refreshSize * scale).roundToInt()
    views.setImageViewBitmap(
      R.id.btn_refresh_bg,
      drawRoundedRectBitmap(refreshPx, refreshPx, 10f * scale, brandSurfaceColor, borderColor, 1f * scale)
    )
    views.setInt(R.id.btn_refresh_icon, "setColorFilter", accentColor)

    // Publish pill background + icon + text
    val publishH = when (tier) {
      SizeTier.COMPACT -> 28
      SizeTier.MEDIUM -> 34
      SizeTier.LARGE -> 36
    }
    val publishW = when (tier) {
      SizeTier.COMPACT -> 84
      SizeTier.MEDIUM -> 96
      SizeTier.LARGE -> 108
    }
    views.setImageViewBitmap(
      R.id.btn_publish_bg,
      drawRoundedRectBitmap((publishW * scale).roundToInt(), (publishH * scale).roundToInt(), 11f * scale, accentColor, accentColor, 0f)
    )
    views.setTextColor(R.id.btn_publish_label, accentTextColor)
    views.setInt(R.id.btn_publish_icon, "setColorFilter", accentTextColor)

    // Metadata & hints
    views.setTextViewText(R.id.widget_meta, "سورة ${ayah.surah} • ${ayah.reference}")
    views.setTextColor(R.id.widget_meta, textColor)
    views.setTextColor(R.id.widget_tap_hint, mutedColor)

    if (tier != SizeTier.COMPACT) {
      views.setTextColor(R.id.widget_kicker, accentColor)
    }

    if (tier == SizeTier.LARGE) {
      val brandPx = (38 * scale).roundToInt()
      views.setImageViewBitmap(
        R.id.widget_brand_bg,
        drawRoundedRectBitmap(brandPx, brandPx, 12f * scale, brandSurfaceColor, brandSurfaceColor, 0f)
      )
      views.setInt(R.id.widget_brand_icon, "setColorFilter", accentColor)
      views.setImageViewBitmap(
        R.id.widget_divider,
        drawSolidBitmap(8, 2, subtleBorderColor)
      )
    }

    // Ayah text bitmap with AmiriQuran-Regular
    val horizPadDp = when (tier) {
      SizeTier.COMPACT -> 24f
      SizeTier.MEDIUM -> 30f
      SizeTier.LARGE -> 34f
    }
    val reservedChromeDp = when (tier) {
      SizeTier.COMPACT -> 78f
      SizeTier.MEDIUM -> 102f
      SizeTier.LARGE -> 126f
    }
    val contentWidthDp = (widthDp - horizPadDp).coerceAtLeast(90f)
    val contentHeightDp = (heightDp - reservedChromeDp).coerceAtLeast(44f)

    val maxStartSp = when (tier) {
      SizeTier.COMPACT -> 16f
      SizeTier.MEDIUM -> 19.5f
      SizeTier.LARGE -> 23f
    }
    val verseDisplay = "﴿ ${ayah.text} ۝${ayah.number}﴾"
    val ayahBitmap = renderAyahBitmap(
      context = context,
      verseText = verseDisplay,
      widthPx = (contentWidthDp * scale).roundToInt().coerceIn(140, 960),
      maxHeightPx = (contentHeightDp * scale).roundToInt().coerceIn(72, 640),
      maxTextSizePx = maxStartSp * scale,
      minTextSizePx = 10.5f * scale,
      textColor = textColor
    )
    views.setImageViewBitmap(R.id.widget_ayah_image, ayahBitmap)

    // PendingIntents
    val openAppIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    if (openAppIntent != null) {
      val openAppPi = PendingIntent.getActivity(
        context,
        appWidgetId * 10 + 1,
        openAppIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.widget_root, openAppPi)
    }

    val refreshIntent = Intent(context, BalaghuAyahWidgetProvider::class.java).apply {
      action = BalaghuAyahWidgetProvider.ACTION_REFRESH_AYAH
      component = ComponentName(context, BalaghuAyahWidgetProvider::class.java)
      data = Uri.parse("balaghu://widget/refresh/$appWidgetId")
    }
    val refreshPi = PendingIntent.getBroadcast(
      context,
      appWidgetId * 10 + 2,
      refreshIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    views.setOnClickPendingIntent(R.id.btn_refresh, refreshPi)

    val publishIntent = Intent(context, BalaghuWidgetActionActivity::class.java).apply {
      action = BalaghuWidgetActionActivity.ACTION_PUBLISH_AYAH
      data = Uri.parse("balaghu://widget/publish/$appWidgetId/${ayah.globalNumber}")
      putExtra(BalaghuWidgetActionActivity.EXTRA_AYAH_JSON, ayah.toJson().toString())
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val publishPi = PendingIntent.getActivity(
      context,
      appWidgetId * 10 + 3,
      publishIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    views.setOnClickPendingIntent(R.id.btn_publish, publishPi)

    return views
  }

  private fun renderAyahBitmap(
    context: Context,
    verseText: String,
    widthPx: Int,
    maxHeightPx: Int,
    maxTextSizePx: Float,
    minTextSizePx: Float,
    textColor: Int
  ): Bitmap {
    val typeface = getQuranTypeface(context)
    val paint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
      this.typeface = typeface
      this.color = textColor
      this.textLocale = Locale("ar")
    }

    var currentSize = maxTextSizePx
    var layout: StaticLayout
    while (true) {
      paint.textSize = currentSize
      layout = buildStaticLayout(verseText, paint, widthPx)
      if (layout.height <= maxHeightPx || currentSize <= minTextSizePx) {
        break
      }
      currentSize = max(minTextSizePx, currentSize - 1.2f)
    }

    val targetHeight = min(maxHeightPx, max(1, layout.height))
    val bitmap = Bitmap.createBitmap(widthPx, targetHeight, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val verticalOffset = ((targetHeight - layout.height) / 2f).coerceAtLeast(0f)
    canvas.save()
    canvas.translate(0f, verticalOffset)
    layout.draw(canvas)
    canvas.restore()
    return bitmap
  }

  private fun buildStaticLayout(text: CharSequence, paint: TextPaint, widthPx: Int): StaticLayout {
    return StaticLayout.Builder.obtain(text, 0, text.length, paint, widthPx)
      .setAlignment(Layout.Alignment.ALIGN_CENTER)
      .setTextDirection(TextDirectionHeuristics.RTL)
      .setLineSpacing(0f, 1.15f)
      .setIncludePad(true)
      .build()
  }

  private fun drawRoundedRectBitmap(
    widthPx: Int,
    heightPx: Int,
    radiusPx: Float,
    fillColor: Int,
    strokeColor: Int,
    strokeWidthPx: Float
  ): Bitmap {
    val w = max(2, widthPx)
    val h = max(2, heightPx)
    val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)

    val halfStroke = strokeWidthPx / 2f
    val rect = RectF(halfStroke, halfStroke, w - halfStroke, h - halfStroke)
    val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.FILL
      color = fillColor
    }
    canvas.drawRoundRect(rect, radiusPx, radiusPx, fillPaint)

    if (strokeWidthPx > 0f && strokeColor != fillColor) {
      val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = strokeWidthPx
        color = strokeColor
      }
      canvas.drawRoundRect(rect, radiusPx, radiusPx, strokePaint)
    }

    return bitmap
  }

  private fun drawSolidBitmap(widthPx: Int, heightPx: Int, color: Int): Bitmap {
    val bitmap = Bitmap.createBitmap(max(1, widthPx), max(1, heightPx), Bitmap.Config.ARGB_8888)
    bitmap.eraseColor(color)
    return bitmap
  }
}
