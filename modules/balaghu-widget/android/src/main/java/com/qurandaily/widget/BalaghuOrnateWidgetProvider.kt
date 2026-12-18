package com.qurandaily.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.os.Bundle

/**
 * Second home-screen widget: an ornate, decorative frame around the current ayah.
 * Shares the current ayah, theme and periodic worker with [BalaghuAyahWidgetProvider].
 */
class BalaghuOrnateWidgetProvider : AppWidgetProvider() {

  override fun onEnabled(context: Context) {
    super.onEnabled(context)
    BalaghuWidgetWorker.schedulePeriodic(context, BalaghuWidgetStore.getUpdateHours(context))
    BalaghuWidgetWorker.enqueueImmediateReplenish(context)
  }

  override fun onDisabled(context: Context) {
    super.onDisabled(context)
    if (!BalaghuWidgets.hasAnyActive(context)) {
      BalaghuWidgetWorker.cancelPeriodic(context)
    }
  }

  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray
  ) {
    BalaghuWidgetWorker.schedulePeriodic(context, BalaghuWidgetStore.getUpdateHours(context))
    renderWidgets(context, appWidgetManager, appWidgetIds)
  }

  override fun onAppWidgetOptionsChanged(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetId: Int,
    newOptions: Bundle
  ) {
    super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
    val ayah = BalaghuWidgetStore.getCurrentAyah(context)
    val themeConfig = BalaghuWidgetStore.getThemeConfig(context)
    val views = BalaghuOrnateWidgetRenderer.buildRemoteViews(context, appWidgetId, newOptions, ayah, themeConfig)
    appWidgetManager.updateAppWidget(appWidgetId, views)
  }

  companion object {
    fun updateAllWidgets(context: Context) {
      val appCtx = context.applicationContext
      val manager = AppWidgetManager.getInstance(appCtx) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(appCtx, BalaghuOrnateWidgetProvider::class.java))
      if (ids.isNotEmpty()) {
        renderWidgets(appCtx, manager, ids)
      }
    }

    private fun renderWidgets(
      context: Context,
      manager: AppWidgetManager,
      appWidgetIds: IntArray
    ) {
      val ayah = BalaghuWidgetStore.getCurrentAyah(context)
      val themeConfig = BalaghuWidgetStore.getThemeConfig(context)
      for (appWidgetId in appWidgetIds) {
        val options = manager.getAppWidgetOptions(appWidgetId)
        val views = BalaghuOrnateWidgetRenderer.buildRemoteViews(context, appWidgetId, options, ayah, themeConfig)
        manager.updateAppWidget(appWidgetId, views)
      }
    }
  }
}
