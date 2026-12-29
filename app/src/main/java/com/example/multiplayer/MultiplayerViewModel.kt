package com.example.multiplayer

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlin.math.abs

class MultiplayerViewModel(
  private val repo: MultiplayerRepository,
  val currentUserId: String,
  private val fallbackDisplayName: String,
) : ViewModel() {

  private val _myProfile = MutableStateFlow<UserProfile?>(null)
  val myProfile: StateFlow<UserProfile?> = _myProfile.asStateFlow()

  private val _profileLoaded = MutableStateFlow(false)
  val profileLoaded: StateFlow<Boolean> = _profileLoaded.asStateFlow()

  private val _publicRooms = MutableStateFlow<List<RoomState>>(emptyList())
  val publicRooms: StateFlow<List<RoomState>> = _publicRooms.asStateFlow()

  private val _friends = MutableStateFlow<List<FriendDisplay>>(emptyList())
  val friends: StateFlow<List<FriendDisplay>> = _friends.asStateFlow()

  private val _searchResults = MutableStateFlow<List<UserProfile>>(emptyList())
  val searchResults: StateFlow<List<UserProfile>> = _searchResults.asStateFlow()

  private val _roomState = MutableStateFlow<UiState<RoomState?>>(UiState.Success(null))
  val roomState: StateFlow<UiState<RoomState?>> = _roomState.asStateFlow()

  private val _playersState = MutableStateFlow<List<RoomPlayerState>>(emptyList())
  val playersState: StateFlow<List<RoomPlayerState>> = _playersState.asStateFlow()

  private val _actionError = MutableStateFlow<String?>(null)
  val actionError: StateFlow<String?> = _actionError.asStateFlow()

  private val _statusInfo = MutableStateFlow<String?>(null)
  val statusInfo: StateFlow<String?> = _statusInfo.asStateFlow()

  private val _isBusy = MutableStateFlow(false)
  val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

  private var roomJob: Job? = null
  private var playersJob: Job? = null
  private var browserJob: Job? = null
  private var friendsJob: Job? = null
  private var activeRoomId: String? = null
  private var latestRoom: RoomState? = null
  private var cachedFriendLinks: List<FriendLink> = emptyList()

  private var lastPlayerSyncMs = 0L
  private var lastHostSyncMs = 0L
  private var lastMemberCount = 0
  private var lastKnownX: Double? = null
  private var lastKnownZ: Double? = null
  private var lastKnownYaw = Math.PI
  private var lastKnownEyeY = 1.68
  private var lastKnownFlash = true
  private var lastKnownCrouch = false
  private var lastKnownHiding = "none"
  private var lastKnownLives = 3L
  private var lastStalkerState = "PATROL"

  init {
    loadProfileAndStreams()
  }

  private fun effectiveName(): String =
    _myProfile.value?.username?.ifBlank { fallbackDisplayName } ?: fallbackDisplayName

  private fun loadProfileAndStreams() {
    viewModelScope.launch {
      repo.fetchMyProfile().onSuccess { prof ->
        _myProfile.value = prof
        _profileLoaded.value = true
        if (prof != null) {
          repo.updatePresence(prof.username, online = true, statusText = "Lobide")
          startBrowserAndFriends()
        }
      }.onFailure {
        _profileLoaded.value = true
      }
    }
  }

  private fun startBrowserAndFriends() {
    if (browserJob?.isActive != true) {
      browserJob = viewModelScope.launch {
        repo.observePublicLobbyRooms()
          .catch { /* keep quiet on transient cancel */ }
          .collect { rooms -> _publicRooms.value = rooms }
      }
    }
    if (friendsJob?.isActive != true) {
      friendsJob = viewModelScope.launch {
        repo.observeFriends()
          .catch { /* keep quiet on transient cancel */ }
          .collect { links ->
            cachedFriendLinks = links
            refreshFriendPresence()
          }
      }
    }
  }

  fun refreshFriendPresence() {
    val links = cachedFriendLinks
    if (links.isEmpty()) {
      _friends.value = emptyList()
      return
    }
    viewModelScope.launch {
      val profiles = repo.fetchProfilesByIds(links.map { it.friendUid }).getOrDefault(emptyMap())
      _friends.value = links.map { link ->
        val p = profiles[link.friendUid]
        FriendDisplay(
          uid = link.friendUid,
          username = p?.username?.ifBlank { link.friendUsername } ?: link.friendUsername,
          online = p?.online == true,
          currentRoomCode = p?.currentRoomCode ?: "",
          currentRoomLocked = p?.currentRoomLocked == true,
          statusText = if (p?.online == true) {
            if (!p.currentRoomCode.isNullOrBlank()) "Odada (${p.currentRoomCode})" else p.statusText
          } else {
            "Çevrimdışı"
          },
        )
      }.sortedWith(compareByDescending<FriendDisplay> { it.online }.thenBy { it.username.lowercase() })
    }
  }

  fun claimUsername(rawUsername: String) {
    if (_isBusy.value) return
    _isBusy.value = true
    _actionError.value = null
    viewModelScope.launch {
      repo.claimUniqueUsername(rawUsername).onSuccess { prof ->
        _myProfile.value = prof
        _profileLoaded.value = true
        _statusInfo.value = "Kullanıcı adın kaydedildi: @${prof.username}"
        startBrowserAndFriends()
      }.onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Kullanıcı adı kaydedilemedi."
      }
      _isBusy.value = false
    }
  }

  fun searchUsers(rawQuery: String) {
    if (rawQuery.trim().length < 2) {
      _searchResults.value = emptyList()
      return
    }
    viewModelScope.launch {
      repo.searchUsersByUsername(rawQuery).onSuccess { list ->
        _searchResults.value = list
      }.onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Arama yapılamadı."
      }
    }
  }

  fun addFriend(profile: UserProfile) {
    val uid = profile.userId.ifBlank { profile.id }
    if (uid.isBlank() || uid == currentUserId) return
    _actionError.value = null
    viewModelScope.launch {
      repo.addFriend(uid, profile.username).onSuccess {
        _statusInfo.value = "@${profile.username} arkadaş listene eklendi."
      }.onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Arkadaş eklenemedi."
      }
    }
  }

  fun removeFriend(friendUid: String) {
    viewModelScope.launch {
      repo.removeFriend(friendUid).onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Arkadaş silinemedi."
      }
    }
  }

  fun clearError() {
    _actionError.value = null
    _statusInfo.value = null
  }

  fun activeRoom(): RoomState? = latestRoom

  fun isHost(): Boolean = latestRoom?.hostId == currentUserId

  fun createRoom(
    roomName: String,
    difficulty: String,
    gameMode: String,
    maxPlayers: Int,
    password: String,
  ) {
    if (_isBusy.value) return
    _isBusy.value = true
    _actionError.value = null
    _statusInfo.value = null
    viewModelScope.launch {
      val name = effectiveName()
      val res = repo.createRoom(
        roomName = roomName,
        difficulty = difficulty,
        gameMode = gameMode,
        maxPlayers = maxPlayers,
        rawPassword = password,
        rawDisplayName = name,
      )
      _isBusy.value = false
      res.onSuccess { room ->
        attachRoomListeners(room.id.ifBlank { room.code })
        repo.updatePresence(
          username = name,
          online = true,
          roomCode = room.code,
          roomLocked = room.hasPassword,
          statusText = "Oda Kurdu",
        )
      }.onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Oda oluşturulamadı."
      }
    }
  }

  fun joinRoom(code: String, password: String = "") {
    if (_isBusy.value) return
    val clean = code.trim().uppercase()
    if (clean.length != 6) {
      _actionError.value = "Oda kodu 6 karakter olmalıdır."
      return
    }
    _isBusy.value = true
    _actionError.value = null
    _statusInfo.value = null
    viewModelScope.launch {
      val name = effectiveName()
      val res = repo.joinRoomByCode(clean, password, name)
      _isBusy.value = false
      res.onSuccess { room ->
        attachRoomListeners(room.id.ifBlank { room.code })
        repo.updatePresence(
          username = name,
          online = true,
          roomCode = room.code,
          roomLocked = room.hasPassword,
          statusText = "Odada",
        )
      }.onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Odaya katılınamadı."
      }
    }
  }

  fun startGame() {
    val rid = activeRoomId ?: return
    if (!isHost()) return
    _isBusy.value = true
    viewModelScope.launch {
      val res = repo.startGame(rid)
      _isBusy.value = false
      res.onSuccess {
        val room = latestRoom
        if (room != null) {
          repo.updatePresence(effectiveName(), true, room.code, room.hasPassword, "Oyunda")
        }
      }.onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Oyun başlatılamadı."
      }
    }
  }

  fun updateDifficulty(diff: String) {
    val rid = activeRoomId ?: return
    if (!isHost()) return
    viewModelScope.launch {
      repo.updateDifficulty(rid, diff).onFailure { err ->
        _actionError.value = err.localizedMessage ?: "Zorluk güncellenemedi."
      }
    }
  }

  fun leaveRoom(performCleanup: Boolean = true) {
    val roomToLeave = latestRoom
    roomJob?.cancel()
    playersJob?.cancel()
    roomJob = null
    playersJob = null
    activeRoomId = null
    latestRoom = null
    lastMemberCount = 0
    lastKnownX = null
    lastKnownZ = null
    _playersState.value = emptyList()
    _roomState.value = UiState.Success(null)
    _actionError.value = null
    if (performCleanup) {
      viewModelScope.launch {
        if (roomToLeave != null) repo.leaveRoomCleanup(roomToLeave)
        val prof = _myProfile.value
        if (prof != null) repo.updatePresence(prof.username, true, "", false, "Lobide")
      }
    }
  }

  fun markOffline() {
    val prof = _myProfile.value ?: return
    viewModelScope.launch {
      repo.updatePresence(prof.username, online = false, roomCode = "", roomLocked = false, statusText = "Çevrimdışı")
    }
  }

  private fun attachRoomListeners(roomId: String) {
    if (currentUserId.isBlank()) return
    roomJob?.cancel()
    playersJob?.cancel()
    activeRoomId = roomId
    _roomState.value = UiState.Loading

    roomJob = viewModelScope.launch {
      repo.observeRoom(roomId)
        .map<RoomState?, UiState<RoomState?>> { UiState.Success(it) }
        .catch { error ->
          val fe = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (fe == null && error is CancellationException) throw error
          val root = fe ?: error
          emit(UiState.Error(root.message ?: "Oda bağlantısı koptu."))
        }
        .collect { state ->
          if (state is UiState.Success) {
            val prevCount = lastMemberCount
            latestRoom = state.data
            val newMembers = state.data?.memberUids ?: emptyList()
            lastMemberCount = newMembers.size
            if (state.data != null && newMembers.size > prevCount && prevCount > 0) {
              val kx = lastKnownX
              val kz = lastKnownZ
              if (kx != null && kz != null) {
                pushPlayerState(
                  x = kx, z = kz, yaw = lastKnownYaw, eyeY = lastKnownEyeY,
                  flashlightOn = lastKnownFlash, crouching = lastKnownCrouch,
                  hiding = lastKnownHiding, lives = lastKnownLives,
                  force = true,
                )
              }
            }
          }
          _roomState.value = state
        }
    }

    playersJob = viewModelScope.launch {
      repo.observeRoomPlayers(roomId)
        .catch { error ->
          val fe = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (fe == null && error is CancellationException) throw error
          _actionError.value = (fe ?: error).message
        }
        .collect { players ->
          _playersState.value = players
        }
    }
  }

  fun pushPlayerState(
    x: Double,
    z: Double,
    yaw: Double,
    eyeY: Double,
    flashlightOn: Boolean,
    crouching: Boolean,
    hiding: String,
    lives: Long,
    force: Boolean = false,
  ) {
    val rid = activeRoomId ?: return
    val room = latestRoom ?: return
    if (FirebaseAuth.getInstance().currentUser?.uid != currentUserId) return

    val criticalChange =
      flashlightOn != lastKnownFlash ||
        crouching != lastKnownCrouch ||
        hiding != lastKnownHiding ||
        lives != lastKnownLives
    val movedEnough =
      lastKnownX == null || lastKnownZ == null ||
        abs(x - (lastKnownX ?: x)) > 0.045 ||
        abs(z - (lastKnownZ ?: z)) > 0.045 ||
        abs(yaw - lastKnownYaw) > 0.06

    val now = System.currentTimeMillis()
    val minInterval = if (criticalChange) 0L else if (movedEnough) 110L else 1500L
    if (!force && now - lastPlayerSyncMs < minInterval) return

    lastKnownX = x
    lastKnownZ = z
    lastKnownYaw = yaw
    lastKnownEyeY = eyeY
    lastKnownFlash = flashlightOn
    lastKnownCrouch = crouching
    lastKnownHiding = hiding
    lastKnownLives = lives
    lastPlayerSyncMs = now

    val idx = room.memberUids.indexOf(currentUserId).coerceAtLeast(0) % PLAYER_COLORS.size
    val color = PLAYER_COLORS[idx]
    val display = effectiveName()
    viewModelScope.launch {
      repo.updateLocalPlayer(
        roomId = rid,
        memberUids = room.memberUids,
        displayName = display,
        colorHex = color,
        x = x,
        z = z,
        yaw = yaw,
        eyeY = eyeY,
        flashlightOn = flashlightOn,
        crouching = crouching,
        hiding = hiding,
        lives = lives,
      )
    }
  }

  fun pushHostStalker(
    x: Double,
    z: Double,
    yaw: Double,
    state: String,
    frozenUntil: Long,
    alarmActive: Boolean,
  ) {
    val rid = activeRoomId ?: return
    if (!isHost()) return
    val now = System.currentTimeMillis()
    val urgent = state != lastStalkerState || state == "CHASE"
    val minInterval = if (urgent) 180L else 380L
    if (now - lastHostSyncMs < minInterval) return
    lastHostSyncMs = now
    lastStalkerState = state
    viewModelScope.launch {
      repo.syncHostStalker(rid, x, z, yaw, state, frozenUntil, alarmActive)
    }
  }

  fun pushSharedWorld(
    doorsOpen: List<String>,
    collectedItems: List<String>,
    collectedNotes: List<String>,
    fuseInserted: Boolean,
    breakerSolved: Boolean,
    acousticSolved: Boolean,
    evacSolved: Boolean,
    alarmActive: Boolean,
    stalkerState: String?,
    stalkerFrozenUntil: Long?,
  ) {
    val rid = activeRoomId ?: return
    viewModelScope.launch {
      repo.syncSharedWorld(
        roomId = rid,
        doorsOpen = doorsOpen,
        collectedItems = collectedItems,
        collectedNotes = collectedNotes,
        fuseInserted = fuseInserted,
        breakerSolved = breakerSolved,
        acousticSolved = acousticSolved,
        evacSolved = evacSolved,
        alarmActive = alarmActive,
        stalkerState = stalkerState,
        stalkerFrozenUntil = stalkerFrozenUntil,
      )
    }
  }

  fun finishGame(escaped: Boolean) {
    val rid = activeRoomId ?: return
    if (!isHost()) return
    viewModelScope.launch {
      repo.finishGame(rid, escaped)
    }
  }

  override fun onCleared() {
    roomJob?.cancel()
    playersJob?.cancel()
    browserJob?.cancel()
    friendsJob?.cancel()
    super.onCleared()
  }
}
