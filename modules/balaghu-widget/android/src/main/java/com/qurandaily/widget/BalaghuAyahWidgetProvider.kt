package com.qurandaily.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle

class BalaghuAyahWidgetProvider : AppWidgetProvider() {

  override fun onEnabled(context: Context) {
    super.onEnabled(context)
    val intervalHours = BalaghuWidgetStore.getUpdateHours(context)
    BalaghuWidgetWorker.schedulePeriodic(context, intervalHours)
    BalaghuWidgetWorker.enqueueImmediateReplenish(context)
  }

  override fun onDisabled(context: Context) {
    super.onDisabled(context)
    // The periodic worker is shared with the ornate widget: keep it while any widget remains.
    if (!BalaghuWidgets.hasAnyActive(context)) {
      BalaghuWidgetWorker.cancelPeriodic(context)
    }
  }

  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray
  ) {
    val intervalHours = BalaghuWidgetStore.getUpdateHours(context)
    BalaghuWidgetWorker.schedulePeriodic(context, intervalHours)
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
    val views = BalaghuWidgetRenderer.buildRemoteViews(context, appWidgetId, newOptions, ayah, themeConfig)
    appWidgetManager.updateAppWidget(appWidgetId, views)
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == ACTION_REFRESH_AYAH) {
      BalaghuWidgetStore.rotateToNextAyah(context)
      BalaghuWidgets.updateAll(context)
      BalaghuWidgetWorker.enqueueImmediateReplenish(context)
    }
  }

  companion object {
    const val ACTION_REFRESH_AYAH = "com.qurandaily.widget.ACTION_REFRESH_AYAH"

    fun updateAllWidgets(context: Context) {
      val appCtx = context.applicationContext
      val manager = AppWidgetManager.getInstance(appCtx) ?: return
      val component = ComponentName(appCtx, BalaghuAyahWidgetProvider::class.java)
      val ids = manager.getAppWidgetIds(component)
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
        val views = BalaghuWidgetRenderer.buildRemoteViews(context, appWidgetId, options, ayah, themeConfig)
        manager.updateAppWidget(appWidgetId, views)
      }
    }
  }
}
