package com.qurandaily.widget

import android.content.Context
import androidx.work.Constraints
import androidx.work.Data
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

class BalaghuWidgetWorker(
  context: Context,
  params: WorkerParameters
) : Worker(context, params) {

  override fun doWork(): Result {
    val mode = inputData.getString(KEY_MODE) ?: MODE_PERIODIC_ROTATE

    if (mode == MODE_REPLENISH) {
      val fetched = BalaghuWidgetStore.fetchFreshAyahFromNetwork(applicationContext, maxAttempts = 5)
      if (fetched != null) {
        BalaghuWidgetStore.appendCachedAyahs(applicationContext, listOf(fetched))
      }
      return Result.success()
    }

    val fetched = BalaghuWidgetStore.fetchFreshAyahFromNetwork(applicationContext, maxAttempts = 5)
    if (fetched != null) {
      BalaghuWidgetStore.setCurrentAyahAndCache(applicationContext, fetched)
    } else {
      BalaghuWidgetStore.rotateToNextAyah(applicationContext)
    }

    BalaghuWidgets.updateAll(applicationContext)
    return Result.success()
  }

  companion object {
    private const val PERIODIC_WORK_NAME = "balaghu_widget_periodic_refresh"
    private const val REPLENISH_WORK_NAME = "balaghu_widget_replenish"
    private const val KEY_MODE = "mode"
    private const val MODE_PERIODIC_ROTATE = "periodic_rotate"
    private const val MODE_REPLENISH = "replenish"

    fun schedulePeriodic(context: Context, intervalHours: Int) {
      val safeHours = when (intervalHours) {
        1, 6, 24 -> intervalHours.toLong()
        else -> 6L
      }
      val data = Data.Builder()
        .putString(KEY_MODE, MODE_PERIODIC_ROTATE)
        .build()
      val request = PeriodicWorkRequest.Builder(BalaghuWidgetWorker::class.java, safeHours, TimeUnit.HOURS)
        .setInitialDelay(safeHours, TimeUnit.HOURS)
        .setInputData(data)
        .build()

      WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
        PERIODIC_WORK_NAME,
        ExistingPeriodicWorkPolicy.UPDATE,
        request
      )
    }

    fun cancelPeriodic(context: Context) {
      WorkManager.getInstance(context.applicationContext).cancelUniqueWork(PERIODIC_WORK_NAME)
    }

    fun enqueueImmediateReplenish(context: Context) {
      val constraints = Constraints.Builder()
        .setRequiredNetworkType(NetworkType.CONNECTED)
        .build()
      val data = Data.Builder()
        .putString(KEY_MODE, MODE_REPLENISH)
        .build()
      val request = OneTimeWorkRequest.Builder(BalaghuWidgetWorker::class.java)
        .setConstraints(constraints)
        .setInputData(data)
        .build()

      WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
        REPLENISH_WORK_NAME,
        ExistingWorkPolicy.KEEP,
        request
      )
    }
  }
}
