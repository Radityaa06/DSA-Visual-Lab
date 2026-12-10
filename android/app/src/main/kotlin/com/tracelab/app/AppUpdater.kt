package com.tracelab.app

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class AppReleaseInfo(
  val version: String,
  val notes: String,
  val apkUrl: String,
  val assetName: String,
)

object AppUpdater {
  private const val LATEST_RELEASE_API =
    "https://api.github.com/repos/Radityaa06/DSA-Visual-Lab/releases/latest"

  internal fun normalizeVersionParts(version: String): List<Int> {
    val clean = version.trim().removePrefix("v").removePrefix("V").substringBefore("-")
    if (clean.isEmpty()) return listOf(0)
    return clean.split(".").map { segment ->
      segment.takeWhile { it.isDigit() }.toIntOrNull() ?: 0
    }
  }

  fun isNewerVersion(remoteVersion: String, currentVersion: String): Boolean {
    val remote = normalizeVersionParts(remoteVersion)
    val current = normalizeVersionParts(currentVersion)
    val maxLen = maxOf(remote.size, current.size)
    for (i in 0 until maxLen) {
      val r = remote.getOrElse(i) { 0 }
      val c = current.getOrElse(i) { 0 }
      if (r != c) return r > c
    }
    return false
  }

  suspend fun checkForUpdate(currentVersion: String = BuildConfig.VERSION_NAME): AppReleaseInfo? =
    withContext(Dispatchers.IO) {
      runCatching {
        val conn = (URL(LATEST_RELEASE_API).openConnection() as HttpURLConnection).apply {
          connectTimeout = 8000
          readTimeout = 8000
          requestMethod = "GET"
          setRequestProperty("Accept", "application/vnd.github+json")
          setRequestProperty("User-Agent", "TraceLab-Android/$currentVersion")
        }
        try {
          if (conn.responseCode !in 200..299) return@runCatching null
          val body = conn.inputStream.bufferedReader().use { it.readText() }
          val json = JSONObject(body)
          if (json.optBoolean("draft", false)) return@runCatching null

          val tag = json.optString("tag_name", "").trim()
          if (tag.isEmpty() || !isNewerVersion(tag, currentVersion)) return@runCatching null

          val assets = json.optJSONArray("assets") ?: return@runCatching null
          var apkUrl = ""
          var apkName = ""
          for (i in 0 until assets.length()) {
            val asset = assets.optJSONObject(i) ?: continue
            val name = asset.optString("name", "")
            val url = asset.optString("browser_download_url", "")
            if (name.endsWith(".apk", ignoreCase = true) && url.isNotEmpty()) {
              apkUrl = url
              apkName = name
              if (name.equals("TraceLab-Android.apk", ignoreCase = true)) break
            }
          }
          if (apkUrl.isEmpty()) return@runCatching null

          AppReleaseInfo(
            version = tag.removePrefix("v").removePrefix("V"),
            notes = json.optString("body", "A newer TraceLab app update is ready to install.")
              .trim()
              .ifEmpty { "A newer TraceLab app update is ready to install." },
            apkUrl = apkUrl,
            assetName = apkName,
          )
        } finally {
          conn.disconnect()
        }
      }.getOrNull()
    }
}
