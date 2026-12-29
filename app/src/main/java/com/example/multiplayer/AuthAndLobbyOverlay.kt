package com.example.multiplayer

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Dns
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.R
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.Companion.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.auth
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

private val BgDark = Color(0xEC050A0D)
private val PanelBg = Color(0xFF0C1519)
private val CardBg = Color(0xFF091115)
private val BorderTeal = Color(0xFF285557)
private val AccentTeal = Color(0xFF45E3D6)
private val AccentAmber = Color(0xFFF5A623)
private val AccentRed = Color(0xFFFF5A4E)
private val AccentGreen = Color(0xFF5EE68A)
private val TextLight = Color(0xFFEAF3F2)
private val TextMuted = Color(0xFF9EB5B4)

private enum class MpTab(val label: String, val icon: ImageVector) {
  SERVERS("SUNUCULAR", Icons.Default.Dns),
  CREATE("ODA KUR", Icons.Default.Add),
  FRIENDS("ARKADAŞLAR", Icons.Default.Groups),
}

private tailrec fun Context?.findActivity(): Activity? = when (this) {
  is Activity -> this
  is ContextWrapper -> baseContext.findActivity()
  else -> null
}

fun attemptAutoSignIn(
  context: Context,
  credentialManager: CredentialManager,
  onAuthSuccess: () -> Unit,
  onUnauthenticated: () -> Unit,
  scope: CoroutineScope,
) {
  if (Firebase.auth.currentUser != null) {
    onAuthSuccess()
    return
  }
  val activity = context.findActivity() ?: run { onUnauthenticated(); return }
  val clientId = try {
    context.getString(R.string.default_web_client_id)
  } catch (_: Exception) {
    onUnauthenticated()
    return
  }
  val googleIdOption = GetGoogleIdOption.Builder()
    .setFilterByAuthorizedAccounts(true)
    .setServerClientId(clientId)
    .setAutoSelectEnabled(true)
    .build()
  val request = GetCredentialRequest.Builder().addCredentialOption(googleIdOption).build()
  scope.launch {
    try {
      val cred = credentialManager.getCredential(activity, request).credential
      if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
        Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
        onAuthSuccess()
      } else {
        onUnauthenticated()
      }
    } catch (e: CancellationException) {
      throw e
    } catch (_: Exception) {
      onUnauthenticated()
    }
  }
}

fun onGoogleSignInClicked(
  context: Context,
  credentialManager: CredentialManager,
  onAuthSuccess: () -> Unit,
  onAuthError: (String) -> Unit,
  scope: CoroutineScope,
  onAuthCancelled: () -> Unit = {},
) {
  val activity = context.findActivity() ?: run {
    onAuthError("Activity bağlamı bulunamadı.")
    return
  }
  val clientId = try {
    context.getString(R.string.default_web_client_id)
  } catch (_: Exception) {
    onAuthError("Google Sign-In ayarı bulunamadı (default_web_client_id).")
    return
  }
  val signInOption = GetSignInWithGoogleOption.Builder(serverClientId = clientId).build()
  val request = GetCredentialRequest.Builder().addCredentialOption(signInOption).build()
  scope.launch {
    try {
      val cred = credentialManager.getCredential(activity, request).credential
      if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
        Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
        onAuthSuccess()
      } else {
        onAuthError("Beklenmeyen kimlik bilgisi türü.")
      }
    } catch (e: GetCredentialCancellationException) {
      Log.w("Auth", "Google Sign-In flow cancelled or dismissed: ${e.message}", e)
      onAuthCancelled()
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Log.e("Auth", "Google Sign-In failed", e)
      onAuthError(e.localizedMessage ?: "Giriş başarısız oldu.")
    }
  }
}

fun signOut(
  credentialManager: CredentialManager,
  scope: CoroutineScope,
  onSignOutComplete: () -> Unit = {},
) {
  scope.launch {
    withContext(NonCancellable) {
      try {
        credentialManager.clearCredentialState(ClearCredentialStateRequest())
      } catch (e: Exception) {
        Log.w("Auth", "Failed to clear credential state: ${e.message}")
      } finally {
        Firebase.auth.signOut()
        onSignOutComplete()
      }
    }
  }
}

@Composable
private fun darkFieldColors() = OutlinedTextFieldDefaults.colors(
  focusedBorderColor = AccentTeal,
  unfocusedBorderColor = BorderTeal,
  focusedTextColor = TextLight,
  unfocusedTextColor = TextLight,
  focusedLabelColor = AccentTeal,
  unfocusedLabelColor = TextMuted,
  cursorColor = AccentTeal,
)

private fun diffLabel(diff: String): String = when (diff) {
  "easy" -> "KOLAY"
  "hard" -> "ZOR"
  else -> "ORTA"
}

private fun modeLabel(mode: String): String = when (mode) {
  "hardcore" -> "ZORLU (1 CAN)"
  else -> "KLASİK CO-OP"
}

@Composable
fun MultiplayerModalOverlay(
  defaultDifficulty: String,
  onDismiss: () -> Unit,
  onEnterGame: (RoomState, MultiplayerViewModel) -> Unit,
  onViewModelReady: (MultiplayerViewModel?) -> Unit,
) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  val credentialManager = remember(context) { CredentialManager.create(context) }
  var currentUser by remember { mutableStateOf(Firebase.auth.currentUser) }
  var authError by remember { mutableStateOf<String?>(null) }
  var isSigningIn by remember { mutableStateOf(false) }

  DisposableEffect(Unit) {
    val listener = FirebaseAuth.AuthStateListener { auth -> currentUser = auth.currentUser }
    Firebase.auth.addAuthStateListener(listener)
    onDispose { Firebase.auth.removeAuthStateListener(listener) }
  }

  LaunchedEffect(Unit) {
    if (currentUser == null) {
      attemptAutoSignIn(
        context = context,
        credentialManager = credentialManager,
        onAuthSuccess = { currentUser = Firebase.auth.currentUser },
        onUnauthenticated = {},
        scope = scope,
      )
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(BgDark)
      .padding(horizontal = 14.dp, vertical = 8.dp),
    contentAlignment = Alignment.Center,
  ) {
    Column(
      modifier = Modifier
        .widthIn(max = 820.dp)
        .fillMaxWidth()
        .fillMaxHeight(0.94f)
        .clip(RoundedCornerShape(16.dp))
        .background(PanelBg)
        .border(1.dp, BorderTeal, RoundedCornerShape(16.dp))
        .padding(12.dp),
    ) {
      // Header bar
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Icon(Icons.Default.Groups, contentDescription = "Çok oyunculu", tint = AccentTeal, modifier = Modifier.size(22.dp))
          Column {
            Text("ONLINE SUNUCU MERKEZİ", color = TextLight, fontSize = 14.sp, fontWeight = FontWeight.Black)
            Text("Canlı Sunucu Listesi · Özel Odalar · Arkadaşlar", color = TextMuted, fontSize = 10.sp)
          }
        }
        IconButton(
          onClick = onDismiss,
          modifier = Modifier.testTag("mp_close_button"),
        ) {
          Icon(Icons.Default.Close, contentDescription = "Kapat", tint = TextLight)
        }
      }

      Spacer(Modifier.height(6.dp))

      if (currentUser == null) {
        LaunchedEffect(Unit) { onViewModelReady(null) }
        Column(
          modifier = Modifier.fillMaxSize(),
          verticalArrangement = Arrangement.Center,
          horizontalAlignment = Alignment.CenterHorizontally,
        ) {
          Text(
            text = "Canlı odaları görmek, şifreli oda kurmak ve arkadaşlarını eklemek için Google hesabınla giriş yap.",
            color = TextMuted,
            fontSize = 13.sp,
            modifier = Modifier.padding(horizontal = 24.dp),
          )
          if (authError != null) {
            Spacer(Modifier.height(8.dp))
            Text(authError!!, color = AccentRed, fontSize = 12.sp)
          }
          Spacer(Modifier.height(14.dp))
          Button(
            onClick = {
              isSigningIn = true
              authError = null
              onGoogleSignInClicked(
                context = context,
                credentialManager = credentialManager,
                onAuthSuccess = {
                  isSigningIn = false
                  currentUser = Firebase.auth.currentUser
                },
                onAuthError = { msg ->
                  isSigningIn = false
                  authError = msg
                },
                scope = scope,
                onAuthCancelled = { isSigningIn = false },
              )
            },
            enabled = !isSigningIn,
            colors = ButtonDefaults.buttonColors(containerColor = AccentTeal, contentColor = Color(0xFF041214)),
            modifier = Modifier
              .widthIn(min = 240.dp)
              .height(48.dp)
              .testTag("google_sign_in_button"),
          ) {
            if (isSigningIn) {
              CircularProgressIndicator(Modifier.size(20.dp), color = Color(0xFF041214), strokeWidth = 2.dp)
            } else {
              Text("Google ile Giriş Yap", fontWeight = FontWeight.Black, fontSize = 13.sp)
            }
          }
        }
      } else {
        val user = currentUser!!
        val uid = user.uid
        val fallbackName = (user.displayName ?: user.email?.substringBefore("@") ?: "Teknisyen").take(16)

        key(uid) {
          val vm: MultiplayerViewModel = viewModel(
            key = uid,
            factory = viewModelFactory {
              initializer {
                MultiplayerViewModel(
                  repo = MultiplayerRepository(context.applicationContext),
                  currentUserId = uid,
                  fallbackDisplayName = fallbackName,
                )
              }
            },
          )
          LaunchedEffect(vm) { onViewModelReady(vm) }

          val myProfile by vm.myProfile.collectAsStateWithLifecycle()
          val profileLoaded by vm.profileLoaded.collectAsStateWithLifecycle()
          val roomState by vm.roomState.collectAsStateWithLifecycle()
          val players by vm.playersState.collectAsStateWithLifecycle()
          val publicRooms by vm.publicRooms.collectAsStateWithLifecycle()
          val friends by vm.friends.collectAsStateWithLifecycle()
          val searchResults by vm.searchResults.collectAsStateWithLifecycle()
          val actionError by vm.actionError.collectAsStateWithLifecycle()
          val statusInfo by vm.statusInfo.collectAsStateWithLifecycle()
          val isBusy by vm.isBusy.collectAsStateWithLifecycle()

          val activeRoom = (roomState as? UiState.Success)?.data
          var activeTab by remember { mutableStateOf(MpTab.SERVERS) }
          var passwordPromptTarget by remember { mutableStateOf<Pair<String, String>?>(null) }
          var passwordPromptInput by remember { mutableStateOf("") }

          LaunchedEffect(activeRoom?.status) {
            if (activeRoom != null && activeRoom.status == "PLAYING") {
              onEnterGame(activeRoom, vm)
            }
          }

          // Top profile strip
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .background(CardBg)
              .padding(horizontal = 10.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              Box(Modifier.size(8.dp).clip(CircleShape).background(AccentGreen))
              Text(
                text = if (myProfile != null) "@${myProfile!!.username}" else fallbackName,
                color = AccentTeal,
                fontSize = 12.sp,
                fontWeight = FontWeight.Black,
              )
              if (myProfile != null) {
                Text("· Çevrimiçi", color = TextMuted, fontSize = 10.sp)
              }
            }
            IconButton(
              onClick = {
                vm.markOffline()
                vm.leaveRoom()
                onViewModelReady(null)
                signOut(credentialManager, scope) { currentUser = null }
              },
              modifier = Modifier.testTag("mp_sign_out_button"),
            ) {
              Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = "Çıkış Yap", tint = TextMuted, modifier = Modifier.size(18.dp))
            }
          }

          if (actionError != null) {
            Text(actionError!!, color = AccentRed, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
          } else if (statusInfo != null) {
            Text(statusInfo!!, color = AccentGreen, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
          }

          Spacer(Modifier.height(6.dp))

          if (!profileLoaded) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
              CircularProgressIndicator(color = AccentTeal, strokeWidth = 2.5.dp)
            }
          } else if (myProfile == null) {
            // Benzersiz kullanıcı adı oluşturma ekranı
            UsernameOnboardingSection(
              defaultSuggestion = fallbackName.filter { it.isLetterOrDigit() || it == '_' }.take(16),
              isBusy = isBusy,
              onSubmit = { vm.claimUsername(it) },
            )
          } else if (activeRoom != null) {
            // Bekleme odası
            WaitingLobbySection(
              room = activeRoom,
              players = players,
              myUid = uid,
              isBusy = isBusy,
              onLeave = { vm.leaveRoom() },
              onStart = { vm.startGame() },
              onEnter = { onEnterGame(activeRoom, vm) },
            )
          } else {
            // Sekmeler: SUNUCULAR / ODA KUR / ARKADAŞLAR
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              MpTab.entries.forEach { tab ->
                val selected = activeTab == tab
                OutlinedButton(
                  onClick = {
                    vm.clearError()
                    activeTab = tab
                    if (tab == MpTab.FRIENDS) vm.refreshFriendPresence()
                  },
                  colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = if (selected) Color(0xFF143437) else CardBg,
                    contentColor = if (selected) AccentTeal else TextMuted,
                  ),
                  modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
                    .testTag("mp_tab_${tab.name.lowercase()}"),
                ) {
                  Icon(tab.icon, contentDescription = null, modifier = Modifier.size(16.dp))
                  Spacer(Modifier.width(6.dp))
                  Text(tab.label, fontSize = 11.sp, fontWeight = FontWeight.Black, maxLines = 1)
                }
              }
            }

            Spacer(Modifier.height(8.dp))

            when (activeTab) {
              MpTab.SERVERS -> ServerBrowserSection(
                rooms = publicRooms,
                isBusy = isBusy,
                onOpenCreateRoom = {
                  vm.clearError()
                  activeTab = MpTab.CREATE
                },
                onJoinRoom = { room ->
                  if (room.hasPassword) {
                    passwordPromptInput = ""
                    passwordPromptTarget = room.code to room.roomName
                  } else {
                    vm.joinRoom(room.code)
                  }
                },
                onJoinByCode = { code ->
                  val matched = publicRooms.firstOrNull { it.code.equals(code, ignoreCase = true) }
                  if (matched?.hasPassword == true) {
                    passwordPromptInput = ""
                    passwordPromptTarget = matched.code to matched.roomName
                  } else {
                    vm.joinRoom(code)
                  }
                },
              )

              MpTab.CREATE -> CreateRoomSection(
                defaultDifficulty = defaultDifficulty,
                defaultRoomName = "${myProfile!!.username} Odası",
                isBusy = isBusy,
                onCreate = { name, diff, mode, maxP, pw ->
                  vm.createRoom(name, diff, mode, maxP, pw)
                },
              )

              MpTab.FRIENDS -> FriendsSection(
                friends = friends,
                searchResults = searchResults,
                isBusy = isBusy,
                onSearch = { vm.searchUsers(it) },
                onAdd = { vm.addFriend(it) },
                onRemove = { vm.removeFriend(it) },
                onRefresh = { vm.refreshFriendPresence() },
                onJoinFriend = { friend ->
                  if (friend.currentRoomLocked) {
                    passwordPromptInput = ""
                    passwordPromptTarget = friend.currentRoomCode to "@${friend.username} Odası"
                  } else {
                    vm.joinRoom(friend.currentRoomCode)
                  }
                },
              )
            }
          }

          if (passwordPromptTarget != null) {
            val (targetCode, targetName) = passwordPromptTarget!!
            AlertDialog(
              onDismissRequest = { passwordPromptTarget = null },
              containerColor = PanelBg,
              title = {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                  Icon(Icons.Default.Lock, contentDescription = null, tint = AccentAmber)
                  Text("Şifreli Oda", color = TextLight, fontWeight = FontWeight.Black, fontSize = 15.sp)
                }
              },
              text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                  Text("$targetName ($targetCode) odasına katılmak için şifreyi gir:", color = TextMuted, fontSize = 12.sp)
                  OutlinedTextField(
                    value = passwordPromptInput,
                    onValueChange = { passwordPromptInput = it.take(24) },
                    label = { Text("Oda Şifresi") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    colors = darkFieldColors(),
                    modifier = Modifier.fillMaxWidth().testTag("mp_password_prompt_input"),
                  )
                }
              },
              confirmButton = {
                Button(
                  onClick = {
                    val pw = passwordPromptInput
                    passwordPromptTarget = null
                    vm.joinRoom(targetCode, pw)
                  },
                  colors = ButtonDefaults.buttonColors(containerColor = AccentTeal, contentColor = Color(0xFF041214)),
                  modifier = Modifier.testTag("mp_password_prompt_confirm"),
                ) {
                  Text("KATIL", fontWeight = FontWeight.Black)
                }
              },
              dismissButton = {
                TextButton(onClick = { passwordPromptTarget = null }) {
                  Text("Vazgeç", color = TextMuted)
                }
              },
            )
          }
        }
      }
    }
  }
}

@Composable
private fun UsernameOnboardingSection(
  defaultSuggestion: String,
  isBusy: Boolean,
  onSubmit: (String) -> Unit,
) {
  var username by remember { mutableStateOf(defaultSuggestion) }
  Column(
    modifier = Modifier
      .fillMaxSize()
      .clip(RoundedCornerShape(12.dp))
      .background(CardBg)
      .border(1.dp, BorderTeal.copy(alpha = 0.6f), RoundedCornerShape(12.dp))
      .padding(18.dp),
    verticalArrangement = Arrangement.Center,
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    Text("BENZERSİZ KULLANICI ADI", color = AccentAmber, fontSize = 14.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp)
    Spacer(Modifier.height(6.dp))
    Text(
      "Arkadaşlarının seni bulabilmesi için benzersiz bir kullanıcı adı belirle (3-16 karakter: harf, rakam, _).",
      color = TextMuted,
      fontSize = 11.sp,
    )
    Spacer(Modifier.height(12.dp))
    OutlinedTextField(
      value = username,
      onValueChange = { username = it.filter { ch -> ch.isLetterOrDigit() || ch == '_' }.take(16) },
      label = { Text("Kullanıcı Adı") },
      singleLine = true,
      colors = darkFieldColors(),
      modifier = Modifier
        .widthIn(max = 340.dp)
        .fillMaxWidth()
        .testTag("mp_username_input"),
    )
    Spacer(Modifier.height(12.dp))
    Button(
      onClick = { onSubmit(username) },
      enabled = !isBusy && username.length >= 3,
      colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color(0xFF1A0F00)),
      modifier = Modifier
        .widthIn(max = 340.dp)
        .fillMaxWidth()
        .height(48.dp)
        .testTag("mp_username_submit"),
    ) {
      if (isBusy) {
        CircularProgressIndicator(Modifier.size(18.dp), color = Color(0xFF1A0F00), strokeWidth = 2.dp)
      } else {
        Text("KAYDET VE DEVAM ET", fontWeight = FontWeight.Black, fontSize = 12.sp)
      }
    }
  }
}

@Composable
private fun ServerBrowserSection(
  rooms: List<RoomState>,
  isBusy: Boolean,
  onOpenCreateRoom: () -> Unit,
  onJoinRoom: (RoomState) -> Unit,
  onJoinByCode: (String) -> Unit,
) {
  var quickCode by remember { mutableStateOf("") }
  Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
    // Quick join + prominent Create Room button bar
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      OutlinedTextField(
        value = quickCode,
        onValueChange = { quickCode = it.uppercase().filter { ch -> ch.isLetterOrDigit() }.take(6) },
        label = { Text("Koda Göre Katıl (6 hane)", fontSize = 11.sp) },
        singleLine = true,
        colors = darkFieldColors(),
        modifier = Modifier
          .weight(1f)
          .testTag("mp_join_code_input"),
      )
      Button(
        onClick = { onJoinByCode(quickCode) },
        enabled = !isBusy && quickCode.length == 6,
        colors = ButtonDefaults.buttonColors(containerColor = AccentTeal, contentColor = Color(0xFF041214)),
        modifier = Modifier
          .height(50.dp)
          .testTag("mp_join_room_button"),
      ) {
        Text("KATIL", fontWeight = FontWeight.Black, fontSize = 11.sp)
      }
      Button(
        onClick = onOpenCreateRoom,
        enabled = !isBusy,
        colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color(0xFF1A0F00)),
        modifier = Modifier
          .height(50.dp)
          .testTag("mp_quick_create_room_button"),
      ) {
        Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
        Spacer(Modifier.width(4.dp))
        Text("ODA KUR", fontWeight = FontWeight.Black, fontSize = 11.sp)
      }
    }

    // Live rooms list
    if (rooms.isEmpty()) {
      Box(
        modifier = Modifier
          .weight(1f)
          .fillMaxWidth()
          .clip(RoundedCornerShape(12.dp))
          .background(CardBg)
          .border(1.dp, BorderTeal.copy(alpha = 0.4f), RoundedCornerShape(12.dp)),
        contentAlignment = Alignment.Center,
      ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("Şu an açık oda yok.", color = TextMuted, fontSize = 12.sp)
          Button(
            onClick = onOpenCreateRoom,
            enabled = !isBusy,
            colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color(0xFF1A0F00)),
            modifier = Modifier.height(48.dp).testTag("mp_empty_create_room_button"),
          ) {
            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(6.dp))
            Text("İLK ODAYI OLUŞTUR", fontWeight = FontWeight.Black, fontSize = 11.sp)
          }
        }
      }
    } else {
      LazyColumn(
        modifier = Modifier.weight(1f).fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        items(rooms, key = { it.code }) { room ->
          val full = room.memberUids.size >= room.maxPlayers.toInt()
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .background(CardBg)
              .border(1.dp, BorderTeal.copy(alpha = 0.6f), RoundedCornerShape(10.dp))
              .clickable(enabled = !isBusy && !full) { onJoinRoom(room) }
              .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(
                  imageVector = if (room.hasPassword) Icons.Default.Lock else Icons.Default.LockOpen,
                  contentDescription = if (room.hasPassword) "Şifreli oda" else "Açık oda",
                  tint = if (room.hasPassword) AccentAmber else AccentGreen,
                  modifier = Modifier.size(15.dp),
                )
                Text(
                  text = room.roomName,
                  color = TextLight,
                  fontSize = 13.sp,
                  fontWeight = FontWeight.Bold,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis,
                )
              }
              Text(
                text = "Kurucu: @${room.hostName} · ${modeLabel(room.gameMode)} · ${diffLabel(room.difficulty)} · Bölüm ${room.chapter}",
                color = TextMuted,
                fontSize = 10.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
              )
            }
            Spacer(Modifier.width(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              Text(
                text = "${room.memberUids.size}/${room.maxPlayers}",
                color = if (full) AccentRed else AccentTeal,
                fontSize = 12.sp,
                fontWeight = FontWeight.Black,
                fontFamily = FontFamily.Monospace,
              )
              Button(
                onClick = { onJoinRoom(room) },
                enabled = !isBusy && !full,
                colors = ButtonDefaults.buttonColors(
                  containerColor = if (room.hasPassword) AccentAmber else AccentTeal,
                  contentColor = Color(0xFF061012),
                ),
                modifier = Modifier.height(48.dp).testTag("mp_join_server_${room.code}"),
              ) {
                Text(if (full) "DOLU" else "GİR", fontSize = 11.sp, fontWeight = FontWeight.Black)
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun CreateRoomSection(
  defaultDifficulty: String,
  defaultRoomName: String,
  isBusy: Boolean,
  onCreate: (String, String, String, Int, String) -> Unit,
) {
  var roomName by remember { mutableStateOf(defaultRoomName.take(32)) }
  var selectedDiff by remember { mutableStateOf(defaultDifficulty) }
  var selectedMode by remember { mutableStateOf("classic") }
  var maxPlayers by remember { mutableIntStateOf(4) }
  var usePassword by remember { mutableStateOf(false) }
  var password by remember { mutableStateOf("") }

  Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Row(
      modifier = Modifier.weight(1f).fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      // Sol sütun: oda adı, mod, bölüm (yatay kısa ekranlarda kaydırılabilir)
      Column(
        modifier = Modifier
          .weight(1f)
          .fillMaxHeight()
          .clip(RoundedCornerShape(12.dp))
          .background(CardBg)
          .border(1.dp, BorderTeal.copy(alpha = 0.6f), RoundedCornerShape(12.dp))
          .verticalScroll(rememberScrollState())
          .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        OutlinedTextField(
          value = roomName,
          onValueChange = { roomName = it.take(32) },
          label = { Text("Oda Adı", fontSize = 11.sp) },
          singleLine = true,
          colors = darkFieldColors(),
          modifier = Modifier.fillMaxWidth().testTag("mp_room_name_input"),
        )

        Text("OYUN MODU", color = TextMuted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          listOf("classic" to "KLASİK", "hardcore" to "ZORLU (1 CAN)").forEach { (k, lbl) ->
            val active = selectedMode == k
            OutlinedButton(
              onClick = { selectedMode = k },
              colors = ButtonDefaults.outlinedButtonColors(
                containerColor = if (active) Color(0xFF143437) else Color.Transparent,
                contentColor = if (active) AccentTeal else TextMuted,
              ),
              modifier = Modifier.weight(1f).height(48.dp).testTag("mp_mode_$k"),
            ) {
              Text(lbl, fontSize = 10.sp, fontWeight = FontWeight.Black, maxLines = 1)
            }
          }
        }

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text("BÖLÜM", color = TextMuted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
          Text("Bölüm 1 · Kara Koridor", color = AccentAmber, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        }
      }

      // Sağ sütun: kişi sayısı, zorluk, şifre (kaydırılabilir)
      Column(
        modifier = Modifier
          .weight(1f)
          .fillMaxHeight()
          .clip(RoundedCornerShape(12.dp))
          .background(CardBg)
          .border(1.dp, BorderTeal.copy(alpha = 0.6f), RoundedCornerShape(12.dp))
          .verticalScroll(rememberScrollState())
          .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(6.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text("KİŞİ:", color = TextMuted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
          listOf(2, 3, 4).forEach { count ->
            val active = maxPlayers == count
            OutlinedButton(
              onClick = { maxPlayers = count },
              colors = ButtonDefaults.outlinedButtonColors(
                containerColor = if (active) Color(0xFF2B220A) else Color.Transparent,
                contentColor = if (active) AccentAmber else TextMuted,
              ),
              modifier = Modifier.weight(1f).height(48.dp).testTag("mp_max_$count"),
            ) {
              Text("$count", fontSize = 12.sp, fontWeight = FontWeight.Black)
            }
          }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          listOf("easy" to "KOLAY", "medium" to "ORTA", "hard" to "ZOR").forEach { (k, lbl) ->
            val active = selectedDiff == k
            OutlinedButton(
              onClick = { selectedDiff = k },
              colors = ButtonDefaults.outlinedButtonColors(
                containerColor = if (active) Color(0xFF143437) else Color.Transparent,
                contentColor = if (active) AccentTeal else TextMuted,
              ),
              modifier = Modifier.weight(1f).height(48.dp).testTag("mp_diff_$k"),
            ) {
              Text(lbl, fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            }
          }
        }

        Row(
          modifier = Modifier.fillMaxWidth(),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.SpaceBetween,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(Icons.Default.Lock, contentDescription = null, tint = if (usePassword) AccentAmber else TextMuted, modifier = Modifier.size(16.dp))
            Text("Oda Şifresi / Kilit", color = TextLight, fontSize = 11.sp)
          }
          Switch(
            checked = usePassword,
            onCheckedChange = { usePassword = it },
            colors = SwitchDefaults.colors(checkedThumbColor = AccentAmber, checkedTrackColor = Color(0xFF3A2A0A)),
            modifier = Modifier.testTag("mp_lock_switch"),
          )
        }

        if (usePassword) {
          OutlinedTextField(
            value = password,
            onValueChange = { password = it.take(24) },
            label = { Text("Şifre Belirle", fontSize = 11.sp) },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            colors = darkFieldColors(),
            modifier = Modifier.fillMaxWidth().testTag("mp_create_password_input"),
          )
        }
      }
    }

    // Alt sabit oluşturma butonu — hiçbir ekran boyutunda kesilmez!
    Button(
      onClick = { onCreate(roomName, selectedDiff, selectedMode, maxPlayers, if (usePassword) password else "") },
      enabled = !isBusy && (!usePassword || password.trim().length >= 3),
      colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color(0xFF1A0F00)),
      modifier = Modifier
        .fillMaxWidth()
        .height(48.dp)
        .testTag("mp_create_room_button"),
    ) {
      Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
      Spacer(Modifier.width(6.dp))
      Text("ODAYI OLUŞTUR", fontWeight = FontWeight.Black, fontSize = 12.sp)
    }
  }
}

@Composable
private fun FriendsSection(
  friends: List<FriendDisplay>,
  searchResults: List<UserProfile>,
  isBusy: Boolean,
  onSearch: (String) -> Unit,
  onAdd: (UserProfile) -> Unit,
  onRemove: (String) -> Unit,
  onRefresh: () -> Unit,
  onJoinFriend: (FriendDisplay) -> Unit,
) {
  var query by remember { mutableStateOf("") }
  Row(modifier = Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
    // Sol: Arkadaş arama & ekleme
    Column(
      modifier = Modifier
        .weight(0.9f)
        .clip(RoundedCornerShape(12.dp))
        .background(CardBg)
        .border(1.dp, BorderTeal.copy(alpha = 0.6f), RoundedCornerShape(12.dp))
        .padding(10.dp),
      verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      Text("OYUNCU ARA", color = AccentAmber, fontSize = 11.sp, fontWeight = FontWeight.Black)
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        OutlinedTextField(
          value = query,
          onValueChange = { query = it.filter { ch -> ch.isLetterOrDigit() || ch == '_' }.take(16) },
          label = { Text("Kullanıcı adı", fontSize = 11.sp) },
          singleLine = true,
          colors = darkFieldColors(),
          modifier = Modifier.weight(1f).testTag("mp_friend_search_input"),
        )
        IconButton(
          onClick = { onSearch(query) },
          modifier = Modifier.testTag("mp_friend_search_button"),
        ) {
          Icon(Icons.Default.Search, contentDescription = "Ara", tint = AccentTeal)
        }
      }
      LazyColumn(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        items(searchResults, key = { it.userId.ifBlank { it.id } }) { prof ->
          val already = friends.any { it.uid == (prof.userId.ifBlank { prof.id }) }
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(8.dp))
              .background(PanelBg)
              .padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Text("@${prof.username}", color = TextLight, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            IconButton(
              onClick = { onAdd(prof) },
              enabled = !already,
              modifier = Modifier.testTag("mp_add_friend_${prof.usernameLower}"),
            ) {
              Icon(Icons.Default.PersonAdd, contentDescription = "Arkadaş Ekle", tint = if (already) TextMuted else AccentGreen)
            }
          }
        }
      }
    }

    // Sağ: Arkadaş listesi & çevrimiçi durum
    Column(
      modifier = Modifier
        .weight(1.1f)
        .clip(RoundedCornerShape(12.dp))
        .background(CardBg)
        .border(1.dp, BorderTeal.copy(alpha = 0.6f), RoundedCornerShape(12.dp))
        .padding(10.dp),
      verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text("ARKADAŞLARIM (${friends.size})", color = AccentTeal, fontSize = 11.sp, fontWeight = FontWeight.Black)
        IconButton(onClick = onRefresh, modifier = Modifier.testTag("mp_refresh_friends")) {
          Icon(Icons.Default.Refresh, contentDescription = "Yenile", tint = TextMuted, modifier = Modifier.size(18.dp))
        }
      }
      if (friends.isEmpty()) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
          Text("Henüz arkadaş eklemedin.", color = TextMuted, fontSize = 11.sp)
        }
      } else {
        LazyColumn(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
          items(friends, key = { it.uid }) { f ->
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(PanelBg)
                .padding(horizontal = 8.dp, vertical = 4.dp),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.SpaceBetween,
            ) {
              Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.weight(1f)) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(if (f.online) AccentGreen else Color(0xFF4F6062)))
                Column {
                  Text("@${f.username}", color = TextLight, fontSize = 12.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                  Text(f.statusText, color = TextMuted, fontSize = 10.sp, maxLines = 1)
                }
              }
              Row(verticalAlignment = Alignment.CenterVertically) {
                if (f.currentRoomCode.isNotBlank()) {
                  Button(
                    onClick = { onJoinFriend(f) },
                    enabled = !isBusy,
                    colors = ButtonDefaults.buttonColors(
                      containerColor = if (f.currentRoomLocked) AccentAmber else AccentTeal,
                      contentColor = Color(0xFF041214),
                    ),
                    modifier = Modifier.height(48.dp).testTag("mp_join_friend_${f.uid}"),
                  ) {
                    Text(if (f.currentRoomLocked) "KİLİTLİ" else "KATIL", fontSize = 10.sp, fontWeight = FontWeight.Black)
                  }
                }
                IconButton(
                  onClick = { onRemove(f.uid) },
                  modifier = Modifier.testTag("mp_remove_friend_${f.uid}"),
                ) {
                  Icon(Icons.Default.Delete, contentDescription = "Sil", tint = TextMuted, modifier = Modifier.size(18.dp))
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun WaitingLobbySection(
  room: RoomState,
  players: List<RoomPlayerState>,
  myUid: String,
  isBusy: Boolean,
  onLeave: () -> Unit,
  onStart: () -> Unit,
  onEnter: () -> Unit,
) {
  Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
    Row(
      modifier = Modifier.fillMaxWidth().weight(1f),
      horizontalArrangement = Arrangement.spacedBy(12.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Box(
        modifier = Modifier
          .weight(0.46f)
          .clip(RoundedCornerShape(12.dp))
          .background(Color(0xFF0A1B1F))
          .border(1.dp, AccentTeal.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
          .padding(12.dp),
        contentAlignment = Alignment.Center,
      ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            if (room.hasPassword) Icon(Icons.Default.Lock, contentDescription = "Şifreli", tint = AccentAmber, modifier = Modifier.size(14.dp))
            Text(room.roomName, color = TextLight, fontSize = 13.sp, fontWeight = FontWeight.Black, maxLines = 1, overflow = TextOverflow.Ellipsis)
          }
          Text("ODA KODU", color = TextMuted, fontSize = 10.sp, letterSpacing = 1.sp)
          Text(
            text = room.code,
            color = AccentTeal,
            fontSize = 26.sp,
            fontWeight = FontWeight.Black,
            fontFamily = FontFamily.Monospace,
            letterSpacing = 5.sp,
          )
          Text(
            text = "${room.memberUids.size}/${room.maxPlayers} · ${modeLabel(room.gameMode)} · ${diffLabel(room.difficulty)}",
            color = AccentAmber,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
          )
        }
      }

      Column(
        modifier = Modifier.weight(0.54f),
        verticalArrangement = Arrangement.spacedBy(5.dp),
      ) {
        players.take(4).forEach { p ->
          val dotCol = try {
            Color(android.graphics.Color.parseColor(p.colorHex))
          } catch (_: Exception) {
            AccentTeal
          }
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(8.dp))
              .background(CardBg)
              .padding(horizontal = 10.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
              Box(Modifier.size(9.dp).clip(CircleShape).background(dotCol))
              Text(p.displayName, color = TextLight, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
            }
            Text(
              text = if (p.userId == room.hostId) "HOST" else "HAZIR",
              color = if (p.userId == room.hostId) AccentAmber else AccentTeal,
              fontSize = 10.sp,
              fontWeight = FontWeight.Black,
            )
          }
        }
      }
    }

    Spacer(Modifier.height(8.dp))

    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
      OutlinedButton(
        onClick = onLeave,
        modifier = Modifier.weight(0.35f).height(48.dp).testTag("mp_leave_room_button"),
      ) {
        Text("AYRIL", color = TextLight, fontSize = 12.sp)
      }
      if (room.hostId == myUid) {
        Button(
          onClick = onStart,
          enabled = !isBusy,
          colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color(0xFF1A0F00)),
          modifier = Modifier.weight(0.65f).height(48.dp).testTag("mp_start_game_button"),
        ) {
          Icon(Icons.Default.PlayArrow, contentDescription = null)
          Spacer(Modifier.width(6.dp))
          Text("OYUNU BAŞLAT", fontWeight = FontWeight.Black, fontSize = 12.sp)
        }
      } else {
        Button(
          onClick = onEnter,
          enabled = room.status == "PLAYING",
          modifier = Modifier.weight(0.65f).height(48.dp),
        ) {
          Text("HOST BEKLENİYOR...", fontSize = 11.sp)
        }
      }
    }
  }
}
