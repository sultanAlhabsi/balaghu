package com.qurandaily.widget

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import org.json.JSONObject

class BalaghuWidgetActionActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    val rawAyahJson = intent?.getStringExtra(EXTRA_AYAH_JSON)
    val parsedAyah = if (!rawAyahJson.isNullOrBlank()) {
      try {
        WidgetAyah.fromJson(JSONObject(rawAyahJson))
      } catch (_: Throwable) {
        null
      }
    } else null

    val targetAyah = parsedAyah ?: BalaghuWidgetStore.getCurrentAyah(this)
    BalaghuWidgetStore.recordPublishedFromWidget(this, targetAyah)
    BalaghuWidgets.updateAll(this)
    BalaghuWidgetWorker.enqueueImmediateReplenish(this)

    try {
      val composeUrl = "https://x.com/intent/tweet?text=${Uri.encode(targetAyah.tweetText)}"
      val xIntent = Intent(Intent.ACTION_VIEW, Uri.parse(composeUrl)).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK
      }
      startActivity(xIntent)
    } catch (_: Throwable) {
      // Fall back to opening the main app if no browser/X handler can open the intent.
      packageManager.getLaunchIntentForPackage(packageName)?.let { launchIntent ->
        launchIntent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        startActivity(launchIntent)
      }
    }

    finish()
  }

  companion object {
    const val ACTION_PUBLISH_AYAH = "com.qurandaily.widget.ACTION_PUBLISH_AYAH"
    const val EXTRA_AYAH_JSON = "extra_ayah_json"
  }
}
