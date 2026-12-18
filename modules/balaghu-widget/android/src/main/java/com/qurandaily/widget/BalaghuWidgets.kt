package com.qurandaily.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context

/**
 * Fan-out helpers shared by every widget type in this module.
 * All widget types read the same current ayah from [BalaghuWidgetStore],
 * so any refresh/publish must redraw all of them.
 */
object BalaghuWidgets {
  private val providers = listOf(
    BalaghuAyahWidgetProvider::class.java,
    BalaghuOrnateWidgetProvider::class.java
  )

  fun hasAnyActive(context: Context): Boolean {
    val appCtx = context.applicationContext
    val manager = AppWidgetManager.getInstance(appCtx) ?: return false
    return providers.any { provider ->
      manager.getAppWidgetIds(ComponentName(appCtx, provider)).isNotEmpty()
    }
  }

  fun updateAll(context: Context) {
    BalaghuAyahWidgetProvider.updateAllWidgets(context)
    BalaghuOrnateWidgetProvider.updateAllWidgets(context)
  }
}
