package com.tracelab.app

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

data class AppReleaseInfo(
  val version: String,
  val notes: String,
  val apkUrl: String,
  val assetName: String,
)

object AppUpdater {
  private const val LATEST_RELEASE_PAGE =
    "https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest"
  private const val LATEST_APK_URL =
    "https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest/download/TraceLab-Android.apk"
  private const val MAX_APK_SIZE_BYTES = 200L * 1024 * 1024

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
          notes = "A newer TraceLab update is ready to download.",
          apkUrl = LATEST_APK_URL,
          assetName = "TraceLab-Android.apk",
        )
      } finally {
        connection.disconnect()
      }
    }

  suspend fun downloadApk(
    cacheDir: File,
    release: AppReleaseInfo,
    onProgress: (Int) -> Unit,
  ): File = withContext(Dispatchers.IO) {
    if (release.apkUrl != LATEST_APK_URL) {
      throw IOException("The update download URL is not supported.")
    }

    val updateDirectory = File(cacheDir, "updates")
    if (!updateDirectory.isDirectory && !updateDirectory.mkdirs()) {
      throw IOException("Couldn't prepare storage for the update.")
    }

    val safeVersion = release.version.replace(Regex("[^A-Za-z0-9._-]"), "_")
    val apkFile = File(updateDirectory, "TraceLab-$safeVersion.apk")
    val partialFile = File(updateDirectory, "TraceLab-$safeVersion.apk.part")
    apkFile.delete()
    partialFile.delete()

    val connection = (URL(release.apkUrl).openConnection() as HttpURLConnection).apply {
      connectTimeout = 15000
      readTimeout = 30000
      requestMethod = "GET"
      instanceFollowRedirects = true
      setRequestProperty("User-Agent", "TraceLab-Android/${BuildConfig.VERSION_NAME}")
    }

    try {
      val responseCode = connection.responseCode
      if (responseCode !in 200..299) {
        throw IOException("APK download returned HTTP $responseCode.")
      }
      if (connection.url.protocol != "https" || !isTrustedDownloadHost(connection.url.host)) {
        throw IOException("APK download redirected to an untrusted host.")
      }

      val contentType = connection.contentType?.substringBefore(';')?.lowercase()
      if (contentType != null &&
        contentType != "application/vnd.android.package-archive" &&
        contentType != "application/octet-stream"
      ) {
        throw IOException("GitHub returned an unexpected file instead of the APK.")
      }

      val expectedSize = connection.contentLengthLong
      if (expectedSize > MAX_APK_SIZE_BYTES) {
        throw IOException("The update APK is larger than expected.")
      }

      var downloaded = 0L
      var lastProgressBucket = -1
      connection.inputStream.buffered().use { input ->
        FileOutputStream(partialFile).buffered().use { output ->
          val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
          while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            downloaded += count
            if (downloaded > MAX_APK_SIZE_BYTES) {
              throw IOException("The update APK is larger than expected.")
            }
            output.write(buffer, 0, count)
            if (expectedSize > 0) {
              val progress = ((downloaded * 100) / expectedSize).toInt().coerceIn(0, 100)
              val bucket = progress / 5
              if (bucket != lastProgressBucket || progress == 100) {
                lastProgressBucket = bucket
                withContext(Dispatchers.Main.immediate) { onProgress(progress) }
              }
            }
          }
        }
      }

      if (downloaded == 0L || (expectedSize > 0 && downloaded != expectedSize)) {
        throw IOException("The update download was incomplete.")
      }
      if (!partialFile.renameTo(apkFile)) {
        throw IOException("Couldn't save the downloaded update.")
      }
      apkFile
    } catch (exception: Exception) {
      partialFile.delete()
      apkFile.delete()
      throw exception
    } finally {
      connection.disconnect()
    }
  }

  fun validateDownloadedApk(context: Context, apkFile: File, release: AppReleaseInfo) {
    @Suppress("DEPRECATION")
    val packageInfo = context.packageManager.getPackageArchiveInfo(apkFile.absolutePath, 0)
      ?: throw IOException("The downloaded file isn't a valid Android app.")
    if (packageInfo.packageName != context.packageName) {
      throw IOException("The downloaded APK isn't the TraceLab app.")
    }
    val downloadedVersion = packageInfo.versionName
      ?: throw IOException("The downloaded APK has no version information.")
    if (downloadedVersion != release.version || !isNewerVersion(downloadedVersion, BuildConfig.VERSION_NAME)) {
      throw IOException("The downloaded APK version doesn't match the available update.")
    }
  }

  private fun isTrustedDownloadHost(host: String): Boolean =
    host.equals("github.com", ignoreCase = true) ||
      host.equals("githubusercontent.com", ignoreCase = true) ||
      host.endsWith(".githubusercontent.com", ignoreCase = true)
}
