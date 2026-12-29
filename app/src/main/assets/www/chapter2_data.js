/**
 * BÖLÜM 2: METRO İSTASYONU (Backrooms_Subway_Sketchfab-v2.glb)
 * chapter2_data.js — Gerçek Harita Sınırları, Vagon İçi Kesintisiz Geçiş,
 * Görüş Hattı (LOS) Duvar Engelleme, Bank / Vagon Koltuğu Spawn Havuzları,
 * Kesin Canavar Hız Oranları ve TR/EN Metinler
 */

export const CH2_CONFIG = {
  baseWalkSpeed: 3.85,
  sprintSpeed: 6.20,
  crouchSpeed: 2.05,
  bellFreezeDuration: 15.0,
  monsterSpeedMult: {
    easy: 0.90,   // 3.465 m/s
    medium: 1.10, // 4.235 m/s
    hard: 1.50,   // 5.775 m/s
  },
  // Oyuncu başlangıç konumu (peronun güney ucu, vagon giriş kapısına yakın)
  playerStart: { x: 2.25, z: 2.4, yaw: 0.0 },
  // Canavar uzak başlangıç konumu (kuzey ucunda devriye — anında spawn-camp yapmaz!)
  monsterStart: { x: 2.15, z: -76.0, yaw: 0.0 },
  // Çıkış kapısı (üst merdiven sahanlığı)
  exitDoor: { x: 3.45, y: 2.10, z: -107.6 },
  // Cyberpunk karakteri (peronun kuzey ucunda aydınlık köşede net görünür)
  npcPos: { x: 2.85, y: 0.0, z: -83.8, yaw: -0.42 },
};

export function getMonsterSpeed(difficulty) {
  const mult = CH2_CONFIG.monsterSpeedMult[difficulty] ?? CH2_CONFIG.monsterSpeedMult.medium;
  return CH2_CONFIG.baseWalkSpeed * mult;
}

/**
 * 5 metro vagonu (Backrooms_Subway_Sketchfab-v2.glb)
 * Her vagon X: [-3.17, 0.01], iç taban Y ≈ 0.10, koltuk üstü Y ≈ 0.465
 * Peron kapı açıklıkları yaklaşık +2.4, -6.65, -12.6 (18.2m aralıkla)
 */
export const TRAIN_CARS = [
  { zMax: 4.39,   zMin: -13.19 },
  { zMax: -13.81, zMin: -31.39 },
  { zMax: -32.01, zMin: -49.59 },
  { zMax: -50.21, zMin: -67.79 },
  { zMax: -68.41, zMin: -85.99 },
];

// Her vagonda platforma bakan açık kapı Z aralıkları (canavar görüş hattı için)
export const TRAIN_DOOR_WINDOWS = (() => {
  const doors = [];
  for (let i = 0; i < 5; i++) {
    const off = -i * 18.2;
    doors.push(
      [1.2 + off, 3.6 + off],
      [-7.9 + off, -5.4 + off],
      [-13.4 + off, -11.8 + off],
    );
  }
  return doors;
})();

function isDoorOpenZ(z) {
  for (let i = 0; i < TRAIN_DOOR_WINDOWS.length; i++) {
    const d = TRAIN_DOOR_WINDOWS[i];
    if (z >= d[0] && z <= d[1]) return true;
  }
  return false;
}

/**
 * Backrooms_Subway_Sketchfab-v2.glb zemin yüksekliği:
 * - Tren içi (X < 0.02, Z >= -86.2): Y = 0.10 (yumuşak eşik geçişi)
 * - Ana peron (X >= 0.02, Z >= -87.5): Y = 0.0
 * - Concourse merdiveni (-87.5 .. -100.5): Y = 0.0 -> 2.10
 * - Üst sahanlık (Z < -100.5): Y = 2.10
 */
export function getSubwayFloorY(x, z) {
  if (z >= -86.4 && x < 0.05) {
    // Platform kenarından vagon tabanına yumuşak geçiş (titreme/sıçrama olmasın)
    const t = Math.max(0, Math.min(1, (0.05 - x) / 0.45));
    return 0.10 * t;
  }
  if (z >= -87.5) return 0.0;
  if (z >= -100.5) {
    const t = Math.max(0, Math.min(1, (-87.5 - z) / (100.5 - 87.5)));
    return t * 2.10;
  }
  return 2.10;
}

/**
 * Oyuncuyu ve canavarı güvenli yürünebilir alanda tutar.
 * ÖNEMLİ: Vagonların platform tarafında (X = 0.0) ve vagon bağlantılarında
 * GÖRÜNMEZ BARİYER YOKTUR! Oyuncu vagonlara rahatça girip baştan sona yürüyebilir.
 * Sağ duvar sınırı genişletildi (X = 5.05) — bankların yanında rahat dolaşılır.
 */
export function clampSubwayPos(x, z, radius = 0.34) {
  let cz = Math.max(-107.2 + radius, Math.min(5.8 - radius, z));
  let minX, maxX;
  if (cz >= -86.2) {
    // Sol sınır: metro vagonlarının iç duvarı (X = -2.42) -> tüm vagonlar boyunca açık!
    // Sağ sınır: peron duvarı (X = 5.05) -> sağ taraftaki görünmez duvar kaldırıldı!
    minX = -2.45 + radius;
    maxX = 5.15 - radius;
    // Vagon uçlarının hemen dışındaki ray boşluğuna düşmeyi önle
    if (cz > 4.25 || cz < -85.85) {
      minX = 0.18 + radius;
    }
  } else if (cz >= -88.2) {
    minX = 0.18 + radius;
    maxX = 5.85 - radius;
  } else {
    // Merdiven ve üst sahanlık (concourse)
    minX = 0.55 + radius;
    maxX = 6.20 - radius;
  }
  const cx = Math.max(minX, Math.min(maxX, x));
  return { x: cx, z: cz, y: getSubwayFloorY(cx, cz) };
}

/**
 * Görüş Hattı (Line-Of-Sight) kontrolü:
 * Canavar tren duvarlarının, kolonların veya merdiven köşesinin arkasını GÖREMEZ!
 * Oyuncu vagon içine girip duvar arkasına saklandığında veya köşeyi döndüğünde takip kırılır.
 */
export function hasSubwayLOS(ax, az, bx, bz) {
  // 1) Tren yan duvarı (X = 0.02): biri içeride biri dışarıdaysa sadece kapı açıklığından görünür!
  const aInTrain = ax < -0.15 && az >= -86.0 && az <= 4.4;
  const bInTrain = bx < -0.15 && bz >= -86.0 && bz <= 4.4;
  if (aInTrain !== bInTrain) {
    const t = (0.0 - ax) / ((bx - ax) || 0.0001);
    if (t >= 0 && t <= 1) {
      const zCross = az + (bz - az) * t;
      if (!isDoorOpenZ(zCross)) return false;
    }
  }

  // 2) Peron-Merdiven geçiş köşesi (Z = -87.5 civarı): trenin ucundan bakınca merdiven duvarı keser
  const aUp = az < -89.5;
  const bUp = bz < -89.5;
  if (aUp !== bUp) {
    const minSide = Math.min(ax, bx);
    if (minSide < 0.35) return false;
  }

  // 3) Vagon içi ara bölmelerdeki yan kolonlar / dar gangway (çok farklı X'lerde görüşü kıs)
  if (aInTrain && bInTrain && Math.abs(az - bz) > 17.5) {
    if (Math.abs(ax - bx) > 1.25) return false;
  }

  return true;
}

/** Peron boyunca gizlenme dolapları (banklar arasındaki boşluklarda, duvara sıfır) */
export const CH2_LOCKERS = [
  { id: 'sub_locker_1', x: 5.02, z: -7.0,  hideX: 4.72, hideZ: -7.0,  exitX: 3.45, exitZ: -7.0,  lookYaw: Math.PI * 0.5 },
  { id: 'sub_locker_2', x: 5.02, z: -27.0, hideX: 4.72, hideZ: -27.0, exitX: 3.45, exitZ: -27.0, lookYaw: Math.PI * 0.5 },
  { id: 'sub_locker_3', x: 5.02, z: -45.0, hideX: 4.72, hideZ: -45.0, exitX: 3.45, exitZ: -45.0, lookYaw: Math.PI * 0.5 },
  { id: 'sub_locker_4', x: 5.02, z: -61.5, hideX: 4.72, hideZ: -61.5, exitX: 3.45, exitZ: -61.5, lookYaw: Math.PI * 0.5 },
];

/**
 * GERÇEK BANK & VAGON KOLTUĞU SPAWN NOKTALARI (Node ile GLB'den ölçüldü!)
 * - Peron bankları: X ≈ 4.18, üst yüzey Y = 0.466
 * - Vagon içi sağ koltuklar: X ≈ -0.58, üst yüzey Y = 0.468
 * - Vagon içi sol koltuklar: X ≈ -2.68, üst yüzey Y = 0.468
 * - Köpek (dog): zeminde rahat görünen açık noktalar (Y = floorY)
 * Hiçbir eşya havada veya yürüme yolunun ortasında mavi halkayla doğmaz!
 */
export const CH2_SPAWN_POOLS = {
  phone: [
    { x: 4.18, y: 0.47, z: -12.35, surface: 'bench' },
    { x: -0.58, y: 0.47, z: -18.20, surface: 'seat' },
    { x: 4.18, y: 0.47, z: -32.35, surface: 'bench' },
    { x: -2.68, y: 0.47, z: -40.60, surface: 'seat' },
    { x: 4.18, y: 0.47, z: -57.50, surface: 'bench' },
  ],
  battery1: [
    { x: -2.68, y: 0.47, z: -4.20, surface: 'seat' },
    { x: 4.18, y: 0.47, z: -22.35, surface: 'bench' },
    { x: -0.58, y: 0.47, z: -36.40, surface: 'seat' },
    { x: 4.18, y: 0.47, z: -49.00, surface: 'bench' },
    { x: -2.68, y: 0.47, z: -63.10, surface: 'seat' },
  ],
  dog: [
    { x: 2.35, y: 0.0, z: -15.5, surface: 'floor' },
    { x: -1.55, y: 0.10, z: -24.5, surface: 'train' },
    { x: 2.60, y: 0.0, z: -38.5, surface: 'floor' },
    { x: -1.55, y: 0.10, z: -55.5, surface: 'train' },
    { x: 2.45, y: 0.0, z: -69.5, surface: 'floor' },
  ],
  bell: [
    { x: 4.18, y: 0.47, z: -2.35, surface: 'bench' },
    { x: -0.58, y: 0.47, z: -8.50, surface: 'seat' },
    { x: -2.68, y: 0.47, z: -26.70, surface: 'seat' },
    { x: 4.18, y: 0.47, z: -41.00, surface: 'bench' },
    { x: 4.18, y: 0.47, z: -66.00, surface: 'bench' },
  ],
};

function seededRng(seed) {
  let s = (Math.floor(seed) >>> 0) || 1337;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function rollRandomCh2Spawns(seed = Date.now()) {
  const rng = seededRng(seed);
  const used = [];
  const pick = (pool) => {
    const shuffled = pool.slice().sort(() => rng() - 0.5);
    for (const cand of shuffled) {
      const tooClose = used.some((u) => Math.hypot(u.x - cand.x, u.z - cand.z) < 6.0);
      if (!tooClose) {
        const y = cand.y !== undefined ? cand.y : getSubwayFloorY(cand.x, cand.z);
        const out = { x: cand.x, y, z: cand.z, surface: cand.surface || 'bench' };
        used.push(out);
        return out;
      }
    }
    const fallback = shuffled[0];
    const out = {
      x: fallback.x,
      y: fallback.y !== undefined ? fallback.y : getSubwayFloorY(fallback.x, fallback.z),
      z: fallback.z,
      surface: fallback.surface || 'bench',
    };
    used.push(out);
    return out;
  };

  return {
    phone: pick(CH2_SPAWN_POOLS.phone),
    battery1: pick(CH2_SPAWN_POOLS.battery1),
    dog: pick(CH2_SPAWN_POOLS.dog),
    bell: pick(CH2_SPAWN_POOLS.bell),
  };
}

/** Canavar devriye güzergahı (peron & vagonlardan uzak başlayan geniş devriye) */
export const CH2_PATROL_WAYPOINTS = [
  { x: 2.2, z: -76.0 },
  { x: 2.4, z: -58.0 },
  { x: 2.1, z: -38.0 },
  { x: 2.2, z: -20.0 },
  { x: 2.3, z: -46.0 },
  { x: 2.6, z: -70.0 },
  { x: 2.9, z: -84.0 },
];

export const CH2_TEXT = {
  tr: {
    loading: 'Metro İstasyonu yükleniyor...',
    loadingModels: '3D modeller hazırlanıyor...',
    intro1: 'GECE 02:47 · SON METRO SEFERİ',
    intro2: 'BAĞLANTI KESİLDİ — ACİL FREN!',
    wakeupTitle: 'PERONDA UYANDIN',
    wakeupSub: 'Bank ve koltuklardaki telefonu, pili ve zili bul.',
    npcDialog: 'Eğer bana kaybolan köpeğimi bulursan sana pili veririm.',
    npcThanks: 'Köpeğimi buldun! İşte söz verdiğim pil. Çıkışa dikkat et!',
    npcWaiting: 'Köpeğim hâlâ istasyonda bir yerde... Lütfen onu bana getir.',
    npcDone: 'Telefon ve 2 pil hazırsa polisi ara! Ben arkandayım.',
    talkBtn: 'Konuş',
    giveDogBtn: 'Köpeği Teslim Et',
    takePhone: 'Telefonu Al',
    takeBat: 'Pili Al',
    takeDog: 'Köpeği Al',
    takeBell: 'El Zilini Al',
    hideLocker: 'Dolaba Saklan',
    unhideLocker: 'Dolaptan Çık',
    exitLocked: 'KİLİTLİ: Çıkış Kapısı — Polisi ara!',
    callPoliceBtn: 'POLİSİ ARA',
    bellBtn: 'ZİL',
    bellFrozen: 'ZİL ÇALDI! CANAVAR 15 SANİYE DONDU!',
    bellCooldown: 'Zil hazır değil ({s}sn)',
    gotPhone: 'Telefon bulundu! Şimdi 2 pil topla.',
    gotBat1: 'Pil bulundu! (1/2) İkinci pil için köşedeki Cyberpunk ile konuş.',
    gotBat2: '2. Pil alındı! Artık telefonu kullanıp polisi arayabilirsin!',
    gotDog: 'Kayıp yavru köpeği buldun! Onu peronun sonundaki Cyberpunk\'a götür.',
    gotBell: 'Çıngıraklı sarı zil alındı! ZİL tuşuyla canavarı 15sn dondur.',
    lockedToast: 'Çıkış kapısı kilitli! Telefon ve 2 pil ile polisi ara.',
    caughtToast: 'Canavar seni yakaladı! Peronun başında tekrar uyandın.',
    objFindGear: 'Bank/koltuklarda telefon, 1. pil ve köpeği ara ({b}/2 pil).',
    objDeliverDog: 'Köpeği peronun kuzeyindeki Cyberpunk\'a götür!',
    objTalkNpc: '2. pil için kuzey köşedeki Cyberpunk ile konuş.',
    objCallPolice: 'HAZIR! POLİSİ ARA butonuna bas!',
    fin1: 'Acil çağrı bağlandı... Polis ekipleri yukarıda!',
    fin2: 'POLİS: "KAPIYI KIRIN! İÇERİ!"',
    fin3: 'Canavar sese döndü — son şansın!',
    fin4: 'CYBERPUNK: "Eğil! Colt Python hazır!"',
    fin5: 'TEHDİT ETKİSİZ HALE GETİRİLDİ.',
    completeKicker: 'BÖLÜM 2 TAMAMLANDI',
    completeTitle: 'METRO İSTASYONU',
    completeSub: 'Cyberpunk ve polis ekiplerinin yardımıyla yeraltından sağ çıktın.',
    zonePlatform: 'Metro Peronu',
    zoneTrain: 'Metro Vagonu',
    zoneStairs: 'Çıkış Merdivenleri',
    zoneConcourse: 'Üst Sahanlık',
    statTime: 'Süre',
    statDiff: 'Zorluk',
    statBell: 'Zil Kullanımı',
    statCaught: 'Yakalama',
    replay: 'TEKRAR OYNA',
    menu: 'ANA MENÜ',
  },
  en: {
    loading: 'Loading Metro Station...',
    loadingModels: 'Preparing 3D models...',
    intro1: '02:47 AM · LAST SUBWAY TRAIN',
    intro2: 'POWER LOST — EMERGENCY BRAKE!',
    wakeupTitle: 'WOKE UP ON PLATFORM',
    wakeupSub: 'Search benches & train seats for phone, battery & bell.',
    npcDialog: "If you find my lost dog, I'll give you the battery.",
    npcThanks: "You found my dog! Here's the battery. Watch out!",
    npcWaiting: 'My dog is still somewhere in the station... Please bring it.',
    npcDone: "Call the police when you're ready! I've got your back.",
    talkBtn: 'Talk',
    giveDogBtn: 'Return Dog',
    takePhone: 'Take Phone',
    takeBat: 'Take Battery',
    takeDog: 'Take Puppy',
    takeBell: 'Take Hand Bell',
    hideLocker: 'Hide in Locker',
    unhideLocker: 'Exit Locker',
    exitLocked: 'LOCKED: Exit Door — Call police!',
    callPoliceBtn: 'CALL POLICE',
    bellBtn: 'BELL',
    bellFrozen: 'BELL RANG! MONSTER FROZEN FOR 15 SECONDS!',
    bellCooldown: 'Bell cooling down ({s}s)',
    gotPhone: 'Phone acquired! Now gather 2 batteries.',
    gotBat1: 'Battery found! (1/2) Talk to Cyberpunk for the second one.',
    gotBat2: '2nd Battery received! You can now call the police!',
    gotDog: 'Found the lost puppy! Return it to Cyberpunk at the far end.',
    gotBell: 'Yellow hand bell acquired! Press BELL to freeze the monster for 15s.',
    lockedToast: 'Exit door is locked! Collect the phone & 2 batteries to call police.',
    caughtToast: 'The monster caught you! Respawned on the platform.',
    objFindGear: 'Search benches/seats for phone, battery #1 & dog ({b}/2 bat).',
    objDeliverDog: 'Return the puppy to Cyberpunk at the north end!',
    objTalkNpc: 'Talk to Cyberpunk in the north corner for battery #2.',
    objCallPolice: 'READY! Press CALL POLICE!',
    fin1: 'Emergency call connected... Police arriving above!',
    fin2: 'POLICE: "BREACH THE DOOR! GO!"',
    fin3: 'It heard them — stay down!',
    fin4: 'CYBERPUNK: "Duck! Colt Python ready!"',
    fin5: 'THREAT NEUTRALIZED.',
    completeKicker: 'CHAPTER 2 COMPLETE',
    completeTitle: 'METRO STATION',
    completeSub: 'With Cyberpunk and the police raid, you escaped the underground.',
    zonePlatform: 'Metro Platform',
    zoneTrain: 'Metro Car',
    zoneStairs: 'Exit Stairs',
    zoneConcourse: 'Upper Concourse',
    statTime: 'Time',
    statDiff: 'Difficulty',
    statBell: 'Bell Rings',
    statCaught: 'Times Caught',
    replay: 'PLAY AGAIN',
    menu: 'MAIN MENU',
  },
};
