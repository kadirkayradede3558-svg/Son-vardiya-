package com.example.multiplayer

import android.content.Context
import com.example.R
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldPath
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.security.MessageDigest
import java.security.SecureRandom

class MultiplayerRepository(private val db: FirebaseFirestore) {

  constructor(context: Context) : this(
    FirebaseFirestore.getInstance(
      context.applicationContext.getString(R.string.firestore_database_id),
    ),
  )

  private val auth = Firebase.auth
  private val rng = SecureRandom()
  private val codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

  private fun requireUserId(): String {
    return auth.currentUser?.uid
      ?: throw IllegalStateException("Multiplayer için önce Google ile giriş yapılmalıdır.")
  }

  private fun generateRoomCode(): String {
    val sb = StringBuilder(6)
    repeat(6) { sb.append(codeChars[rng.nextInt(codeChars.length)]) }
    return sb.toString()
  }

  private fun safeName(raw: String?, maxLen: Int = 24): String {
    val clean = (raw ?: "Teknisyen").trim().take(maxLen)
    return clean.ifEmpty { "Teknisyen" }
  }

  fun hashRoomPassword(code: String, rawPassword: String): String {
    val salted = "sv_room_${code.uppercase()}_${rawPassword}"
    val digest = MessageDigest.getInstance("SHA-256").digest(salted.toByteArray(Charsets.UTF_8))
    return digest.joinToString("") { "%02x".format(it) }
  }

  fun validateUsername(raw: String): String? {
    val trimmed = raw.trim()
    if (trimmed.length !in 3..16) return "Kullanıcı adı 3-16 karakter olmalıdır."
    if (!trimmed.matches(Regex("^[a-zA-Z0-9_]{3,16}$"))) {
      return "Yalnızca harf, rakam ve alt çizgi (_) kullanabilirsin."
    }
    return null
  }

  // ─── KULLANICI ADI & PROFİL ──────────────────────────────────────────────

  suspend fun fetchMyProfile(): Result<UserProfile?> {
    var path = "users"
    return try {
      val uid = requireUserId()
      val ref = db.collection("users").document(uid)
      path = ref.path
      val snap = ref.get().await()
      if (!snap.exists()) return Result.success(null)
      val prof = snap.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
      Result.success(prof)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.GET, path)
      Result.failure(e)
    }
  }

  suspend fun claimUniqueUsername(rawUsername: String): Result<UserProfile> {
    val clean = rawUsername.trim()
    val err = validateUsername(clean)
    if (err != null) return Result.failure(IllegalArgumentException(err))
    val lower = clean.lowercase()
    var path = "usernames/$lower"
    return try {
      val uid = requireUserId()
      val claimRef = db.collection("usernames").document(lower)
      val userRef = db.collection("users").document(uid)
      path = claimRef.path

      db.runTransaction { tx ->
        val existingClaim = tx.get(claimRef)
        if (existingClaim.exists() && existingClaim.getString("userId") != uid) {
          throw IllegalStateException("Bu kullanıcı adı zaten alınmış. Başka bir ad dene.")
        }
        if (!existingClaim.exists()) {
          tx.set(
            claimRef,
            mapOf(
              "userId" to uid,
              "username" to clean,
              "usernameLower" to lower,
              "createdAt" to FieldValue.serverTimestamp(),
            ),
          )
        }
        tx.set(
          userRef,
          mapOf(
            "userId" to uid,
            "username" to clean,
            "usernameLower" to lower,
            "online" to true,
            "currentRoomCode" to "",
            "currentRoomLocked" to false,
            "statusText" to "Lobide",
            "updatedAt" to FieldValue.serverTimestamp(),
          ),
        )
      }.await()

      Result.success(
        UserProfile(
          id = uid,
          userId = uid,
          username = clean,
          usernameLower = lower,
          online = true,
          currentRoomCode = "",
          currentRoomLocked = false,
          statusText = "Lobide",
        ),
      )
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.CREATE, path)
      Result.failure(e)
    }
  }

  suspend fun updatePresence(
    username: String,
    online: Boolean,
    roomCode: String = "",
    roomLocked: Boolean = false,
    statusText: String = "Lobide",
  ): Result<Unit> {
    var path = "users"
    return try {
      val uid = requireUserId()
      val clean = username.trim()
      if (clean.length !in 3..16) return Result.success(Unit)
      val cleanCode = if (roomCode.matches(Regex("^[A-Z0-9]{6}$"))) roomCode else ""
      val ref = db.collection("users").document(uid)
      path = ref.path
      ref.set(
        mapOf(
          "userId" to uid,
          "username" to clean,
          "usernameLower" to clean.lowercase(),
          "online" to online,
          "currentRoomCode" to cleanCode,
          "currentRoomLocked" to (cleanCode.isNotEmpty() && roomLocked),
          "statusText" to statusText.take(32),
          "updatedAt" to FieldValue.serverTimestamp(),
        ),
      ).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  // ─── ARKADAŞ SİSTEMİ ─────────────────────────────────────────────────────

  suspend fun searchUsersByUsername(rawQuery: String): Result<List<UserProfile>> {
    val q = rawQuery.trim().lowercase()
    if (q.length < 2) return Result.success(emptyList())
    val path = "usernames"
    return try {
      val myUid = requireUserId()
      val snap = db.collection("usernames")
        .orderBy("usernameLower")
        .startAt(q)
        .endAt(q + "\uf8ff")
        .limit(10)
        .get()
        .await()

      val matchedUids = snap.documents
        .mapNotNull { it.getString("userId") }
        .filter { it != myUid }
        .distinct()
      if (matchedUids.isEmpty()) return Result.success(emptyList())

      val profiles = fetchProfilesByIds(matchedUids).getOrDefault(emptyMap())
      val result = snap.documents.mapNotNull { doc ->
        val uid = doc.getString("userId") ?: return@mapNotNull null
        if (uid == myUid) return@mapNotNull null
        val uname = doc.getString("username") ?: return@mapNotNull null
        profiles[uid] ?: UserProfile(
          id = uid,
          userId = uid,
          username = uname,
          usernameLower = uname.lowercase(),
          online = false,
          statusText = "Çevrimdışı",
        )
      }
      Result.success(result)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.LIST, path)
      Result.failure(e)
    }
  }

  suspend fun addFriend(friendUid: String, friendUsername: String): Result<Unit> {
    var path = "users/friends"
    return try {
      val uid = requireUserId()
      require(friendUid != uid) { "Kendini arkadaş olarak ekleyemezsin." }
      val ref = db.collection("users").document(uid).collection("friends").document(friendUid)
      path = ref.path
      ref.set(
        mapOf(
          "friendUid" to friendUid,
          "friendUsername" to friendUsername.trim().take(16),
          "addedAt" to FieldValue.serverTimestamp(),
        ),
      ).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.CREATE, path)
      Result.failure(e)
    }
  }

  suspend fun removeFriend(friendUid: String): Result<Unit> {
    var path = "users/friends"
    return try {
      val uid = requireUserId()
      val ref = db.collection("users").document(uid).collection("friends").document(friendUid)
      path = ref.path
      ref.delete().await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.DELETE, path)
      Result.failure(e)
    }
  }

  fun observeFriends(): Flow<List<FriendLink>> = flow {
    val uid = requireUserId()
    val path = "users/$uid/friends"
    emitAll(
      db.collection("users").document(uid).collection("friends")
        .limit(40)
        .snapshots()
        .map { snap ->
          snap.toObjects(FriendLink::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
        }
        .catch { error ->
          val fe = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (fe == null && error is CancellationException) throw error
          val toLog = fe ?: (error as? Exception)
          if (toLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(toLog, OperationType.LIST, path)
          }
          throw error
        },
    )
  }

  suspend fun fetchProfilesByIds(uids: List<String>): Result<Map<String, UserProfile>> {
    if (uids.isEmpty()) return Result.success(emptyMap())
    return try {
      requireUserId()
      val map = mutableMapOf<String, UserProfile>()
      for (chunk in uids.distinct().chunked(10)) {
        val snap = db.collection("users")
          .whereIn(FieldPath.documentId(), chunk)
          .get()
          .await()
        snap.toObjects(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
          .forEach { prof -> map[prof.userId.ifBlank { prof.id }] = prof }
      }
      Result.success(map)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.LIST, "users")
      Result.failure(e)
    }
  }

  // ─── SUNUCU LİSTESİ & ODA YÖNETİMİ ───────────────────────────────────────

  fun observePublicLobbyRooms(): Flow<List<RoomState>> = flow {
    val uid = requireUserId()
    val path = "rooms"
    emitAll(
      db.collection("rooms")
        .whereEqualTo("status", "LOBBY")
        .limit(25)
        .snapshots()
        .map { snap ->
          snap.toObjects(RoomState::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            .sortedByDescending { it.updatedAt?.seconds ?: 0L }
        }
        .catch { error ->
          val fe = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (fe == null && error is CancellationException) throw error
          val toLog = fe ?: (error as? Exception)
          if (toLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(toLog, OperationType.LIST, path)
          }
          throw error
        },
    )
  }

  suspend fun createRoom(
    roomName: String,
    difficulty: String,
    gameMode: String,
    maxPlayers: Int,
    rawPassword: String,
    rawDisplayName: String?,
  ): Result<RoomState> {
    var path = "rooms"
    return try {
      val uid = requireUserId()
      val safeDiff = if (difficulty in listOf("easy", "medium", "hard")) difficulty else "medium"
      val safeMode = if (gameMode in listOf("classic", "hardcore")) gameMode else "classic"
      val safeMax = maxPlayers.coerceIn(2, 4).toLong()
      val cleanRoomName = roomName.trim().take(32).ifEmpty { "Birim-09 Odası" }
      val code = generateRoomCode()
      val roomRef = db.collection("rooms").document(code)
      path = roomRef.path
      val seed = (System.currentTimeMillis() and 0xFFFFFFFL)
      val hostName = safeName(rawDisplayName, 24)
      val cleanPw = rawPassword.trim()
      val hasPassword = cleanPw.isNotEmpty()
      val passwordHash = if (hasPassword) hashRoomPassword(code, cleanPw) else ""
      val initLives = if (safeMode == "hardcore") 1L else 3L

      val roomPayload = mapOf(
        "hostId" to uid,
        "hostName" to hostName,
        "roomName" to cleanRoomName,
        "code" to code,
        "status" to "LOBBY",
        "difficulty" to safeDiff,
        "gameMode" to safeMode,
        "chapter" to 1L,
        "seed" to seed,
        "memberUids" to listOf(uid),
        "maxPlayers" to safeMax,
        "hasPassword" to hasPassword,
        "passwordHash" to passwordHash,
        "doorsOpen" to emptyList<String>(),
        "collectedItems" to emptyList<String>(),
        "collectedNotes" to emptyList<String>(),
        "fuseInserted" to false,
        "breakerSolved" to false,
        "acousticSolved" to false,
        "evacSolved" to false,
        "alarmActive" to false,
        "stalkerX" to 52.5,
        "stalkerZ" to 35.0,
        "stalkerYaw" to 0.0,
        "stalkerState" to "PATROL",
        "stalkerFrozenUntil" to 0L,
        "createdAt" to FieldValue.serverTimestamp(),
        "updatedAt" to FieldValue.serverTimestamp(),
      )
      roomRef.set(roomPayload).await()

      val playerRef = roomRef.collection("players").document(uid)
      playerRef.set(
        mapOf(
          "userId" to uid,
          "displayName" to hostName,
          "memberUids" to listOf(uid),
          "x" to 8.4,
          "z" to 6.65,
          "yaw" to Math.PI,
          "eyeY" to 1.68,
          "flashlightOn" to true,
          "crouching" to false,
          "hiding" to "none",
          "lives" to initLives,
          "colorHex" to PLAYER_COLORS[0],
          "updatedAt" to FieldValue.serverTimestamp(),
        ),
      ).await()

      val created = roomRef.get().await()
        .toObject(RoomState::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
        ?: RoomState(
          id = code,
          hostId = uid,
          hostName = hostName,
          roomName = cleanRoomName,
          code = code,
          difficulty = safeDiff,
          gameMode = safeMode,
          chapter = 1L,
          seed = seed,
          memberUids = listOf(uid),
          maxPlayers = safeMax,
          hasPassword = hasPassword,
          passwordHash = passwordHash,
        )
      Result.success(created)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.CREATE, path)
      Result.failure(e)
    }
  }

  suspend fun joinRoomByCode(
    rawCode: String,
    rawPassword: String,
    rawDisplayName: String?,
  ): Result<RoomState> {
    val code = rawCode.trim().uppercase()
    var path = "rooms/$code"
    return try {
      val uid = requireUserId()
      require(code.matches(Regex("^[A-Z0-9]{6}$"))) { "Oda kodu 6 karakter olmalıdır." }
      val roomRef = db.collection("rooms").document(code)
      path = roomRef.path
      val snap = roomRef.get().await()
      if (!snap.exists()) {
        return Result.failure(IllegalArgumentException("Bu kodla aktif oda bulunamadı."))
      }
      val room = snap.toObject(RoomState::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
        ?: return Result.failure(IllegalStateException("Oda verisi okunamadı."))

      if (room.status != "LOBBY" && uid !in room.memberUids) {
        return Result.failure(IllegalStateException("Bu odada oyun zaten başladı."))
      }

      if (room.hasPassword && uid !in room.memberUids) {
        val candidateHash = hashRoomPassword(code, rawPassword.trim())
        if (rawPassword.isBlank() || candidateHash != room.passwordHash) {
          return Result.failure(IllegalArgumentException("Şifre hatalı veya girilmedi."))
        }
      }

      val newMembers = if (uid in room.memberUids) {
        room.memberUids
      } else {
        if (room.memberUids.size >= room.maxPlayers.toInt()) {
          return Result.failure(IllegalStateException("Oda dolu (maksimum ${room.maxPlayers} oyuncu)."))
        }
        room.memberUids + uid
      }

      if (uid !in room.memberUids) {
        roomRef.update(
          mapOf(
            "memberUids" to newMembers,
            "updatedAt" to FieldValue.serverTimestamp(),
          ),
        ).await()
      }

      val colorIdx = newMembers.indexOf(uid).coerceAtLeast(0) % PLAYER_COLORS.size
      val initLives = if (room.gameMode == "hardcore") 1L else 3L
      roomRef.collection("players").document(uid).set(
        mapOf(
          "userId" to uid,
          "displayName" to safeName(rawDisplayName, 32),
          "memberUids" to newMembers,
          "x" to (8.4 + colorIdx * 0.55),
          "z" to 6.65,
          "yaw" to Math.PI,
          "eyeY" to 1.68,
          "flashlightOn" to true,
          "crouching" to false,
          "hiding" to "none",
          "lives" to initLives,
          "colorHex" to PLAYER_COLORS[colorIdx],
          "updatedAt" to FieldValue.serverTimestamp(),
        ),
      ).await()

      Result.success(room.copy(id = code, memberUids = newMembers))
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  suspend fun leaveRoomCleanup(room: RoomState): Result<Unit> {
    return try {
      val uid = requireUserId()
      val roomId = room.id.ifBlank { room.code }
      if (roomId.isBlank()) return Result.success(Unit)
      val roomRef = db.collection("rooms").document(roomId)

      if (room.hostId == uid) {
        if (room.status == "LOBBY") {
          runCatching { roomRef.collection("players").document(uid).delete().await() }
          runCatching { roomRef.delete().await() }
        } else if (room.status == "PLAYING") {
          runCatching {
            roomRef.update(
              mapOf("status" to "GAME_OVER", "updatedAt" to FieldValue.serverTimestamp()),
            ).await()
          }
        }
      } else if (uid in room.memberUids) {
        val remaining = room.memberUids.filter { it != uid }
        if (remaining.isNotEmpty()) {
          runCatching {
            roomRef.update(
              mapOf("memberUids" to remaining, "updatedAt" to FieldValue.serverTimestamp()),
            ).await()
          }
        }
        runCatching { roomRef.collection("players").document(uid).delete().await() }
      }
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, "rooms/${room.code}")
      Result.failure(e)
    }
  }

  fun observeRoom(roomId: String): Flow<RoomState?> = flow {
    val uid = requireUserId()
    val path = "rooms/$roomId"
    emitAll(
      db.collection("rooms").document(roomId)
        .snapshots()
        .map { snap ->
          if (!snap.exists()) null
          else snap.toObject(RoomState::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
        }
        .catch { error ->
          val fe = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (fe == null && error is CancellationException) throw error
          val toLog = fe ?: (error as? Exception)
          if (toLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(toLog, OperationType.GET, path)
          }
          throw error
        },
    )
  }

  fun observeRoomPlayers(roomId: String): Flow<List<RoomPlayerState>> = flow {
    val uid = requireUserId()
    val path = "rooms/$roomId/players"
    emitAll(
      db.collection("rooms").document(roomId).collection("players")
        .whereArrayContains("memberUids", uid)
        .snapshots()
        .map { snap ->
          snap.toObjects(RoomPlayerState::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
        }
        .catch { error ->
          val fe = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (fe == null && error is CancellationException) throw error
          val toLog = fe ?: (error as? Exception)
          if (toLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(toLog, OperationType.LIST, path)
          }
          throw error
        },
    )
  }

  suspend fun startGame(roomId: String): Result<Unit> = runRoomUpdate(
    roomId,
    mapOf("status" to "PLAYING", "updatedAt" to FieldValue.serverTimestamp()),
  )

  suspend fun finishGame(roomId: String, escaped: Boolean): Result<Unit> = runRoomUpdate(
    roomId,
    mapOf(
      "status" to if (escaped) "ESCAPED" else "GAME_OVER",
      "updatedAt" to FieldValue.serverTimestamp(),
    ),
  )

  suspend fun updateDifficulty(roomId: String, difficulty: String): Result<Unit> {
    val safeDiff = if (difficulty in listOf("easy", "medium", "hard")) difficulty else "medium"
    return runRoomUpdate(
      roomId,
      mapOf("difficulty" to safeDiff, "updatedAt" to FieldValue.serverTimestamp()),
    )
  }

  suspend fun syncHostStalker(
    roomId: String,
    x: Double,
    z: Double,
    yaw: Double,
    state: String,
    frozenUntil: Long,
    alarmActive: Boolean,
  ): Result<Unit> {
    val validState = if (state in listOf("PATROL", "INVESTIGATE", "STALK", "CHASE", "SEARCH", "FROZEN")) state else "PATROL"
    return runRoomUpdate(
      roomId,
      mapOf(
        "stalkerX" to x.coerceIn(-20.0, 200.0),
        "stalkerZ" to z.coerceIn(-20.0, 200.0),
        "stalkerYaw" to yaw.coerceIn(-20.0, 20.0),
        "stalkerState" to validState,
        "stalkerFrozenUntil" to frozenUntil.coerceAtLeast(0L),
        "alarmActive" to alarmActive,
        "updatedAt" to FieldValue.serverTimestamp(),
      ),
    )
  }

  suspend fun syncSharedWorld(
    roomId: String,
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
  ): Result<Unit> {
    val map = mutableMapOf<String, Any>(
      "doorsOpen" to doorsOpen.take(25),
      "collectedItems" to collectedItems.take(6),
      "collectedNotes" to collectedNotes.take(8),
      "fuseInserted" to fuseInserted,
      "breakerSolved" to breakerSolved,
      "acousticSolved" to acousticSolved,
      "evacSolved" to evacSolved,
      "alarmActive" to alarmActive,
      "updatedAt" to FieldValue.serverTimestamp(),
    )
    if (stalkerState != null && stalkerState in listOf("PATROL", "INVESTIGATE", "STALK", "CHASE", "SEARCH", "FROZEN")) {
      map["stalkerState"] = stalkerState
    }
    if (stalkerFrozenUntil != null) {
      map["stalkerFrozenUntil"] = stalkerFrozenUntil.coerceAtLeast(0L)
    }
    return runRoomUpdate(roomId, map)
  }

  suspend fun updateLocalPlayer(
    roomId: String,
    memberUids: List<String>,
    displayName: String,
    colorHex: String,
    x: Double,
    z: Double,
    yaw: Double,
    eyeY: Double,
    flashlightOn: Boolean,
    crouching: Boolean,
    hiding: String,
    lives: Long,
  ): Result<Unit> {
    var path = "rooms/$roomId/players"
    return try {
      val uid = requireUserId()
      val safeHiding = if (hiding in listOf("none", "bed", "locker")) hiding else "none"
      val safeColor = if (colorHex.matches(Regex("^#[0-9a-fA-F]{6}$"))) colorHex else "#45e3d6"
      val docRef = db.collection("rooms").document(roomId).collection("players").document(uid)
      path = docRef.path
      docRef.update(
        mapOf(
          "displayName" to safeName(displayName, 32),
          "memberUids" to memberUids.take(4).ifEmpty { listOf(uid) },
          "x" to x.coerceIn(-20.0, 200.0),
          "z" to z.coerceIn(-20.0, 200.0),
          "yaw" to yaw.coerceIn(-20.0, 20.0),
          "eyeY" to eyeY.coerceIn(0.0, 5.0),
          "flashlightOn" to flashlightOn,
          "crouching" to crouching,
          "hiding" to safeHiding,
          "lives" to lives.coerceIn(0L, 3L),
          "colorHex" to safeColor,
          "updatedAt" to FieldValue.serverTimestamp(),
        ),
      ).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }

  private suspend fun runRoomUpdate(roomId: String, payload: Map<String, Any>): Result<Unit> {
    var path = "rooms/$roomId"
    return try {
      requireUserId()
      require(roomId.matches(Regex("^[A-Za-z0-9_-]{1,128}$"))) { "Geçersiz oda ID." }
      val docRef = db.collection("rooms").document(roomId)
      path = docRef.path
      docRef.update(payload).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, path)
      Result.failure(e)
    }
  }
}
