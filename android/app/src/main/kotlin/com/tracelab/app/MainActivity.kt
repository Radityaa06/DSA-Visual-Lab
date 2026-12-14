package com.tracelab.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.webkit.WebViewAssetLoader
import com.tracelab.app.ui.theme.TraceLabTheme
import org.json.JSONObject
import java.io.IOException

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
  private var pendingAuthCallback: Uri? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    pendingAuthCallback = intent?.data?.takeIf(::isAuthCallback)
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

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val callback = intent.data?.takeIf(::isAuthCallback) ?: return
    pendingAuthCallback = callback
    webViewRef?.let(::dispatchPendingAuthCallback)
  }

  private fun isAuthCallback(uri: Uri): Boolean =
    uri.scheme == "tracelab" && uri.host == "auth" && uri.path == "/callback"

  fun dispatchPendingAuthCallback(webView: WebView) {
    val callback = pendingAuthCallback ?: return
    val encodedCallback = JSONObject.quote(callback.toString())
    webView.evaluateJavascript(
      """
      (function(url) {
        return typeof window.__tracelabHandleOAuthCallback === "function"
          && window.__tracelabHandleOAuthCallback(url) === true;
      })($encodedCallback)
      """.trimIndent(),
    ) { handled ->
      if (handled == "true" && pendingAuthCallback == callback) {
        pendingAuthCallback = null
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
  val snackbarHostState = remember { SnackbarHostState() }

  LaunchedEffect(Unit) {
    try {
      availableUpdate = AppUpdater.checkForUpdate()
    } catch (exception: IOException) {
      Log.w("TraceLabAppUpdater", "Couldn't check for a newer app release.", exception)
      snackbarHostState.showSnackbar("Couldn't check for app updates. Check your connection.")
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
            override fun onPageFinished(view: WebView, url: String?) {
              super.onPageFinished(view, url)
              activity.dispatchPendingAuthCallback(view)
            }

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
      onDismissRequest = { availableUpdate = null },
      title = { Text("Update Available · v${pending.version}") },
      text = {
        Text(
          "${pending.notes}\n\nFor a safer installation flow, TraceLab opens its official GitHub release page. Download the APK there and let Android handle installation.",
        )
      },
      confirmButton = {
        TextButton(
          onClick = {
            val opened = runCatching {
              context.startActivity(
                Intent(Intent.ACTION_VIEW, Uri.parse(AppUpdater.LATEST_RELEASE_PAGE)),
              )
            }.isSuccess
            if (!opened) {
              Log.w("TraceLabAppUpdater", "Couldn't open the official release page.")
            }
            availableUpdate = null
          },
        ) {
          Text("Open official release")
        }
      },
      dismissButton = {
        TextButton(onClick = { availableUpdate = null }) {
          Text("Later")
        }
      },
    )
  }
}
