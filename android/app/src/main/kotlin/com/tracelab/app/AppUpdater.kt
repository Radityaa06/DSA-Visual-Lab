package com.tracelab.app

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

data class AppReleaseInfo(
  val version: String,
  val notes: String,
)

object AppUpdater {
  const val LATEST_RELEASE_PAGE =
    "https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest"

  internal fun releaseTagFromUrl(url: URL): String? {
    if (url.protocol != "https" || !url.host.equals("github.com", ignoreCase = true)) return null
    val prefix = "/Radityaa06/DSA-Visual-Lab/releases/tag/"
    val tag = url.path.removePrefix(prefix)
    if (tag == url.path || !tag.matches(Regex("v?\\d+(?:\\.\\d+)*(?:[-+][A-Za-z0-9.-]+)?"))) {
      return null
    }
    return tag
  }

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
      val connection = (URL(LATEST_RELEASE_PAGE).openConnection() as HttpURLConnection).apply {
        connectTimeout = 10000
        readTimeout = 10000
        requestMethod = "HEAD"
        instanceFollowRedirects = true
        setRequestProperty("User-Agent", "TraceLab-Android/$currentVersion")
      }
      try {
        val responseCode = connection.responseCode
        if (responseCode !in 200..299) {
          throw IOException("GitHub release check returned HTTP $responseCode.")
        }
        val tag = releaseTagFromUrl(connection.url)
          ?: throw IOException("GitHub did not redirect to a valid TraceLab release.")
        if (!isNewerVersion(tag, currentVersion)) return@withContext null

        AppReleaseInfo(
          version = tag.removePrefix("v").removePrefix("V"),
          notes = "A newer TraceLab update is ready. Download it from the official GitHub release page.",
        )
      } finally {
        connection.disconnect()
      }
    }
}
