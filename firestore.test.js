const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");
const crypto = require("node:crypto");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_host";
const BOB_UID = "bob_guest";
const EVE_UID = "eve_intruder";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function hashPw(code, raw) {
  return crypto.createHash("sha256").update(`sv_room_${code}_${raw}`).digest("hex");
}

function baseRoom(hostId, overrides = {}) {
  const now = new Date(Date.now() - 2000);
  const code = overrides.code || "K4R9TX";
  return {
    hostId,
    hostName: "Alice_TR",
    roomName: "Gece Vardiyasi 1",
    code,
    status: "LOBBY",
    difficulty: "medium",
    gameMode: "classic",
    chapter: 1,
    seed: 123456,
    memberUids: [hostId],
    maxPlayers: 4,
    hasPassword: false,
    passwordHash: "",
    doorsOpen: [],
    collectedItems: [],
    collectedNotes: [],
    fuseInserted: false,
    breakerSolved: false,
    acousticSolved: false,
    evacSolved: false,
    alarmActive: false,
    stalkerX: 60.0,
    stalkerZ: 40.0,
    stalkerYaw: 0.0,
    stalkerState: "PATROL",
    stalkerFrozenUntil: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function basePlayer(uid, memberUids, overrides = {}) {
  return {
    userId: uid,
    displayName: "Alice_TR",
    memberUids,
    x: 9.6,
    z: 7.6,
    yaw: 3.14,
    eyeY: 1.68,
    flashlightOn: true,
    crouching: false,
    hiding: "none",
    lives: 3,
    colorHex: "#45e3d6",
    updatedAt: new Date(Date.now() - 1000),
    ...overrides,
  };
}

function baseProfile(uid, username, overrides = {}) {
  return {
    userId: uid,
    username,
    usernameLower: username.toLowerCase(),
    online: true,
    currentRoomCode: "",
    currentRoomLocked: false,
    statusText: "Lobide",
    updatedAt: new Date(Date.now() - 1000),
    ...overrides,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  if (testEnv) await testEnv.clearFirestore();
});

test("Unauthenticated user cannot read or create rooms, usernames, or profiles", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(db.collection("rooms").doc("K4R9TX").get());
  await assertFails(db.collection("rooms").doc("K4R9TX").set(baseRoom(ALICE_UID)));
  await assertFails(db.collection("usernames").doc("alice_tr").get());
  await assertFails(db.collection("users").doc(ALICE_UID).get());
});

test("Unique username claim prevents duplicates and rejects spoofing", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 1500);

  await assertSucceeds(
    aliceDb.collection("usernames").doc("alice_tr").set({
      userId: ALICE_UID,
      username: "Alice_TR",
      usernameLower: "alice_tr",
      createdAt: now,
    })
  );

  // Duplicate claim by Bob fails
  await assertFails(
    bobDb.collection("usernames").doc("alice_tr").set({
      userId: BOB_UID,
      username: "ALICE_TR",
      usernameLower: "alice_tr",
      createdAt: now,
    })
  );

  // Bob cannot delete Alice's claim or overwrite it
  await assertFails(bobDb.collection("usernames").doc("alice_tr").delete());
  await assertFails(
    aliceDb.collection("usernames").doc("alice_tr").update({ username: "Alice2" })
  );

  // Reject mismatching doc ID vs usernameLower
  await assertFails(
    bobDb.collection("usernames").doc("bob_99").set({
      userId: BOB_UID,
      username: "OtherName",
      usernameLower: "othername",
      createdAt: now,
    })
  );

  // Bob claims his own username
  await assertSucceeds(
    bobDb.collection("usernames").doc("bob_99").set({
      userId: BOB_UID,
      username: "Bob_99",
      usernameLower: "bob_99",
      createdAt: now,
    })
  );
});

test("User profiles and private friends list enforce owner-only writes and reads", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 1000);

  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).set(baseProfile(ALICE_UID, "Alice_TR")));
  await assertSucceeds(bobDb.collection("users").doc(BOB_UID).set(baseProfile(BOB_UID, "Bob_99")));

  // Bob can read Alice's public presence
  await assertSucceeds(bobDb.collection("users").doc(ALICE_UID).get());
  // Bob CANNOT edit Alice's presence
  await assertFails(bobDb.collection("users").doc(ALICE_UID).update({ online: false, updatedAt: now }));

  // Alice adds Bob as friend
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("friends").doc(BOB_UID).set({
      friendUid: BOB_UID,
      friendUsername: "Bob_99",
      addedAt: now,
    })
  );
  // Cannot add self as friend
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("friends").doc(ALICE_UID).set({
      friendUid: ALICE_UID,
      friendUsername: "Alice_TR",
      addedAt: now,
    })
  );
  // Bob CANNOT read Alice's private friends list
  await assertFails(bobDb.collection("users").doc(ALICE_UID).collection("friends").doc(BOB_UID).get());
  // Alice removes Bob cleanly
  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).collection("friends").doc(BOB_UID).delete());
});

test("Server browser LOBBY list, maxPlayers=2 cap, passwordHash validation, and chapter guard", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const eveDb = testEnv.authenticatedContext(EVE_UID).firestore();

  // Reject chapter != 1
  await assertFails(aliceDb.collection("rooms").doc("CHP222").set(baseRoom(ALICE_UID, { code: "CHP222", chapter: 2 })));

  // Reject plaintext / short passwordHash when locked
  await assertFails(
    aliceDb.collection("rooms").doc("PWD111").set(
      baseRoom(ALICE_UID, { code: "PWD111", hasPassword: true, passwordHash: "1234" })
    )
  );

  // Reject maxPlayers out of bounds (1 or 5)
  await assertFails(aliceDb.collection("rooms").doc("CAP111").set(baseRoom(ALICE_UID, { code: "CAP111", maxPlayers: 1 })));
  await assertFails(aliceDb.collection("rooms").doc("CAP555").set(baseRoom(ALICE_UID, { code: "CAP555", maxPlayers: 5 })));

  // Valid locked 2-player hardcore room
  const hash = hashPw("LCK202", "Gece123");
  await assertSucceeds(
    aliceDb.collection("rooms").doc("LCK202").set(
      baseRoom(ALICE_UID, {
        code: "LCK202",
        maxPlayers: 2,
        gameMode: "hardcore",
        hasPassword: true,
        passwordHash: hash,
      })
    )
  );

  // Bob browses active LOBBY rooms
  await assertSucceeds(
    bobDb.collection("rooms").where("status", "==", "LOBBY").get()
  );

  // Bob joins 2-player room (fills capacity)
  await assertSucceeds(
    bobDb.collection("rooms").doc("LCK202").update({
      memberUids: [ALICE_UID, BOB_UID],
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Eve CANNOT exceed maxPlayers=2
  await assertFails(
    eveDb.collection("rooms").doc("LCK202").update({
      memberUids: [ALICE_UID, BOB_UID, EVE_UID],
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Bob leaves cleanly (self-remove)
  await assertSucceeds(
    bobDb.collection("rooms").doc("LCK202").update({
      memberUids: [ALICE_UID],
      updatedAt: new Date(Date.now() - 300),
    })
  );
});

test("Guest joins LOBBY, syncs fuseInserted/doors/items, and respects PLAYING privacy", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(aliceDb.collection("rooms").doc("K4R9TX").set(baseRoom(ALICE_UID)));
  await assertSucceeds(
    aliceDb.collection("rooms").doc("K4R9TX").collection("players").doc(ALICE_UID)
      .set(basePlayer(ALICE_UID, [ALICE_UID]))
  );

  await assertSucceeds(
    bobDb.collection("rooms").doc("K4R9TX").update({
      memberUids: [ALICE_UID, BOB_UID],
      updatedAt: new Date(Date.now() - 500),
    })
  );

  await assertSucceeds(
    bobDb.collection("rooms").doc("K4R9TX").collection("players").doc(BOB_UID)
      .set(basePlayer(BOB_UID, [ALICE_UID, BOB_UID]))
  );

  // Host starts game
  await assertSucceeds(
    aliceDb.collection("rooms").doc("K4R9TX").update({
      status: "PLAYING",
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Bob syncs doors, items, and fuseInserted
  await assertSucceeds(
    bobDb.collection("rooms").doc("K4R9TX").update({
      doorsOpen: ["door_bed"],
      collectedItems: ["item_fuse"],
      fuseInserted: true,
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Non-member Eve CANNOT read PLAYING room
  const eveDb = testEnv.authenticatedContext(EVE_UID).firestore();
  await assertFails(eveDb.collection("rooms").doc("K4R9TX").get());

  // Bob CANNOT spoof host's status -> ESCAPED
  await assertFails(
    bobDb.collection("rooms").doc("K4R9TX").update({
      status: "ESCAPED",
      updatedAt: new Date(Date.now() - 100),
    })
  );

  // Terminal ESCAPED room locks updates
  await assertSucceeds(
    aliceDb.collection("rooms").doc("K4R9TX").update({
      status: "ESCAPED",
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    aliceDb.collection("rooms").doc("K4R9TX").update({
      doorsOpen: ["door_bed", "door_lab"],
      updatedAt: new Date(Date.now() - 100),
    })
  );
});
