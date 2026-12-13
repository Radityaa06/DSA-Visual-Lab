package com.tracelab.app

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.Settings
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.webkit.WebViewAssetLoader
import com.tracelab.app.ui.theme.TraceLabTheme
import java.io.File
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

private const val APP_HOST = "appassets.androidplatform.net"
private const val APP_ENTRY_URL = "https://$APP_HOST/assets/www/index.html"

private class AndroidBridge(
  private val activity: MainActivity,
  private val webView: WebView,
) {
  @JavascriptInterface
  fun isStandaloneApp(): Boolean = true

  @JavascriptInterface
  fun printPage() {
    activity.runOnUiThread {
      val printManager = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
        ?: return@runOnUiThread
      val jobName = "TraceLab Study Notes"
      val adapter = webView.createPrintDocumentAdapter(jobName)
      printManager.print(jobName, adapter, PrintAttributes.Builder().build())
    }
  }
}

class MainActivity : ComponentActivity() {
  private var webViewRef: WebView? = null
  private var customViewContainer: FrameLayout? = null
  private var customViewCallback: WebChromeClient.CustomViewCallback? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()

    onBackPressedDispatcher.addCallback(
      this,
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          val customCallback = customViewCallback
          if (customCallback != null) {
            customCallback.onCustomViewHidden()
            return
          }
          val wv = webViewRef
          if (wv != null && wv.canGoBack()) {
            wv.goBack()
            return
          }
          if (wv != null) {
            wv.evaluateJavascript(
              """
              (function(){
                if(typeof window.__tracelabMobileBack === 'function'){
                  return window.__tracelabMobileBack() ? 'handled' : 'exit';
                }
                if(!document.getElementById('tlCourseHome') && typeof window.__tracelabGoHome === 'function'){
                  window.__tracelabGoHome();
                  return 'handled';
                }
                return 'exit';
              })()
              """.trimIndent(),
            ) { result ->
              if (result != "\"handled\"") {
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
                isEnabled = true
              }
            }
            return
          }
          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
        }
      },
    )

    setContent {
      TraceLabTheme {
        TraceLabWebAppScreen(
          activity = this,
          onWebViewReady = { wv -> webViewRef = wv },
          showCustomView = { view, callback ->
            customViewCallback?.onCustomViewHidden()
            customViewCallback = callback
            val container = FrameLayout(this).apply {
              setBackgroundColor(Color.BLACK)
              addView(
                view,
                FrameLayout.LayoutParams(
                  ViewGroup.LayoutParams.MATCH_PARENT,
                  ViewGroup.LayoutParams.MATCH_PARENT,
                ),
              )
            }
            customViewContainer = container
            (window.decorView as? ViewGroup)?.addView(container)
          },
          hideCustomView = {
            customViewContainer?.let { container ->
              (window.decorView as? ViewGroup)?.removeView(container)
            }
            customViewContainer = null
            customViewCallback = null
          },
        )
      }
    }
  }

  override fun onPause() {
    webViewRef?.onPause()
    super.onPause()
  }

  override fun onResume() {
    super.onResume()
    webViewRef?.onResume()
  }

  override fun onDestroy() {
    webViewRef?.destroy()
    webViewRef = null
    super.onDestroy()
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun TraceLabWebAppScreen(
  activity: MainActivity,
  onWebViewReady: (WebView) -> Unit,
  showCustomView: (View, WebChromeClient.CustomViewCallback) -> Unit,
  hideCustomView: () -> Unit,
) {
  val context = LocalContext.current
  var availableUpdate by remember { mutableStateOf<AppReleaseInfo?>(null) }
  var downloadedApk by remember { mutableStateOf<File?>(null) }
  var isDownloadingUpdate by remember { mutableStateOf(false) }
  var downloadProgress by remember { mutableStateOf(0) }
  var downloadError by remember { mutableStateOf<String?>(null) }
  var canInstallApks by remember {
    mutableStateOf(
      Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
        activity.packageManager.canRequestPackageInstalls(),
    )
  }
  val snackbarHostState = remember { SnackbarHostState() }
  val coroutineScope = rememberCoroutineScope()

  LaunchedEffect(Unit) {
    try {
      availableUpdate = AppUpdater.checkForUpdate()
    } catch (exception: IOException) {
      Log.w("TraceLabAppUpdater", "Couldn't check for a newer app release.", exception)
      snackbarHostState.showSnackbar("Couldn't check for app updates. Check your connection.")
    }
  }

  DisposableEffect(activity) {
    val observer = LifecycleEventObserver { _, event ->
      if (event == Lifecycle.Event.ON_RESUME) {
        canInstallApks = Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
          activity.packageManager.canRequestPackageInstalls()
      }
    }
    activity.lifecycle.addObserver(observer)
    onDispose { activity.lifecycle.removeObserver(observer) }
  }

  fun startInstaller(apkFile: File) {
    try {
      val apkUri = FileProvider.getUriForFile(
        context,
        "${context.packageName}.fileprovider",
        apkFile,
      )
      val installIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(apkUri, "application/vnd.android.package-archive")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      context.startActivity(installIntent)
    } catch (exception: ActivityNotFoundException) {
      downloadError = "Android couldn't open the package installer. Try again later."
    } catch (exception: SecurityException) {
      downloadError = "Android denied access to the downloaded update. Please try again."
    }
  }

  fun openInstallPermissionSettings() {
    try {
      context.startActivity(
        Intent(
          Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
          Uri.parse("package:${context.packageName}"),
        ),
      )
    } catch (exception: ActivityNotFoundException) {
      downloadError = "Couldn't open Android's install-permission settings."
    } catch (exception: SecurityException) {
      downloadError = "Android denied access to install-permission settings."
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
      .systemBarsPadding()
      .imePadding(),
  ) {
    AndroidView(
      modifier = Modifier.fillMaxSize(),
      factory = { ctx ->
        val assetLoader = WebViewAssetLoader.Builder()
          .setDomain(APP_HOST)
          .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(ctx))
          .build()

        WebView(ctx).apply {
          layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
          )
          overScrollMode = View.OVER_SCROLL_NEVER
          isVerticalScrollBarEnabled = true
          isHorizontalScrollBarEnabled = false
          addJavascriptInterface(AndroidBridge(activity, this), "TraceLabAndroid")

          settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            loadsImagesAutomatically = true
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = WebSettings.LOAD_DEFAULT
          }

          webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
              view: WebView,
              request: WebResourceRequest,
            ): WebResourceResponse? {
              return if (request.url.host == APP_HOST) {
                assetLoader.shouldInterceptRequest(request.url)
              } else {
                null
              }
            }

            override fun shouldOverrideUrlLoading(
              view: WebView,
              request: WebResourceRequest,
            ): Boolean {
              val uri = request.url
              val host = uri.host ?: ""
              if (host == APP_HOST) return false
              if (!request.isForMainFrame) return false
              return runCatching {
                ctx.startActivity(Intent(Intent.ACTION_VIEW, uri))
                true
              }.getOrDefault(false)
            }
          }

          webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
              if (view != null && callback != null) {
                showCustomView(view, callback)
              }
            }

            override fun onHideCustomView() {
              hideCustomView()
            }
          }

          onWebViewReady(this)
          loadUrl(APP_ENTRY_URL)
        }
      },
    )
    SnackbarHost(
      hostState = snackbarHostState,
      modifier = Modifier
        .align(Alignment.BottomCenter)
        .padding(16.dp),
    )
  }

  val pending = availableUpdate
  if (pending != null) {
    AlertDialog(
      onDismissRequest = {
        if (!isDownloadingUpdate) {
          availableUpdate = null
          downloadedApk?.delete()
        }
      },
      title = { Text("Update Available · v${pending.version}") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
          val message = when {
            isDownloadingUpdate -> "Downloading update… $downloadProgress%"
            downloadError != null -> downloadError!!
            downloadedApk != null && !canInstallApks ->
              "The APK is downloaded. Allow TraceLab to install apps from Android settings, then return here."
            downloadedApk != null ->
              "The APK is downloaded. Android will ask you to confirm installation."
            else -> "${pending.notes}\n\nAndroid will ask you to confirm the installation."
          }
          Text(message)
          if (isDownloadingUpdate) {
            LinearProgressIndicator(
              progress = { downloadProgress / 100f },
              modifier = Modifier.fillMaxWidth(),
            )
          }
        }
      },
      confirmButton = {
        TextButton(
          enabled = !isDownloadingUpdate,
          onClick = {
            val apkFile = downloadedApk
            if (apkFile != null) {
              if (canInstallApks) {
                startInstaller(apkFile)
              } else {
                openInstallPermissionSettings()
              }
            } else {
              isDownloadingUpdate = true
              downloadProgress = 0
              downloadError = null
              coroutineScope.launch {
                try {
                  val downloaded = AppUpdater.downloadApk(context.cacheDir, pending) {
                    downloadProgress = it
                  }
                  try {
                    AppUpdater.validateDownloadedApk(context, downloaded, pending)
                  } catch (exception: IOException) {
                    downloaded.delete()
                    throw exception
                  }
                  downloadedApk = downloaded
                  canInstallApks = Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
                    activity.packageManager.canRequestPackageInstalls()
                  if (canInstallApks) startInstaller(downloaded)
                } catch (exception: CancellationException) {
                  throw exception
                } catch (exception: Exception) {
                  Log.e("TraceLabAppUpdater", "Couldn't download or validate the update.", exception)
                  downloadError = exception.message ?: "Couldn't download the update. Please try again."
                } finally {
                  isDownloadingUpdate = false
                }
              }
            }
          },
        ) {
          Text(
            when {
              isDownloadingUpdate -> "Downloading…"
              downloadedApk != null && canInstallApks -> "Install Update"
              downloadedApk != null -> "Allow Install"
              else -> "Download & Install"
            },
          )
        }
      },
      dismissButton = {
        TextButton(
          enabled = !isDownloadingUpdate,
          onClick = {
            availableUpdate = null
            downloadedApk?.delete()
          },
        ) {
          Text("Later")
        }
      },
    )
  }
}
