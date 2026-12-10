package com.tracelab.app

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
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
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader
import com.tracelab.app.ui.theme.TraceLabTheme

private const val APP_HOST = "appassets.androidplatform.net"
private const val ENTRY_URL = "https://$APP_HOST/assets/www/index.html"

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

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun TraceLabWebAppScreen(
  onWebViewReady: (WebView) -> Unit,
  onShowCustomView: (View, WebChromeClient.CustomViewCallback) -> Unit,
  onHideCustomView: () -> Unit,
) {
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(MaterialTheme.colorScheme.background)
      .systemBarsPadding()
      .imePadding(),
  ) {
    AndroidView(
      modifier = Modifier.fillMaxSize(),
      factory = { context ->
        val assetLoader = WebViewAssetLoader.Builder()
          .setDomain(APP_HOST)
          .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
          .build()

        WebView(context).apply {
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
              return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
              view: WebView,
              request: WebResourceRequest,
            ): Boolean {
              val uri = request.url
              if (uri.host == APP_HOST) return false
              if (!request.isForMainFrame) return false
              return runCatching {
                context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                true
              }.getOrDefault(false)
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
          loadUrl(ENTRY_URL)
        }
      },
    )
  }
}
