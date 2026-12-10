package com.tracelab.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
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
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader
import com.tracelab.app.ui.theme.TraceLabTheme
import kotlinx.coroutines.launch

private const val LIVE_HOST = "radityaa06.github.io"
private const val LIVE_SITE_URL = "https://$LIVE_HOST/DSA-Visual-Lab/"
private const val OFFLINE_HOST = "appassets.androidplatform.net"
private const val OFFLINE_ENTRY_URL = "https://$OFFLINE_HOST/assets/www/index.html"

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
                if(document.body.classList.contains('mobile-map-open')){
                  document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
                  return 'handled';
                }
                if(document.body.classList.contains('is-walkthrough-mode') || document.body.classList.contains('is-notes-mode')){
                  if(typeof window.__tracelabGoHome === 'function'){ window.__tracelabGoHome(); return 'handled'; }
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
          onWebViewReady = { wv -> webViewRef = wv },
          onShowCustomView = { view, callback ->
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
          onHideCustomView = {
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

private fun isNetworkAvailable(context: Context): Boolean {
  val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
  val network = cm.activeNetwork ?: return false
  val caps = cm.getNetworkCapabilities(network) ?: return false
  return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
    caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun TraceLabWebAppScreen(
  onWebViewReady: (WebView) -> Unit,
  onShowCustomView: (View, WebChromeClient.CustomViewCallback) -> Unit,
  onHideCustomView: () -> Unit,
) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  var availableUpdate by remember { mutableStateOf<AppReleaseInfo?>(null) }
  var isDownloading by remember { mutableStateOf(false) }
  var downloadProgress by remember { mutableFloatStateOf(0f) }
  var updateStatusNote by remember { mutableStateOf<String?>(null) }

  LaunchedEffect(Unit) {
    val latest = AppUpdater.checkForUpdate()
    if (latest != null) {
      availableUpdate = latest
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
          .setDomain(OFFLINE_HOST)
          .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(ctx))
          .build()

        var fellBackOffline = false
        val startUrl = if (isNetworkAvailable(ctx)) LIVE_SITE_URL else OFFLINE_ENTRY_URL

        WebView(ctx).apply {
          layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
          )
          overScrollMode = View.OVER_SCROLL_NEVER
          isVerticalScrollBarEnabled = true
          isHorizontalScrollBarEnabled = false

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
              return if (request.url.host == OFFLINE_HOST) {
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
              if (host == OFFLINE_HOST || host == LIVE_HOST) return false
              if (!request.isForMainFrame) return false
              return runCatching {
                ctx.startActivity(Intent(Intent.ACTION_VIEW, uri))
                true
              }.getOrDefault(false)
            }

            override fun onReceivedError(
              view: WebView,
              request: WebResourceRequest,
              error: WebResourceError,
            ) {
              if (!fellBackOffline && request.isForMainFrame && request.url.host == LIVE_HOST) {
                fellBackOffline = true
                view.loadUrl(OFFLINE_ENTRY_URL)
              }
            }
          }

          webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
              if (view != null && callback != null) {
                onShowCustomView(view, callback)
              }
            }

            override fun onHideCustomView() {
              onHideCustomView()
            }
          }

          onWebViewReady(this)
          loadUrl(startUrl)
        }
      },
    )
  }

  val pending = availableUpdate
  if (pending != null) {
    AlertDialog(
      onDismissRequest = { if (!isDownloading) availableUpdate = null },
      title = { Text("Update Available · v${pending.version}") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Text(pending.notes)
          if (isDownloading) {
            LinearProgressIndicator(
              progress = { downloadProgress },
              modifier = Modifier.fillMaxWidth(),
            )
            Text("Downloading ${pending.assetName} (${(downloadProgress * 100).toInt()}%)…")
          }
          val note = updateStatusNote
          if (note != null) {
            Text(note, color = MaterialTheme.colorScheme.primary)
          }
        }
      },
      confirmButton = {
        TextButton(
          enabled = !isDownloading,
          onClick = {
            isDownloading = true
            updateStatusNote = null
            scope.launch {
              val file = AppUpdater.downloadApk(context, pending.apkUrl) { p ->
                downloadProgress = p
              }
              isDownloading = false
              if (file == null) {
                updateStatusNote = "Download failed. Opening release page…"
                runCatching {
                  context.startActivity(
                    Intent(
                      Intent.ACTION_VIEW,
                      android.net.Uri.parse(pending.apkUrl),
                    ),
                  )
                }
              } else {
                val startedInstall = AppUpdater.launchApkInstaller(context, file)
                if (startedInstall) {
                  availableUpdate = null
                } else {
                  updateStatusNote = "Allow app installs for TraceLab, then tap Update Now again."
                }
              }
            }
          },
        ) {
          Text(if (isDownloading) "Downloading…" else "Update Now")
        }
      },
      dismissButton = {
        if (!isDownloading) {
          TextButton(onClick = { availableUpdate = null }) {
            Text("Later")
          }
        }
      },
    )
  }
}
