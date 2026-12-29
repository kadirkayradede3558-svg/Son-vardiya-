package com.example

import android.annotation.SuppressLint
import android.graphics.Color as AndroidColor
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.multiplayer.MultiplayerModalOverlay
import com.example.multiplayer.MultiplayerViewModel
import com.example.multiplayer.RoomPlayerState
import com.example.multiplayer.RoomState
import com.example.multiplayer.UiState
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.IOException

class MainActivity : ComponentActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      window.attributes.layoutInDisplayCutoutMode =
        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    }
    hideSystemBars()

    setContent {
      SonVardiyaHostScreen(onExitRequested = { finish() })
    }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      hideSystemBars()
    }
  }

  private fun hideSystemBars() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
}

private const val ASSET_HOST = "appassets.androidplatform.net"
private const val ENTRY_URL = "https://$ASSET_HOST/index.html"
private const val ASSET_ROOT = "www"

private class NativeMultiplayerBridge(
  private val onPost: (() -> Unit) -> Unit,
  private val onOpenLobby: (String) -> Unit,
  private val onLeaveLobby: () -> Unit,
  private val getVm: () -> MultiplayerViewModel?,
) {
  @JavascriptInterface
  fun openMultiplayer(defaultDiff: String?) {
    onPost { onOpenLobby(defaultDiff ?: "medium") }
  }

  @JavascriptInterface
  fun leaveMultiplayer() {
    onPost {
      onLeaveLobby()
      getVm()?.leaveRoom()
    }
  }

  @JavascriptInterface
  fun syncLocalPlayer(
    x: Double,
    z: Double,
    yaw: Double,
    eyeY: Double,
    flashlightOn: Boolean,
    crouching: Boolean,
    hidingType: String?,
    lives: Int,
  ) {
    getVm()?.pushPlayerState(
      x = x,
      z = z,
      yaw = yaw,
      eyeY = eyeY,
      flashlightOn = flashlightOn,
      crouching = crouching,
      hiding = hidingType ?: "none",
      lives = lives.toLong(),
    )
  }

  @JavascriptInterface
  fun syncHostStalker(
    x: Double,
    z: Double,
    yaw: Double,
    state: String?,
    frozenUntil: Double,
    alarmActive: Boolean,
  ) {
    getVm()?.pushHostStalker(
      x = x,
      z = z,
      yaw = yaw,
      state = state ?: "PATROL",
      frozenUntil = frozenUntil.toLong(),
      alarmActive = alarmActive,
    )
  }

  @JavascriptInterface
  fun syncSharedWorld(jsonStr: String?) {
    if (jsonStr.isNullOrBlank()) return
    try {
      val o = JSONObject(jsonStr)
      val doors = jsonArrayToList(o.optJSONArray("doorsOpen"))
      val items = jsonArrayToList(o.optJSONArray("collectedItems"))
      val notes = jsonArrayToList(o.optJSONArray("collectedNotes"))
      getVm()?.pushSharedWorld(
        doorsOpen = doors,
        collectedItems = items,
        collectedNotes = notes,
        fuseInserted = o.optBoolean("fuseInserted", false),
        breakerSolved = o.optBoolean("breakerSolved", false),
        acousticSolved = o.optBoolean("acousticSolved", false),
        evacSolved = o.optBoolean("evacSolved", false),
        alarmActive = o.optBoolean("alarmActive", false),
        stalkerState = if (o.has("stalkerState")) o.optString("stalkerState") else null,
        stalkerFrozenUntil = if (o.has("stalkerFrozenUntil")) o.optLong("stalkerFrozenUntil") else null,
      )
    } catch (e: Exception) {
      Log.w("SonVardiyaMP", "Invalid shared world payload: ${e.message}")
    }
  }

  @JavascriptInterface
  fun finishGame(escaped: Boolean) {
    getVm()?.finishGame(escaped)
  }

  private fun jsonArrayToList(arr: JSONArray?): List<String> {
    if (arr == null) return emptyList()
    val list = ArrayList<String>(arr.length())
    for (i in 0 until arr.length()) {
      list.add(arr.optString(i))
    }
    return list
  }
}

private fun roomToJson(room: RoomState, myUid: String, players: List<RoomPlayerState>): String {
  val root = JSONObject()
  root.put("code", room.code)
  root.put("hostId", room.hostId)
  root.put("isHost", room.hostId == myUid)
  root.put("myUid", myUid)
  root.put("difficulty", room.difficulty)
  root.put("gameMode", room.gameMode)
  root.put("roomName", room.roomName)
  root.put("maxPlayers", room.maxPlayers)
  root.put("seed", room.seed)
  root.put("status", room.status)
  root.put("doorsOpen", JSONArray(room.doorsOpen))
  root.put("collectedItems", JSONArray(room.collectedItems))
  root.put("collectedNotes", JSONArray(room.collectedNotes))
  root.put("fuseInserted", room.fuseInserted)
  root.put("breakerSolved", room.breakerSolved)
  root.put("acousticSolved", room.acousticSolved)
  root.put("evacSolved", room.evacSolved)
  root.put("alarmActive", room.alarmActive)
  root.put("stalkerX", room.stalkerX)
  root.put("stalkerZ", room.stalkerZ)
  root.put("stalkerYaw", room.stalkerYaw)
  root.put("stalkerState", room.stalkerState)
  root.put("stalkerFrozenUntil", room.stalkerFrozenUntil)

  val pArr = JSONArray()
  for (p in players) {
    val po = JSONObject()
    po.put("uid", p.userId)
    po.put("name", p.displayName)
    po.put("x", p.x)
    po.put("z", p.z)
    po.put("yaw", p.yaw)
    po.put("eyeY", p.eyeY)
    po.put("flashlightOn", p.flashlightOn)
    po.put("crouching", p.crouching)
    po.put("hiding", p.hiding)
    po.put("lives", p.lives)
    po.put("colorHex", p.colorHex)
    pArr.put(po)
  }
  root.put("players", pArr)
  return root.toString()
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun SonVardiyaHostScreen(onExitRequested: () -> Unit) {
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current
  val rootView = LocalView.current
  var isPageReady by remember { mutableStateOf(false) }
  var showMultiplayerModal by remember { mutableStateOf(false) }
  var mpDefaultDiff by remember { mutableStateOf("medium") }
  var activeMpVm by remember { mutableStateOf<MultiplayerViewModel?>(null) }
  var activeMpPlaying by remember { mutableStateOf(false) }

  val webView = remember {
    WebView(context).apply {
      layoutParams =
        ViewGroup.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.MATCH_PARENT,
        )
      setBackgroundColor(AndroidColor.parseColor("#05080B"))
      isVerticalScrollBarEnabled = false
      isHorizontalScrollBarEnabled = false
      overScrollMode = WebView.OVER_SCROLL_NEVER
      isHapticFeedbackEnabled = true
      keepScreenOn = true

      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        mediaPlaybackRequiresUserGesture = false
        allowFileAccess = false
        allowContentAccess = false
        allowFileAccessFromFileURLs = false
        allowUniversalAccessFromFileURLs = false
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        setSupportZoom(false)
        builtInZoomControls = false
        displayZoomControls = false
        setSupportMultipleWindows(false)
        cacheMode = WebSettings.LOAD_DEFAULT
      }

      addJavascriptInterface(
        NativeMultiplayerBridge(
          onPost = { action -> rootView.post(action) },
          onOpenLobby = { diff ->
            mpDefaultDiff = diff
            showMultiplayerModal = true
          },
          onLeaveLobby = {
            activeMpPlaying = false
          },
          getVm = { activeMpVm },
        ),
        "SonVardiyaNative",
      )

      webChromeClient =
        object : WebChromeClient() {
          override fun onConsoleMessage(consoleMessage: ConsoleMessage): Boolean {
            Log.d(
              "SonVardiyaJS",
              "${consoleMessage.messageLevel()}: ${consoleMessage.message()} " +
                "(${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})",
            )
            return true
          }
        }

      webViewClient =
        object : WebViewClient() {
          override fun shouldInterceptRequest(
            view: WebView,
            request: WebResourceRequest,
          ): WebResourceResponse? {
            val uri = request.url
            if (uri.scheme != "https" || uri.host != ASSET_HOST) {
              return WebResourceResponse(
                "text/plain",
                "UTF-8",
                403,
                "Blocked",
                emptyMap(),
                ByteArrayInputStream(ByteArray(0)),
              )
            }
            val rawPath = (uri.path ?: "/").removePrefix("/")
            val normalized = if (rawPath.isEmpty()) "index.html" else rawPath
            if (normalized.contains("..") || normalized.contains("\\")) {
              return WebResourceResponse(
                "text/plain",
                "UTF-8",
                400,
                "Invalid path",
                emptyMap(),
                ByteArrayInputStream(ByteArray(0)),
              )
            }
            return try {
              val stream = context.assets.open("$ASSET_ROOT/$normalized")
              val mime = guessMimeType(normalized)
              val charset = if (mime.startsWith("text/") || mime == "application/json") "UTF-8" else null
              val headers =
                mapOf(
                  "Cache-Control" to "no-store",
                  "X-Content-Type-Options" to "nosniff",
                )
              WebResourceResponse(mime, charset, 200, "OK", headers, stream)
            } catch (_: IOException) {
              WebResourceResponse(
                "text/plain",
                "UTF-8",
                404,
                "Not Found",
                emptyMap(),
                ByteArrayInputStream(ByteArray(0)),
              )
            }
          }

          override fun shouldOverrideUrlLoading(
            view: WebView,
            request: WebResourceRequest,
          ): Boolean {
            return request.url.host != ASSET_HOST
          }

          override fun onPageFinished(view: WebView, url: String) {
            super.onPageFinished(view, url)
            isPageReady = true
          }
        }

      loadUrl(ENTRY_URL)
    }
  }

  // Aktif çok oyunculu oda/oyuncu güncellemelerini WebView'a aktar
  val mpVm = activeMpVm
  if (mpVm != null && activeMpPlaying) {
    val roomUi by mpVm.roomState.collectAsStateWithLifecycle()
    val players by mpVm.playersState.collectAsStateWithLifecycle()
    val room = (roomUi as? UiState.Success)?.data
    LaunchedEffect(room, players) {
      if (room != null) {
        val json = roomToJson(room, mpVm.currentUserId, players)
        val escaped = JSONObject.quote(json)
        webView.evaluateJavascript(
          "window.__sonVardiyaMpUpdate && window.__sonVardiyaMpUpdate($escaped);",
          null,
        )
      }
    }
  }

  DisposableEffect(lifecycleOwner, webView) {
    val observer = LifecycleEventObserver { _, event ->
      when (event) {
        Lifecycle.Event.ON_PAUSE -> {
          webView.evaluateJavascript("window.__sonVardiyaLifecycle && window.__sonVardiyaLifecycle('pause');", null)
          webView.onPause()
        }
        Lifecycle.Event.ON_RESUME -> {
          webView.onResume()
          webView.evaluateJavascript("window.__sonVardiyaLifecycle && window.__sonVardiyaLifecycle('resume');", null)
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose {
      lifecycleOwner.lifecycle.removeObserver(observer)
      webView.evaluateJavascript("window.__sonVardiyaLifecycle && window.__sonVardiyaLifecycle('dispose');", null)
      webView.stopLoading()
      webView.destroy()
    }
  }

  BackHandler {
    if (showMultiplayerModal) {
      showMultiplayerModal = false
      return@BackHandler
    }
    webView.evaluateJavascript(
      "(function(){ return (window.__sonVardiyaBack ? window.__sonVardiyaBack() : false); })();",
    ) { result ->
      if (result != "true") {
        rootView.post { onExitRequested() }
      }
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(Color(0xFF05080B)),
  ) {
    AndroidView(
      factory = { webView },
      modifier = Modifier.fillMaxSize(),
    )

    if (showMultiplayerModal) {
      MultiplayerModalOverlay(
        defaultDifficulty = mpDefaultDiff,
        onDismiss = { showMultiplayerModal = false },
        onViewModelReady = { vm -> activeMpVm = vm },
        onEnterGame = { room, vm ->
          activeMpVm = vm
          activeMpPlaying = true
          showMultiplayerModal = false
          val json = roomToJson(room, vm.currentUserId, vm.playersState.value)
          val escaped = JSONObject.quote(json)
          webView.evaluateJavascript(
            "window.__sonVardiyaMpStart && window.__sonVardiyaMpStart($escaped);",
            null,
          )
        },
      )
    }

    AnimatedVisibility(
      visible = !isPageReady,
      exit = fadeOut(),
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(Color(0xFF05080B)),
        contentAlignment = Alignment.Center,
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(16.dp),
          modifier = Modifier.padding(24.dp),
        ) {
          CircularProgressIndicator(
            color = Color(0xFFF5A623),
            trackColor = Color(0xFF1A242B),
            strokeWidth = 3.dp,
          )
          Text(
            text = "BİRİM-09 BAŞLATILIYOR",
            color = Color(0xFFD6E2E8),
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = FontFamily.Monospace,
            letterSpacing = 2.sp,
          )
        }
      }
    }
  }
}

private fun guessMimeType(path: String): String {
  val lower = path.lowercase()
  return when {
    lower.endsWith(".html") || lower.endsWith(".htm") -> "text/html"
    lower.endsWith(".js") || lower.endsWith(".mjs") -> "text/javascript"
    lower.endsWith(".css") -> "text/css"
    lower.endsWith(".json") -> "application/json"
    lower.endsWith(".svg") -> "image/svg+xml"
    lower.endsWith(".png") -> "image/png"
    lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
    lower.endsWith(".webp") -> "image/webp"
    lower.endsWith(".glb") -> "model/gltf-binary"
    lower.endsWith(".gltf") -> "model/gltf+json"
    lower.endsWith(".wasm") -> "application/wasm"
    else -> "application/octet-stream"
  }
}
