package com.tracelab.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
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
  private const val RAW_APK_FALLBACK_URL =
    "https://raw.githubusercontent.com/Radityaa06/DSA-Visual-Lab/main/android/release/TraceLab-Android.apk"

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
              break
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

  private fun isValidApkFile(file: File): Boolean {
    if (!file.exists() || file.length() < 1_000_000L) return false
    return runCatching {
      file.inputStream().use { input ->
        val header = ByteArray(4)
        input.read(header) == 4 &&
          header[0] == 0x50.toByte() &&
          header[1] == 0x4B.toByte() &&
          header[2] == 0x03.toByte() &&
          header[3] == 0x04.toByte()
      }
    }.getOrDefault(false)
  }

  private fun downloadFromUrl(url: String, target: File, onProgress: (Float) -> Unit): Boolean {
    if (target.exists()) target.delete()
    val conn = (URL(url).openConnection() as HttpURLConnection).apply {
      connectTimeout = 15000
      readTimeout = 30000
      instanceFollowRedirects = true
      setRequestProperty("User-Agent", "TraceLab-Android/${BuildConfig.VERSION_NAME}")
    }
    return try {
      if (conn.responseCode !in 200..299) return false
      val totalBytes = conn.contentLengthLong.coerceAtLeast(1L)
      var downloaded = 0L
      val buffer = ByteArray(16 * 1024)
      conn.inputStream.use { input ->
        FileOutputStream(target).use { output ->
          while (true) {
            val read = input.read(buffer)
            if (read <= 0) break
            output.write(buffer, 0, read)
            downloaded += read
            if (conn.contentLengthLong > 0) {
              onProgress((downloaded.toFloat() / totalBytes).coerceIn(0f, 1f))
            }
          }
        }
      }
      isValidApkFile(target)
    } finally {
      conn.disconnect()
    }
  }

  suspend fun downloadApk(
    context: Context,
    apkUrl: String,
    onProgress: (Float) -> Unit,
  ): File? = withContext(Dispatchers.IO) {
    runCatching {
      val updatesDir = File(context.cacheDir, "updates").apply { mkdirs() }
      val target = File(updatesDir, "tracelab-update.apk")
      val candidates = listOf(apkUrl, RAW_APK_FALLBACK_URL).distinct()
      for (candidate in candidates) {
        val ok = runCatching { downloadFromUrl(candidate, target, onProgress) }.getOrDefault(false)
        if (ok) {
          onProgress(1f)
          return@runCatching target
        }
      }
      if (target.exists()) target.delete()
      null
    }.getOrNull()
  }

  fun launchApkInstaller(context: Context, apkFile: File): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      !context.packageManager.canRequestPackageInstalls()
    ) {
      val settingsIntent = Intent(
        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
        Uri.parse("package:${context.packageName}"),
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(settingsIntent)
      return false
    }

    val uri = FileProvider.getUriForFile(
      context,
      "${context.packageName}.fileprovider",
      apkFile,
    )
    val installIntent = Intent(Intent.ACTION_VIEW).apply {
      setDataAndType(uri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(installIntent)
    return true
  }
}
