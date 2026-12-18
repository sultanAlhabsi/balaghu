package com.qurandaily.widget

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BalaghuWidgetModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  override fun definition() = ModuleDefinition {
    Name("BalaghuWidget")

    AsyncFunction("syncStateAsync") { jsonPayload: String ->
      val appCtx = context.applicationContext
      val intervalHours = BalaghuWidgetStore.syncFromAppPayload(appCtx, jsonPayload)
      if (BalaghuWidgets.hasAnyActive(appCtx)) {
        BalaghuWidgetWorker.schedulePeriodic(appCtx, intervalHours)
        BalaghuWidgets.updateAll(appCtx)
      }
      true
    }

    AsyncFunction("refreshNowAsync") {
      val appCtx = context.applicationContext
      BalaghuWidgetStore.rotateToNextAyah(appCtx)
      BalaghuWidgets.updateAll(appCtx)
      BalaghuWidgetWorker.enqueueImmediateReplenish(appCtx)
      true
    }

    AsyncFunction("consumePendingPublishedAsync") {
      val appCtx = context.applicationContext
      BalaghuWidgetStore.consumePendingPublishedJson(appCtx)
    }
  }
}
