package com.example.multiplayer

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

sealed class UiState<out T> {
  data object Loading : UiState<Nothing>()
  data class Success<T>(val data: T) : UiState<T>()
  data class Error(val message: String) : UiState<Nothing>()
}

@Keep
@IgnoreExtraProperties
data class RoomState(
  @DocumentId val id: String = "",
  val hostId: String = "",
  val hostName: String = "Teknisyen",
  val roomName: String = "Birim-09 Odası",
  val code: String = "",
  val status: String = "LOBBY",
  val difficulty: String = "medium",
  val gameMode: String = "classic",
  val chapter: Long = 1L,
  val seed: Long = 1001L,
  val memberUids: List<String> = emptyList(),
  val maxPlayers: Long = 4L,
  val hasPassword: Boolean = false,
  val passwordHash: String = "",
  val doorsOpen: List<String> = emptyList(),
  val collectedItems: List<String> = emptyList(),
  val collectedNotes: List<String> = emptyList(),
  val fuseInserted: Boolean = false,
  val breakerSolved: Boolean = false,
  val acousticSolved: Boolean = false,
  val evacSolved: Boolean = false,
  val alarmActive: Boolean = false,
  val stalkerX: Double = 52.5,
  val stalkerZ: Double = 35.0,
  val stalkerYaw: Double = 0.0,
  val stalkerState: String = "PATROL",
  val stalkerFrozenUntil: Long = 0L,
  @ServerTimestamp val createdAt: Timestamp? = null,
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class RoomPlayerState(
  @DocumentId val id: String = "",
  val userId: String = "",
  val displayName: String = "Teknisyen",
  val memberUids: List<String> = emptyList(),
  val x: Double = 8.4,
  val z: Double = 6.65,
  val yaw: Double = Math.PI,
  val eyeY: Double = 1.68,
  val flashlightOn: Boolean = true,
  val crouching: Boolean = false,
  val hiding: String = "none",
  val lives: Long = 3L,
  val colorHex: String = "#45e3d6",
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class UsernameClaim(
  @DocumentId val id: String = "",
  val userId: String = "",
  val username: String = "",
  val usernameLower: String = "",
  @ServerTimestamp val createdAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class UserProfile(
  @DocumentId val id: String = "",
  val userId: String = "",
  val username: String = "",
  val usernameLower: String = "",
  val online: Boolean = false,
  val currentRoomCode: String = "",
  val currentRoomLocked: Boolean = false,
  val statusText: String = "Çevrimiçi",
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class FriendLink(
  @DocumentId val id: String = "",
  val friendUid: String = "",
  val friendUsername: String = "",
  @ServerTimestamp val addedAt: Timestamp? = null,
)

data class FriendDisplay(
  val uid: String,
  val username: String,
  val online: Boolean,
  val currentRoomCode: String,
  val currentRoomLocked: Boolean,
  val statusText: String,
)

val PLAYER_COLORS = listOf("#45e3d6", "#f5a623", "#5ee68a", "#c084fc")
