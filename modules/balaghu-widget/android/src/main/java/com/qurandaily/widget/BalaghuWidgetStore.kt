package com.qurandaily.widget

import android.content.Context
import android.graphics.Color
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.random.Random

data class WidgetAyah(
  val id: String,
  val globalNumber: Int,
  val surah: String,
  val number: String,
  val reference: String,
  val text: String,
  val tweetText: String
) {
  fun toJson(): JSONObject = JSONObject().apply {
    put("id", id)
    put("globalNumber", globalNumber)
    put("surah", surah)
    put("number", number)
    put("reference", reference)
    put("text", text)
    put("tweetText", tweetText)
  }

  companion object {
    fun fromJson(obj: JSONObject?): WidgetAyah? {
      if (obj == null) return null
      val globalNumber = obj.optInt("globalNumber", -1)
      val id = obj.optString("id", "")
      val surah = obj.optString("surah", "")
      val number = obj.optString("number", "")
      val reference = obj.optString("reference", "")
      val text = obj.optString("text", "")
      val tweetText = obj.optString("tweetText", "")
      if (
        globalNumber !in 1..6236
        || id.isBlank()
        || surah.isBlank()
        || number.isBlank()
        || reference.isBlank()
        || text.isBlank()
        || tweetText.isBlank()
      ) {
        return null
      }
      return WidgetAyah(id, globalNumber, surah, number, reference, text, tweetText)
    }
  }
}

data class WidgetPalette(
  val background: String,
  val card: String,
  val cardMuted: String,
  val brandSurface: String,
  val border: String,
  val subtleBorder: String,
  val text: String,
  val mutedText: String,
  val accent: String,
  val accentText: String
) {
  fun parseColor(hex: String, fallback: String): Int {
    return try {
      Color.parseColor(hex)
    } catch (_: Throwable) {
      Color.parseColor(fallback)
    }
  }

  companion object {
    val DEFAULT_LIGHT = WidgetPalette(
      background = "#FAFAF7",
      card = "#FFFFFF",
      cardMuted = "#F0F6F2",
      brandSurface = "#DDF4EA",
      border = "#E4EAE5",
      subtleBorder = "#EEF2EE",
      text = "#151B18",
      mutedText = "#69746E",
      accent = "#1F7A5C",
      accentText = "#FFFFFF"
    )

    val DEFAULT_DARK = WidgetPalette(
      background = "#0B0F0D",
      card = "#141A17",
      cardMuted = "#19211D",
      brandSurface = "#13251E",
      border = "#26302C",
      subtleBorder = "#202823",
      text = "#F1F5EF",
      mutedText = "#AEB8B2",
      accent = "#73D7B3",
      accentText = "#06130E"
    )

    fun fromJson(obj: JSONObject?, fallback: WidgetPalette): WidgetPalette {
      if (obj == null) return fallback
      return WidgetPalette(
        background = obj.optString("background", fallback.background).ifBlank { fallback.background },
        card = obj.optString("card", fallback.card).ifBlank { fallback.card },
        cardMuted = obj.optString("cardMuted", fallback.cardMuted).ifBlank { fallback.cardMuted },
        brandSurface = obj.optString("brandSurface", fallback.brandSurface).ifBlank { fallback.brandSurface },
        border = obj.optString("border", fallback.border).ifBlank { fallback.border },
        subtleBorder = obj.optString("subtleBorder", fallback.subtleBorder).ifBlank { fallback.subtleBorder },
        text = obj.optString("text", fallback.text).ifBlank { fallback.text },
        mutedText = obj.optString("mutedText", fallback.mutedText).ifBlank { fallback.mutedText },
        accent = obj.optString("accent", fallback.accent).ifBlank { fallback.accent },
        accentText = obj.optString("accentText", fallback.accentText).ifBlank { fallback.accentText }
      )
    }
  }
}

data class WidgetThemeConfig(
  val themePreference: String,
  val light: WidgetPalette,
  val dark: WidgetPalette
) {
  companion object {
    val DEFAULT = WidgetThemeConfig(
      themePreference = "system",
      light = WidgetPalette.DEFAULT_LIGHT,
      dark = WidgetPalette.DEFAULT_DARK
    )

    fun fromJson(obj: JSONObject?): WidgetThemeConfig {
      if (obj == null) return DEFAULT
      val pref = obj.optString("themePreference", "system")
      val normalizedPref = if (pref == "light" || pref == "dark" || pref == "system") pref else "system"
      return WidgetThemeConfig(
        themePreference = normalizedPref,
        light = WidgetPalette.fromJson(obj.optJSONObject("light"), WidgetPalette.DEFAULT_LIGHT),
        dark = WidgetPalette.fromJson(obj.optJSONObject("dark"), WidgetPalette.DEFAULT_DARK)
      )
    }
  }
}

object BalaghuWidgetStore {
  private const val PREFS_NAME = "balaghu_widget_prefs"
  private const val KEY_AYAHS_JSON = "cached_ayahs_json"
  private const val KEY_PUBLISHED_JSON = "published_numbers_json"
  private const val KEY_CURRENT_AYAH_JSON = "current_ayah_json"
  private const val KEY_PENDING_PUBLISHED_JSON = "pending_published_json"
  private const val KEY_THEME_JSON = "theme_config_json"
  private const val KEY_UPDATE_HOURS = "widget_update_hours"
  private const val MAX_CACHED_AYAHS = 24
  private const val MAX_POST_LENGTH = 280
  private const val TOTAL_AYAHS = 6236
  private const val API_BASE = "https://quranapi.pages.dev/api"

  private val STORE_LOCK = Any()
  private val ARABIC_DIGITS = charArrayOf('٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩')
  private val ARABIC_MARKS_REGEX = Regex("[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]")

  private val SURAH_AYAH_COUNTS = intArrayOf(
    7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99,
    128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34,
    30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29,
    18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
    12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19,
    36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
    11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6
  )

  private fun buildAyah(
    surahNo: Int,
    ayahNo: Int,
    globalNumber: Int,
    surah: String,
    text: String
  ): WidgetAyah {
    val arabicNo = toArabicNumber(ayahNo)
    val hashtagSurah = surah.replace(Regex("\\s+"), "_")
    val tweetText = buildString {
      append("يقول النبي ﷺ : «بلغوا عني ولو آية»\n\n")
      append("﴿ ")
      append(text)
      append(" ۝")
      append(arabicNo)
      append("﴾\n\n")
      append("#بلغوا_عنّي_ولو_آية\n")
      append("#سورة_")
      append(hashtagSurah)
    }
    return WidgetAyah(
      id = "$surahNo:$ayahNo",
      globalNumber = globalNumber,
      surah = surah,
      number = arabicNo,
      reference = "آية $arabicNo",
      text = text,
      tweetText = tweetText
    )
  }

  private val FALLBACK_AYAHS: List<WidgetAyah> by lazy {
    listOf(
      buildAyah(1, 1, 1, "الفاتحة", "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ"),
      buildAyah(2, 152, 159, "البقرة", "فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ"),
      buildAyah(3, 139, 432, "آل عمران", "وَلَا تَهِنُوا۟ وَلَا تَحْزَنُوا۟ وَأَنتُمُ ٱلْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ"),
      buildAyah(13, 28, 1735, "الرعد", "ٱلَّذِينَ ءَامَنُوا۟ وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ ٱللَّهِ ۗ أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ"),
      buildAyah(14, 7, 1757, "ابراهيم", "وَإِذْ تَأَذَّنَ رَبُّكُمْ لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ ۖ وَلَئِن كَفَرْتُمْ إِنَّ عَذَابِى لَشَدِيدٌ"),
      buildAyah(20, 114, 2462, "طه", "فَتَعَـٰلَى ٱللَّهُ ٱلْمَلِكُ ٱلْحَقُّ ۗ وَلَا تَعْجَلْ بِٱلْقُرْءَانِ مِن قَبْلِ أَن يُقْضَىٰٓ إِلَيْكَ وَحْيُهُۥ ۖ وَقُل رَّبِّ زِدْنِى عِلْمًا"),
      buildAyah(65, 3, 5220, "الطلاق", "وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ ۚ وَمَن يَتَوَكَّلْ عَلَى ٱللَّهِ فَهُوَ حَسْبُهُۥٓ ۚ إِنَّ ٱللَّهَ بَـٰلِغُ أَمْرِهِۦ ۚ قَدْ جَعَلَ ٱللَّهُ لِكُلِّ شَىْءٍ قَدْرًا"),
      buildAyah(94, 5, 6095, "الشرح", "فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا"),
      buildAyah(94, 6, 6096, "الشرح", "إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا"),
      buildAyah(112, 1, 6222, "الإخلاص", "قُلْ هُوَ ٱللَّهُ أَحَدٌ")
    )
  }

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  private fun toArabicNumber(value: Int): String {
    val raw = value.toString()
    val sb = StringBuilder(raw.length)
    for (ch in raw) {
      val digit = ch - '0'
      if (digit in 0..9) sb.append(ARABIC_DIGITS[digit]) else sb.append(ch)
    }
    return sb.toString()
  }

  private fun normalizeSurahName(name: String): String {
    return name
      .replace(ARABIC_MARKS_REGEX, "")
      .replace(Regex("^سورة\\s+"), "")
      .replace('ٱ', 'ا')
      .trim()
  }

  private fun globalNumberToVerseKey(globalNumber: Int): Pair<Int, Int>? {
    if (globalNumber !in 1..TOTAL_AYAHS) return null
    var rem = globalNumber
    for (index in SURAH_AYAH_COUNTS.indices) {
      val count = SURAH_AYAH_COUNTS[index]
      if (rem <= count) {
        return Pair(index + 1, rem)
      }
      rem -= count
    }
    return null
  }

  private fun parseAyahList(raw: String?): MutableList<WidgetAyah> {
    if (raw.isNullOrBlank()) return mutableListOf()
    return try {
      val arr = JSONArray(raw)
      val list = mutableListOf<WidgetAyah>()
      val seen = HashSet<Int>()
      for (i in 0 until arr.length()) {
        val item = WidgetAyah.fromJson(arr.optJSONObject(i)) ?: continue
        if (item.tweetText.length <= MAX_POST_LENGTH && seen.add(item.globalNumber)) {
          list.add(item)
        }
      }
      list
    } catch (_: Throwable) {
      mutableListOf()
    }
  }

  private fun parseIntSet(raw: String?): MutableSet<Int> {
    if (raw.isNullOrBlank()) return mutableSetOf()
    return try {
      val arr = JSONArray(raw)
      val set = mutableSetOf<Int>()
      for (i in 0 until arr.length()) {
        val num = arr.optInt(i, -1)
        if (num in 1..TOTAL_AYAHS) set.add(num)
      }
      set
    } catch (_: Throwable) {
      mutableSetOf()
    }
  }

  fun getUpdateHours(context: Context): Int = synchronized(STORE_LOCK) {
    val hours = prefs(context).getInt(KEY_UPDATE_HOURS, 6)
    if (hours == 1 || hours == 6 || hours == 24) hours else 6
  }

  fun getThemeConfig(context: Context): WidgetThemeConfig = synchronized(STORE_LOCK) {
    val raw = prefs(context).getString(KEY_THEME_JSON, null) ?: return WidgetThemeConfig.DEFAULT
    return try {
      WidgetThemeConfig.fromJson(JSONObject(raw))
    } catch (_: Throwable) {
      WidgetThemeConfig.DEFAULT
    }
  }

  fun getCurrentAyah(context: Context): WidgetAyah = synchronized(STORE_LOCK) {
    val p = prefs(context)
    val currentRaw = p.getString(KEY_CURRENT_AYAH_JSON, null)
    val current = if (!currentRaw.isNullOrBlank()) {
      try {
        WidgetAyah.fromJson(JSONObject(currentRaw))
      } catch (_: Throwable) {
        null
      }
    } else null

    val published = parseIntSet(p.getString(KEY_PUBLISHED_JSON, null))
    if (current != null && !published.contains(current.globalNumber)) {
      return current
    }

    val cached = parseAyahList(p.getString(KEY_AYAHS_JSON, null))
    val pool = (cached + FALLBACK_AYAHS).distinctBy { it.globalNumber }
    val picked = pool.firstOrNull { !published.contains(it.globalNumber) } ?: FALLBACK_AYAHS.first()
    p.edit().putString(KEY_CURRENT_AYAH_JSON, picked.toJson().toString()).apply()
    return picked
  }

  fun syncFromAppPayload(context: Context, jsonPayload: String): Int = synchronized(STORE_LOCK) {
    val obj = JSONObject(jsonPayload)
    val p = prefs(context)
    val editor = p.edit()

    val incomingAyahs = parseAyahList(obj.optJSONArray("ayahs")?.toString())
    val existingCached = parseAyahList(p.getString(KEY_AYAHS_JSON, null))
    val mergedAyahs = (incomingAyahs + existingCached)
      .distinctBy { it.globalNumber }
      .take(MAX_CACHED_AYAHS)

    val ayahsArr = JSONArray()
    mergedAyahs.forEach { ayahsArr.put(it.toJson()) }
    editor.putString(KEY_AYAHS_JSON, ayahsArr.toString())

    if (obj.has("publishedNumbers")) {
      val pubSet = parseIntSet(obj.optJSONArray("publishedNumbers")?.toString())
      val pubArr = JSONArray()
      pubSet.forEach { pubArr.put(it) }
      editor.putString(KEY_PUBLISHED_JSON, pubArr.toString())
    }

    if (obj.has("theme")) {
      val themeObj = obj.optJSONObject("theme")
      if (themeObj != null) {
        editor.putString(KEY_THEME_JSON, themeObj.toString())
      }
    }

    val updateHours = obj.optInt("widgetUpdateHours", 6)
    val validHours = if (updateHours == 1 || updateHours == 6 || updateHours == 24) updateHours else 6
    editor.putInt(KEY_UPDATE_HOURS, validHours)

    // Ensure current ayah is valid and not already published.
    val pubSet = parseIntSet(
      if (obj.has("publishedNumbers")) obj.optJSONArray("publishedNumbers")?.toString()
      else p.getString(KEY_PUBLISHED_JSON, null)
    )
    val currentRaw = p.getString(KEY_CURRENT_AYAH_JSON, null)
    val current = if (!currentRaw.isNullOrBlank()) {
      try {
        WidgetAyah.fromJson(JSONObject(currentRaw))
      } catch (_: Throwable) {
        null
      }
    } else null

    if (current == null || pubSet.contains(current.globalNumber)) {
      val pool = (mergedAyahs + FALLBACK_AYAHS).distinctBy { it.globalNumber }
      val next = pool.firstOrNull { !pubSet.contains(it.globalNumber) } ?: FALLBACK_AYAHS.first()
      editor.putString(KEY_CURRENT_AYAH_JSON, next.toJson().toString())
    }

    editor.apply()
    return validHours
  }

  fun rotateToNextAyah(context: Context): WidgetAyah = synchronized(STORE_LOCK) {
    val p = prefs(context)
    val current = getCurrentAyah(context)
    val published = parseIntSet(p.getString(KEY_PUBLISHED_JSON, null))
    val cached = parseAyahList(p.getString(KEY_AYAHS_JSON, null))
    val pool = (cached + FALLBACK_AYAHS).distinctBy { it.globalNumber }
    val unpublished = pool.filter { !published.contains(it.globalNumber) }
    val candidates = if (unpublished.isNotEmpty()) unpublished else pool

    val currentIndex = candidates.indexOfFirst { it.globalNumber == current.globalNumber }
    val next = if (candidates.size > 1 && currentIndex != -1) {
      candidates[(currentIndex + 1) % candidates.size]
    } else {
      candidates.firstOrNull { it.globalNumber != current.globalNumber } ?: candidates.first()
    }

    p.edit().putString(KEY_CURRENT_AYAH_JSON, next.toJson().toString()).apply()
    return next
  }

  fun setCurrentAyahAndCache(context: Context, ayah: WidgetAyah) = synchronized(STORE_LOCK) {
    val p = prefs(context)
    val cached = parseAyahList(p.getString(KEY_AYAHS_JSON, null))
    val merged = (listOf(ayah) + cached)
      .distinctBy { it.globalNumber }
      .take(MAX_CACHED_AYAHS)
    val arr = JSONArray()
    merged.forEach { arr.put(it.toJson()) }
    p.edit()
      .putString(KEY_AYAHS_JSON, arr.toString())
      .putString(KEY_CURRENT_AYAH_JSON, ayah.toJson().toString())
      .apply()
  }

  fun appendCachedAyahs(context: Context, ayahs: List<WidgetAyah>) = synchronized(STORE_LOCK) {
    if (ayahs.isEmpty()) return
    val p = prefs(context)
    val cached = parseAyahList(p.getString(KEY_AYAHS_JSON, null))
    val merged = (cached + ayahs)
      .distinctBy { it.globalNumber }
      .take(MAX_CACHED_AYAHS)
    val arr = JSONArray()
    merged.forEach { arr.put(it.toJson()) }
    p.edit().putString(KEY_AYAHS_JSON, arr.toString()).apply()
  }

  fun recordPublishedFromWidget(context: Context, ayah: WidgetAyah): WidgetAyah = synchronized(STORE_LOCK) {
    val p = prefs(context)
    val published = parseIntSet(p.getString(KEY_PUBLISHED_JSON, null))
    published.add(ayah.globalNumber)
    val pubArr = JSONArray()
    published.forEach { pubArr.put(it) }

    val pending = parseAyahList(p.getString(KEY_PENDING_PUBLISHED_JSON, null))
    if (pending.none { it.globalNumber == ayah.globalNumber }) {
      pending.add(ayah)
    }
    val pendingArr = JSONArray()
    pending.forEach { pendingArr.put(it.toJson()) }

    val cached = parseAyahList(p.getString(KEY_AYAHS_JSON, null))
    val pool = (cached + FALLBACK_AYAHS).distinctBy { it.globalNumber }
    val next = pool.firstOrNull { !published.contains(it.globalNumber) && it.globalNumber != ayah.globalNumber }
      ?: pool.firstOrNull { it.globalNumber != ayah.globalNumber }
      ?: FALLBACK_AYAHS.first()

    p.edit()
      .putString(KEY_PUBLISHED_JSON, pubArr.toString())
      .putString(KEY_PENDING_PUBLISHED_JSON, pendingArr.toString())
      .putString(KEY_CURRENT_AYAH_JSON, next.toJson().toString())
      .apply()

    return next
  }

  fun consumePendingPublishedJson(context: Context): String = synchronized(STORE_LOCK) {
    val p = prefs(context)
    val pending = parseAyahList(p.getString(KEY_PENDING_PUBLISHED_JSON, null))
    p.edit().remove(KEY_PENDING_PUBLISHED_JSON).apply()
    val arr = JSONArray()
    pending.forEach { arr.put(it.toJson()) }
    return arr.toString()
  }

  fun fetchFreshAyahFromNetwork(context: Context, maxAttempts: Int = 5): WidgetAyah? {
    val (published, currentNumber) = synchronized(STORE_LOCK) {
      val p = prefs(context)
      Pair(parseIntSet(p.getString(KEY_PUBLISHED_JSON, null)), getCurrentAyah(context).globalNumber)
    }

    val tried = HashSet<Int>(published).apply { add(currentNumber) }
    repeat(maxAttempts) {
      if (tried.size >= TOTAL_AYAHS) return null
      var candidate = Random.nextInt(1, TOTAL_AYAHS + 1)
      var probes = 0
      while (tried.contains(candidate) && probes < 32) {
        candidate = ((candidate) % TOTAL_AYAHS) + 1
        probes++
      }
      if (tried.contains(candidate)) return@repeat
      tried.add(candidate)

      val verseKey = globalNumberToVerseKey(candidate) ?: return@repeat
      val fetched = requestSingleAyah(verseKey.first, verseKey.second, candidate)
      if (fetched != null && fetched.tweetText.length <= MAX_POST_LENGTH) {
        return fetched
      }
    }
    return null
  }

  private fun requestSingleAyah(surahNo: Int, ayahNo: Int, globalNumber: Int): WidgetAyah? {
    var conn: HttpURLConnection? = null
    return try {
      val url = URL("$API_BASE/$surahNo/$ayahNo.json")
      conn = (url.openConnection() as HttpURLConnection).apply {
        connectTimeout = 6000
        readTimeout = 6000
        requestMethod = "GET"
      }
      if (conn.responseCode !in 200..299) return null
      val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
      val json = JSONObject(body)
      if (json.optInt("surahNo", -1) != surahNo || json.optInt("ayahNo", -1) != ayahNo) {
        return null
      }
      val text = json.optString("arabic1", "").trim()
      val surahRaw = json.optString("surahNameArabic", "").trim()
      if (text.isEmpty() || surahRaw.isEmpty()) return null
      buildAyah(surahNo, ayahNo, globalNumber, normalizeSurahName(surahRaw), text)
    } catch (_: Throwable) {
      null
    } finally {
      conn?.disconnect()
    }
  }
}
