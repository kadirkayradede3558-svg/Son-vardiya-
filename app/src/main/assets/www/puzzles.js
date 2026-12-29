/**
 * SON VARDİYA: KARA KORİDOR
 * puzzles.js — 2× Büyük Hastane Haritası (25×19, 16 Normal Kapı),
 * Duvara Sıfır 8 Saklanma Noktası (4 Yatak Altı + 4 İçi Boş Metal Dolap),
 * Tüm Kanatlara Dağıtılmış 3 Kaçış Eşyası & 3 Fazlı Bulmaca
 */

import { tr } from './i18n.js';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Normal hastane kapı genişliği: 1.28m (hücre 4.0m -> iki yanda kalın pervaz duvar!)
export const DOOR_WIDTH = 1.28;
export const DOOR_HALF = DOOR_WIDTH * 0.5;
export const DOOR_WALL_THICK = 0.42;

export class PuzzleSystem {
  constructor(seed = Date.now(), cellSize = 3.5) {
    this.cellSize = cellSize;
    this.reset(seed, cellSize);
  }

  reset(seed = Date.now(), cellSize = this.cellSize) {
    this.cellSize = cellSize || 3.5;
    this.seed = seed >>> 0;
    const rng = createRng(this.seed);

    const names = ['A', 'B', 'C', 'D'];
    const labels = ['HAT-01 (Giriş)', 'HAT-02 (Radyoloji)', 'HAT-03 (Akustik)', 'HAT-04 (Çıkış)'];
    const order = [0, 1, 2, 3];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    this.breakerOrder = order;
    this.breakerLabels = names;
    this.breakerDesc = labels;
    this.breakerProgress = [];
    this.fuseInserted = false;
    this.breakerSolved = false;

    this.freqTargets = [
      22 + Math.floor(rng() * 20),
      48 + Math.floor(rng() * 20),
      74 + Math.floor(rng() * 18),
    ];
    this.freqValues = [15, 32, 60];
    this.acousticSolved = false;

    const d1 = 1 + Math.floor(rng() * 8);
    const d2 = Math.floor(rng() * 9);
    const d3 = 1 + Math.floor(rng() * 8);
    const d4 = Math.floor(rng() * 9);
    this.codePartA = `${d1}${d2}`;
    this.codePartB = `${d3}${d4}`;
    this.evacCode = `${this.codePartA}${this.codePartB}`;
    this.keypadInput = '';
    this.evacSolved = false;

    this.collectedNotes = new Set();
    this.collectedItems = new Set(); // 'item_fuse', 'item_card', 'item_key'
    this.collectedPickups = new Set();
    this.hasPistol = false;
    this.ammo = 0;
    this.medCount = 0;
    this.medsUsed = 0;

    const seqText = this.breakerOrder.map((idx) => names[idx]).join(' → ');
    const freqText = this.freqTargets.map((f, i) => `K${i + 1}: ${f} Hz`).join(' · ');

    const S = this.cellSize;
    const shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    // Güvenli ve denenmiş masa konumları havuzu (duvar/kapı/saklanma çakışması sıfır)
    const spawnPool = shuffle([
      { gx: 21.8, gz: 1.2, roomKey: 'rad', tr: 'Radyoloji 104', en: 'Radiology 104' },
      { gx: 3.6, gz: 12.2, roomKey: 'pharm', tr: 'Eczane 301', en: 'Pharmacy 301' },
      { gx: 1.8, gz: 17.2, roomKey: 'dark', tr: 'Depo 401', en: 'Storage 401' },
      { gx: 3.4, gz: 6.2, roomKey: 'morg', tr: 'Morg 201', en: 'Morgue 201' },
      { gx: 13.5, gz: 13.0, roomKey: 'icu', tr: 'Yoğun Bakım 302', en: 'ICU 302' },
      { gx: 12.0, gz: 7.0, roomKey: 'atr', tr: 'Resepsiyon 202', en: 'Reception 202' },
      { gx: 11.8, gz: 1.2, roomKey: 'arc', tr: 'Arşiv 103', en: 'Archive 103' },
      { gx: 10.5, gz: 17.2, roomKey: 'lab', tr: 'Akustik Lab 402', en: 'Acoustic Lab 402' },
      { gx: 18.8, gz: 17.2, roomKey: 'evac', tr: 'Tahliye 403', en: 'Evacuation 403' },
      { gx: 19.6, gz: 2.0, roomKey: 'rad', tr: 'Radyoloji 104', en: 'Radiology 104' },
      { gx: 5.8, gz: 12.2, roomKey: 'pharm', tr: 'Eczane 301', en: 'Pharmacy 301' },
      { gx: 13.8, gz: 1.2, roomKey: 'arc', tr: 'Arşiv 103', en: 'Archive 103' },
    ]);

    // 3 ana kaçış eşyasını farklı odalara rastgele dağıt (multiplayer seed ile birebir aynı!)
    const usedKeyRooms = new Set(['atr']); // Resepsiyon masasını ana eşyadan ayır
    const pickKeySpot = () => {
      const idx = spawnPool.findIndex((p) => !usedKeyRooms.has(p.roomKey));
      const spot = spawnPool.splice(idx >= 0 ? idx : 0, 1)[0];
      usedKeyRooms.add(spot.roomKey);
      return spot;
    };

    const fuseSpot = pickKeySpot();
    const cardSpot = pickKeySpot();
    const keySpot = pickKeySpot();

    this.itemRoomNames = {
      fuse: fuseSpot.tr,
      card: cardSpot.tr,
      key: keySpot.tr,
    };
    this.itemRoomNamesEn = {
      fuse: fuseSpot.en,
      card: cardSpot.en,
      key: keySpot.en,
    };

    // Kalan 9 güvenli masayı notlara, mermi kutularına ve enerji ilacına rastgele dağıt
    shuffle(spawnPool);
    const note2Spot = spawnPool.pop();
    const note3Spot = spawnPool.pop();
    const note4Spot = spawnPool.pop();
    const note5Spot = spawnPool.pop();
    const note6Spot = spawnPool.pop();
    const ammo1Spot = spawnPool.pop();
    const ammo2Spot = spawnPool.pop();
    const ammo3Spot = spawnPool.pop();
    const med1Spot = spawnPool.pop();

    this.notes = [
      {
        id: 'note_1',
        zone: 'Hasta Odası 101',
        chapter: 'BELGE 01',
        title: 'Uyanış Raporu',
        meta: '02:14 · Teknisyen #4',
        body:
          'Hastanede mahsur kaldın. Önce Güvenlik 102\'den tabancayı al.\n\n' +
          `Bu vardiyada eşya yerleri:\n• SİGORTA: ${fuseSpot.tr}\n• KART: ${cardSpot.tr}\n• ANAHTAR: ${keySpot.tr}\n\n` +
          'Tehlikede dolaplara veya yatakların altına saklan.',
        clue: `Sigorta: ${fuseSpot.tr} | Kart: ${cardSpot.tr} | Anahtar: ${keySpot.tr}`,
      },
      {
        id: 'note_2',
        zone: note2Spot.tr,
        chapter: 'BELGE 02',
        title: 'Trafo Şalter Sırası',
        meta: '01:40 · Elektrik Ekibi',
        body:
          'Trafo 303 ana panosunu şu sırayla aç:\n\n' +
          `KESİCİ: ${seqText}\n\n` +
          `Sigorta parçası bu kez ${fuseSpot.tr} odasında.`,
        clue: `Trafo 303: ${seqText}`,
      },
      {
        id: 'note_3',
        zone: note3Spot.tr,
        chapter: 'BELGE 03',
        title: 'Akustik Frekans',
        meta: '00:52 · Dr. Hale Karahan',
        body:
          'Akustik Lab 402 kilidini açan değerler:\n\n' +
          `${freqText}\n\n` +
          `Erişim kartı: ${cardSpot.tr}. Sessiz kal, koşma.`,
        clue: `Lab 402: ${freqText}`,
      },
      {
        id: 'note_4',
        zone: note4Spot.tr,
        chapter: 'BELGE 04',
        title: 'Tahliye Kodu (1/2)',
        meta: '01:58 · Vardiya Şefi',
        body:
          'Kağıt yırtılmış ama ilk iki rakam net:\n\n' +
          `İLK YARI: [ ${this.codePartA} _ _ ]\n\n` +
          'Son iki rakam diğer rapor kağıdında.',
        clue: `Kod ilk yarı: ${this.codePartA}__`,
      },
      {
        id: 'note_5',
        zone: note5Spot.tr,
        chapter: 'BELGE 05',
        title: 'Tahliye Kodu (2/2)',
        meta: '02:05 · Bilinmeyen',
        body:
          'Silah onu 30 saniye dondurur.\n\n' +
          `İKİNCİ YARI: [ _ _ ${this.codePartB} ]\n\n` +
          `Çıkış anahtarı ${keySpot.tr} odasında.`,
        clue: `Kod ikinci yarı: __${this.codePartB}`,
      },
      {
        id: 'note_6',
        zone: note6Spot.tr,
        chapter: 'BELGE 06',
        title: 'Son Tahliye Notu',
        meta: '02:11 · Acil Protokol',
        body:
          `Tam tahliye kodu: ${this.evacCode}\n` +
          `Şalter sırası: ${seqText}\n\n` +
          'Ana çıkış alarmı tetikler; Servis Hattı sessizdir.',
        clue: `Tam kod: ${this.evacCode} | ${seqText}`,
      },
    ];

    // 18 normal boyutlu (1.28m x 2.38m) hastane kapısı — hepsi duvar ortasındaki tek 0 hücresinde!
    this.doors = [
      // Üst Kat (r=3, axis:'x')
      { id: 'door_bed', gx: 2, gz: 3, axis: 'x', open: false, angle: 0, label: 'Hasta Odası 101 Kapısı', room: '101' },
      { id: 'door_sec', gx: 7, gz: 3, axis: 'x', open: false, angle: 0, label: 'Güvenlik 102 Kapısı', room: '102' },
      { id: 'door_arc', gx: 12, gz: 3, axis: 'x', open: false, angle: 0, label: 'Arşiv 103 Kapısı', room: '103' },
      { id: 'door_rad_w', gx: 19, gz: 3, axis: 'x', open: false, angle: 0, label: 'Radyoloji Batı Kapısı', room: '104' },
      { id: 'door_rad_e', gx: 22, gz: 3, axis: 'x', open: false, angle: 0, label: 'Radyoloji Doğu Kapısı', room: '104' },
      // Orta Atrium & Kanatlar (r=5, r=8, r=9)
      { id: 'door_atr_n', gx: 12, gz: 5, axis: 'x', open: false, angle: 0, label: 'Merkez Atrium Kuzey', room: '202' },
      { id: 'door_morg_w', gx: 2, gz: 8, axis: 'z', open: false, angle: 0, label: 'Morg Batı Kapısı', room: '201' },
      { id: 'door_morg_e', gx: 7, gz: 8, axis: 'z', open: false, angle: 0, label: 'Morg Doğu Kapısı', room: '201' },
      { id: 'door_amel_w', gx: 17, gz: 8, axis: 'z', open: false, angle: 0, label: 'Ameliyathane Batı', room: '203' },
      { id: 'door_amel_e', gx: 22, gz: 8, axis: 'z', open: false, angle: 0, label: 'Ameliyathane Doğu', room: '203' },
      { id: 'door_atr_s', gx: 12, gz: 9, axis: 'x', open: false, angle: 0, label: 'Merkez Atrium Güney', room: '202' },
      // Güney Kanat Odaları (r=14, axis:'x')
      { id: 'door_pharm', gx: 4, gz: 14, axis: 'x', open: false, angle: 0, label: 'Eczane 301 Kapısı', room: '301' },
      { id: 'door_icu', gx: 12, gz: 14, axis: 'x', open: false, angle: 0, label: 'Yoğun Bakım 302', room: '302' },
      { id: 'door_trafo', gx: 20, gz: 14, axis: 'x', open: false, angle: 0, label: 'Trafo / Sigorta 303', room: '303' },
      // En Alt Kat (r=16, axis:'x')
      { id: 'door_dark', gx: 2, gz: 16, axis: 'x', open: false, angle: 0, label: 'Karanlık Depo 401', room: '401' },
      { id: 'door_lab', gx: 12, gz: 16, axis: 'x', open: false, angle: 0, label: 'Akustik Lab 402', room: '402' },
      { id: 'door_evac', gx: 19, gz: 16, axis: 'x', open: false, angle: 0, label: 'Tahliye 403 Kapısı', room: '403' },
      { id: 'door_serv', gx: 22, gz: 16, axis: 'x', open: false, angle: 0, label: 'Servis Çıkışı 404', room: '404' },
    ].map((d) => ({ ...d, x: d.gx * S, z: d.gz * S }));

    /**
     * 8 SAKLANMA NOKTASI — HEPSİ DUVARA SIFIR (0.00m boşluk!),
     * Yatakların altı yüksek (0.64m), dolapların içi boş + önü panjurlu açık!
     */
    this.hidingSpots = [
      // 1) Hasta Odası 101 — Yatak (batı duvar x=2.0 yakınında, kuzey duvar z=2.0 dibinde)
      {
        id: 'hide_bed_101', type: 'bed', x: 1.0 * S - 0.85, z: 1.0 * S - 0.35, yaw: 0,
        hideX: 1.0 * S - 0.85, hideZ: 1.0 * S - 0.35, exitX: 1.0 * S + 0.85, exitZ: 1.0 * S + 0.15,
        lookYaw: -Math.PI * 0.5, radius: 2.75, label: 'Yatağın Altına Saklan',
      },
      // 2) Güvenlik 102 — Dolap (batı duvar c=5->x=22.0'a TAM SIFIR, doğuya bakar!)
      {
        id: 'hide_locker_sec', type: 'locker', x: 6.0 * S - 1.66, z: 1.5 * S, yaw: Math.PI * 0.5,
        hideX: 6.0 * S - 1.52, hideZ: 1.5 * S, exitX: 6.0 * S - 0.60, exitZ: 1.5 * S,
        lookYaw: -Math.PI * 0.5, radius: 2.75, label: 'Dolabın İçine Saklan',
      },
      // 3) Arşiv 103 — Dolap (doğu duvar c=16->x=62.0'a TAM SIFIR, batıya bakar!)
      {
        id: 'hide_locker_arc', type: 'locker', x: 15.0 * S + 1.66, z: 1.5 * S, yaw: -Math.PI * 0.5,
        hideX: 15.0 * S + 1.52, hideZ: 1.5 * S, exitX: 15.0 * S + 0.60, exitZ: 1.5 * S,
        lookYaw: Math.PI * 0.5, radius: 2.75, label: 'Dolabın İçine Saklan',
      },
      // 4) Radyoloji 104 — Yatak (kuzey-doğu oda içi)
      {
        id: 'hide_bed_rad', type: 'bed', x: 23.0 * S + 0.65, z: 1.0 * S - 0.30, yaw: 0,
        hideX: 23.0 * S + 0.65, hideZ: 1.0 * S - 0.30, exitX: 22.0 * S + 0.90, exitZ: 1.0 * S + 0.30,
        lookYaw: Math.PI * 0.5, radius: 2.75, label: 'Sedyenin Altına Saklan',
      },
      // 5) Morg 201 — Sedye/Yatak (kuzey duvar r=5->z=22.0 yakınında, güneye bakar!)
      {
        id: 'hide_bed_morg', type: 'bed', x: 5.0 * S, z: 6.0 * S - 0.70, yaw: Math.PI * 0.5,
        hideX: 5.0 * S, hideZ: 6.0 * S - 0.70, exitX: 5.0 * S, exitZ: 6.0 * S + 0.95,
        lookYaw: Math.PI, radius: 2.75, label: 'Sedyenin Altına Saklan',
      },
      // 6) Ameliyathane 203 — Dolap (doğu duvar c=22->x=86.0'a TAM SIFIR, batıya bakar!)
      {
        id: 'hide_locker_amel', type: 'locker', x: 21.0 * S + 1.66, z: 6.5 * S, yaw: -Math.PI * 0.5,
        hideX: 21.0 * S + 1.52, hideZ: 6.5 * S, exitX: 21.0 * S + 0.60, exitZ: 6.5 * S,
        lookYaw: Math.PI * 0.5, radius: 2.75, label: 'Dolabın İçine Saklan',
      },
      // 7) Yoğun Bakım 302 — Yatak (kuzey duvar r=11->z=46.0 yakınında)
      {
        id: 'hide_bed_icu', type: 'bed', x: 11.0 * S, z: 12.0 * S - 0.35, yaw: 0,
        hideX: 11.0 * S, hideZ: 12.0 * S - 0.35, exitX: 11.0 * S + 1.25, exitZ: 12.0 * S + 0.20,
        lookYaw: -Math.PI * 0.5, radius: 2.75, label: 'Yatağın Altına Saklan',
      },
      // 8) Akustik Lab 402 — Dolap (doğu duvar c=16->x=62.0'a TAM SIFIR, batıya bakar!)
      {
        id: 'hide_locker_lab', type: 'locker', x: 15.0 * S + 1.66, z: 17.0 * S, yaw: -Math.PI * 0.5,
        hideX: 15.0 * S + 1.52, hideZ: 17.0 * S, exitX: 15.0 * S + 0.60, exitZ: 17.0 * S,
        lookYaw: Math.PI * 0.5, radius: 2.75, label: 'Dolabın İçine Saklan',
      },
    ];

    // Açılır kapaklı ahşap eşya dolapları (içinden enerji ilacı veya mermi çıkar!)
    this.lootCabinets = [
      { id: 'cab_101', x: 3.55 * S, z: 0.5 * S + 0.34, yaw: 0, open: false, angle: 0, lootType: 'med', taken: false, label: 'Ahşap Dolap (Hasta Odası 101)' },
      { id: 'cab_103', x: 11.0 * S, z: 0.5 * S + 0.34, yaw: 0, open: false, angle: 0, lootType: 'med', taken: false, label: 'Ahşap Dolap (Arşiv 103)' },
      { id: 'cab_301', x: 2.5 * S + 0.34, z: 12.2 * S, yaw: Math.PI * 0.5, open: false, angle: 0, lootType: 'med', taken: false, label: 'Ecza Dolabı (Eczane 301)' },
      { id: 'cab_203', x: 18.0 * S + 0.34, z: 6.4 * S, yaw: Math.PI * 0.5, open: false, angle: 0, lootType: 'ammo', taken: false, label: 'Cerrahi Dolap (Ameliyathane 203)' },
    ];

    this.interactables = [
      // 6 A4 Not Kağıdı (note_1 sabit uyanış odasında, note_2..6 rastgele güvenli masalarda!)
      { id: 'note_1', type: 'note', x: 3.1 * S, y: 1.15, z: 1.25 * S, radius: 2.2, color: 0xf5a623, label: 'A4 Not 01: Uyanış' },
      { id: 'note_2', type: 'note', x: note2Spot.gx * S, y: 1.15, z: note2Spot.gz * S, radius: 2.2, color: 0xf5a623, label: 'A4 Not 02: Bakım Şeması' },
      { id: 'note_3', type: 'note', x: note3Spot.gx * S, y: 1.15, z: note3Spot.gz * S, radius: 2.2, color: 0xf5a623, label: 'A4 Not 03: Akustik Frekans' },
      { id: 'note_4', type: 'note', x: note4Spot.gx * S, y: 1.15, z: note4Spot.gz * S, radius: 2.2, color: 0xf5a623, label: 'A4 Not 04: Kod Parça 1' },
      { id: 'note_5', type: 'note', x: note5Spot.gx * S, y: 1.15, z: note5Spot.gz * S, radius: 2.2, color: 0xf5a623, label: 'A4 Not 05: Kod Parça 2' },
      { id: 'note_6', type: 'note', x: note6Spot.gx * S, y: 1.15, z: note6Spot.gz * S, radius: 2.2, color: 0xf5a623, label: 'A4 Not 06: Son Mesaj' },

      // Tabanca (Güvenlik 102'de sabit) + Rastgele 3 Mermi Kutusu
      { id: 'pickup_pistol', type: 'pistol', x: 7.2 * S, y: 1.18, z: 1.3 * S, radius: 2.35, color: 0xe63946, label: 'Tabanca Al (+3 Mermi)' },
      { id: 'ammo_1', type: 'ammo', x: ammo1Spot.gx * S, y: 1.12, z: ammo1Spot.gz * S, radius: 2.2, color: 0xffb703, label: 'Mermi Kutusu (+2)' },
      { id: 'ammo_2', type: 'ammo', x: ammo2Spot.gx * S, y: 1.12, z: ammo2Spot.gz * S, radius: 2.2, color: 0xffb703, label: 'Mermi Kutusu (+2)' },
      { id: 'ammo_3', type: 'ammo', x: ammo3Spot.gx * S, y: 1.12, z: ammo3Spot.gz * S, radius: 2.2, color: 0xffb703, label: 'Mermi Kutusu (+2)' },

      // Enerji / Adrenalin İlacı (rastgele güvenli masada)
      { id: 'med_desk_1', type: 'med', x: med1Spot.gx * S, y: 1.12, z: med1Spot.gz * S, radius: 2.2, color: 0x38ef7d, label: 'Enerji İlacı' },

      // 3 ZORUNLU KAÇIŞ EŞYASI — HER OYUNDA FARKLI 3 ODADA (seed ile eşlenik!)
      { id: 'item_fuse', type: 'item', x: fuseSpot.gx * S, y: 1.18, z: fuseSpot.gz * S, radius: 2.35, color: 0xffbe0b, label: 'SİGORTA Parçası' },
      { id: 'item_card', type: 'item', x: cardSpot.gx * S, y: 1.18, z: cardSpot.gz * S, radius: 2.35, color: 0x45e3d6, label: 'Erişim Kartı' },
      { id: 'item_key', type: 'item', x: keySpot.gx * S, y: 1.18, z: keySpot.gz * S, radius: 2.35, color: 0x5ee68a, label: 'ÇIKIŞ ANAHTARI' },

      // 3 Fazlı Bulmaca — DUVARLARA TAM SIFIR MONTE EDİLMİŞ!
      { id: 'puzzle_breaker', type: 'breaker', x: 20.0 * S, y: 1.4, z: 11.5 * S + 0.28, yaw: 0, radius: 2.6, color: 0xffc857, label: 'Sigorta Panosu (Faz 1)' }, // Trafo 303 kuzey duvar
      { id: 'puzzle_acoustic', type: 'acoustic', x: 12.0 * S, y: 1.38, z: 17.5 * S - 0.52, yaw: Math.PI, radius: 2.6, color: 0x45e3d6, label: 'Güvenlik Kilidi (Faz 2)' }, // Kontrol Lab 402 güney duvar
      { id: 'puzzle_keypad', type: 'keypad', x: 20.6 * S, y: 1.4, z: 16.5 * S + 0.24, yaw: 0, radius: 2.5, color: 0xff5247, label: 'Tahliye Kod Paneli (Faz 3)' }, // Tahliye 403 kuzey duvar

      // Çıkışlar — doğu ve batı duvarlara tam sıfır!
      { id: 'exit_main', type: 'exit_main', x: 23.5 * S - 0.14, y: 1.4, z: 17.0 * S, yaw: -Math.PI * 0.5, radius: 2.6, color: 0x5ee68a, label: 'Ana Çıkış Kapısı' },
      { id: 'exit_service', type: 'exit_service', x: 17.5 * S + 0.14, y: 1.35, z: 17.0 * S, yaw: Math.PI * 0.5, radius: 2.5, color: 0x45e3d6, label: 'Servis Hattı (Sessiz)' },
    ];
  }

  getPhaseCount() {
    return (this.breakerSolved ? 1 : 0) + (this.acousticSolved ? 1 : 0) + (this.evacSolved ? 1 : 0);
  }

  getItemCount() { return this.collectedItems.size; }
  canEscape() { return this.evacSolved && this.collectedItems.has('item_key'); }

  getNote(id) { return this.notes.find((n) => n.id === id) || null; }
  collectNote(id) { const n = this.getNote(id); if (!n) return null; this.collectedNotes.add(id); return n; }
  getCollectedNotes() { return this.notes.filter((n) => this.collectedNotes.has(n.id)); }

  getObjectiveText(lang = 'tr') {
    const rooms = lang === 'en' ? this.itemRoomNamesEn : this.itemRoomNames;
    if (!this.hasPistol) return tr(lang, 'objectives.pistol');
    if (!this.collectedItems.has('item_fuse')) {
      return lang === 'en'
        ? `Find FUSE (${rooms?.fuse || 'Radiology 104'})`
        : `SİGORTA parçasını bul (${rooms?.fuse || 'Radyoloji 104'})`;
    }
    if (!this.breakerSolved) return tr(lang, 'objectives.breaker');
    if (!this.collectedItems.has('item_card')) {
      return lang === 'en'
        ? `Find KEYCARD (${rooms?.card || 'Pharmacy 301'})`
        : `ERİŞİM KARTI bul (${rooms?.card || 'Eczane 301'})`;
    }
    if (!this.acousticSolved) return tr(lang, 'objectives.acoustic');
    if (!this.collectedItems.has('item_key')) {
      return lang === 'en'
        ? `Find EXIT KEY (${rooms?.key || 'Storage 401'})`
        : `ÇIKIŞ ANAHTARI bul (${rooms?.key || 'Depo 401'})`;
    }
    if (!this.evacSolved) return tr(lang, 'objectives.keypad');
    return tr(lang, 'objectives.escape');
  }

  updateDoors(dt) {
    const kDoor = 1 - Math.exp(-dt * 9.5);
    const kCab = 1 - Math.exp(-dt * 8.2);
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const target = d.open ? Math.PI * 0.52 : 0;
      d.angle += (target - d.angle) * kDoor;
    }
    if (this.lootCabinets) {
      for (let i = 0; i < this.lootCabinets.length; i++) {
        const c = this.lootCabinets[i];
        const target = c.open ? Math.PI * 0.56 : 0;
        c.angle += (target - c.angle) * kCab;
      }
    }
  }

  /**
   * Normal boyutlu kapı pervazı ve kanat çarpışması (0.04m ekstra bindirme — sıfır ışık sızıntısı!)
   */
  isDoorBlocking(wx, wz, r = 0.40) {
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const closed = !d.open && d.angle < 0.55;
      if (d.axis === 'x') {
        if (Math.abs(wz - d.z) < r + DOOR_WALL_THICK * 0.5 && Math.abs(wx - d.x) < 2.02) {
          const offset = Math.abs(wx - d.x);
          if (offset >= DOOR_HALF - 0.04) return true;
          if (closed) return true;
        }
      } else {
        if (Math.abs(wx - d.x) < r + DOOR_WALL_THICK * 0.5 && Math.abs(wz - d.z) < 2.02) {
          const offset = Math.abs(wz - d.z);
          if (offset >= DOOR_HALF - 0.04) return true;
          if (closed) return true;
        }
      }
    }
    return false;
  }

  isClosedDoorPanelOnly(wx, wz, r = 0.14) {
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      if (d.open || d.angle > 0.55) continue;
      if (d.axis === 'x') {
        if (Math.abs(wx - d.x) < DOOR_HALF && Math.abs(wz - d.z) < r + 0.12) return true;
      } else {
        if (Math.abs(wz - d.z) < DOOR_HALF && Math.abs(wx - d.x) < r + 0.12) return true;
      }
    }
    return false;
  }

  /**
   * Katı eşya çarpışma kontrolü: masalar, variller, dolaplar, resepsiyon, sedye ve panoların içinden geçilmez!
   */
  isPropBlocking(wx, wz, r = 0.34, extraProps = null) {
    // 1) Bulmaca kabinleri / konsollar / masalar
    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      if (it.type === 'breaker') {
        if (Math.abs(wx - it.x) < 0.85 + r && Math.abs(wz - it.z) < 0.36 + r) return true;
      } else if (it.type === 'acoustic') {
        if (Math.abs(wx - it.x) < 0.82 + r && Math.abs(wz - it.z) < 0.52 + r) return true;
      } else if (it.type === 'keypad') {
        if (Math.abs(wx - it.x) < 0.45 + r && Math.abs(wz - it.z) < 0.24 + r) return true;
      } else if (it.type === 'pistol' || it.type === 'ammo' || it.type === 'item' || it.type === 'note' || it.type === 'med') {
        // Masaların / sehpaların içine girilmez
        if (Math.abs(wx - it.x) < 0.42 + r && Math.abs(wz - it.z) < 0.32 + r) return true;
      }
    }
    // 2) Açılır kapaklı ahşap dolaplar
    if (this.lootCabinets) {
      for (let i = 0; i < this.lootCabinets.length; i++) {
        const c = this.lootCabinets[i];
        if (Math.hypot(wx - c.x, wz - c.z) < 0.36 + r) return true;
      }
    }
    // 3) Yatak ve saklanma dolabı dış sınırları
    for (let i = 0; i < this.hidingSpots.length; i++) {
      const h = this.hidingSpots[i];
      if (h.type === 'locker') {
        if (Math.hypot(wx - h.x, wz - h.z) < 0.38 + r) return true;
      } else {
        const c = Math.cos(-h.yaw), s = Math.sin(-h.yaw);
        const dx = wx - h.x, dz = wz - h.z;
        const lx = dx * c + dz * s;
        const lz = -dx * s + dz * c;
        if (Math.abs(lx) < 0.58 + r && Math.abs(lz) < 0.96 + r) return true;
      }
    }
    // 4) Dekoratif katı hastane eşyaları (varil, sehpa, raf, koltuk, ameliyat masası, resepsiyon)
    if (extraProps) {
      for (let i = 0; i < extraProps.length; i++) {
        const p = extraProps[i];
        if (p.type === 'extinguisher') continue;
        if (p.type === 'barrel' || p.type === 'table') {
          if (Math.hypot(wx - p.x, wz - p.z) < (p.r || 0.30) + r * 0.78) return true;
        } else if (p.type === 'reception') {
          if (Math.abs(wx - p.x) < 1.38 + r * 0.7 && Math.abs(wz - p.z) < 0.44 + r * 0.7) return true;
        } else if (p.type === 'bench') {
          if (Math.abs(wx - p.x) < 0.76 + r * 0.65 && Math.abs(wz - p.z) < 0.28 + r * 0.65) return true;
        } else if (p.type === 'optable' || p.type === 'stretcher') {
          if (Math.abs(wx - p.x) < 0.92 + r * 0.65 && Math.abs(wz - p.z) < 0.44 + r * 0.65) return true;
        } else if (p.type === 'crate' || p.type === 'medcart') {
          if (Math.hypot(wx - p.x, wz - p.z) < 0.36 + r * 0.72) return true;
        } else if (p.type === 'shelf') {
          if (Math.abs(wx - p.x) < 0.56 + r * 0.62 && Math.abs(wz - p.z) < 0.28 + r * 0.62) return true;
        } else if (p.type === 'ward_cabinet') {
          if (Math.hypot(wx - p.x, wz - p.z) < 0.34 + r * 0.65) return true;
        } else if (p.type === 'sink') {
          if (Math.hypot(wx - p.x, wz - p.z) < 0.26 + r * 0.60) return true;
        } else if (p.type === 'draped_bed') {
          if (Math.abs(wx - p.x) < 0.76 + r * 0.58 && Math.abs(wz - p.z) < 0.38 + r * 0.58) return true;
        }
      }
    }
    return false;
  }

  toggleDoor(id) {
    const d = this.doors.find((x) => x.id === id);
    if (!d) return null;
    d.open = !d.open;
    return d;
  }

  toggleCabinet(id) {
    if (!this.lootCabinets) return null;
    const c = this.lootCabinets.find((x) => x.id === id);
    if (!c) return null;
    c.open = !c.open;
    return c;
  }

  takeCabinetLoot(id) {
    if (!this.lootCabinets) return null;
    const c = this.lootCabinets.find((x) => x.id === id);
    if (!c || !c.open || c.taken) return null;
    c.taken = true;
    if (c.lootType === 'med') {
      this.medCount = Math.min(5, this.medCount + 1);
      return 'med';
    }
    if (c.lootType === 'ammo') {
      this.ammo = Math.min(12, this.ammo + 2);
      return 'ammo';
    }
    return null;
  }

  useMedicine() {
    if (this.medCount <= 0) return false;
    this.medCount -= 1;
    this.medsUsed += 1;
    return true;
  }

  collectItem(id) { this.collectedItems.add(id); }

  collectPickup(item) {
    if (this.collectedPickups.has(item.id)) return false;
    this.collectedPickups.add(item.id);
    if (item.type === 'pistol') {
      this.hasPistol = true;
      this.ammo = Math.min(12, this.ammo + 3);
    } else if (item.type === 'ammo') {
      this.ammo = Math.min(12, this.ammo + 2);
    } else if (item.type === 'med') {
      this.medCount = Math.min(5, this.medCount + 1);
    }
    return true;
  }

  pressBreaker(index) {
    if (this.breakerSolved) return { status: 'already' };
    const expected = this.breakerOrder[this.breakerProgress.length];
    if (index === expected) {
      this.breakerProgress.push(index);
      if (this.breakerProgress.length === this.breakerOrder.length) {
        this.breakerSolved = true;
        return { status: 'solved', progress: [...this.breakerProgress] };
      }
      return { status: 'step', progress: [...this.breakerProgress] };
    }
    this.breakerProgress = [];
    return { status: 'error', progress: [] };
  }

  setFrequency(dialIndex, value) {
    if (this.acousticSolved) return this.getAcousticReadout();
    this.freqValues[dialIndex] = Math.max(10, Math.min(99, Math.round(value)));
    return this.getAcousticReadout();
  }

  getAcousticReadout() {
    const diffs = this.freqValues.map((v, i) => Math.abs(v - this.freqTargets[i]));
    const aligned = diffs.map((d) => d <= 2);
    const totalError = diffs.reduce((acc, d) => acc + d, 0);
    return {
      values: [...this.freqValues],
      aligned,
      resonance: Math.max(0, Math.min(1, 1 - totalError / 90)),
      allAligned: aligned.every(Boolean),
    };
  }

  confirmAcoustic() {
    const r = this.getAcousticReadout();
    if (r.allAligned) { this.acousticSolved = true; return { status: 'solved' }; }
    return { status: 'error' };
  }

  appendKeypad(digit) {
    if (this.evacSolved) return { status: 'already', code: this.evacCode };
    if (digit === 'C') { this.keypadInput = ''; return { status: 'input', code: '' }; }
    if (this.keypadInput.length >= 4) return { status: 'input', code: this.keypadInput };
    this.keypadInput += String(digit);
    return { status: 'input', code: this.keypadInput };
  }

  submitKeypad() {
    if (this.evacSolved) return { status: 'already' };
    if (this.keypadInput === this.evacCode) { this.evacSolved = true; return { status: 'solved' }; }
    this.keypadInput = '';
    return { status: 'error' };
  }

  exportSharedState() {
    return {
      doorsOpen: this.doors.filter((d) => d.open).map((d) => d.id),
      collectedItems: Array.from(this.collectedItems),
      collectedNotes: Array.from(this.collectedNotes),
      fuseInserted: Boolean(this.fuseInserted),
      breakerSolved: this.breakerSolved,
      acousticSolved: this.acousticSolved,
      evacSolved: this.evacSolved,
    };
  }

  applySharedState(data) {
    if (!data) return;
    if (Array.isArray(data.doorsOpen)) {
      const openSet = new Set(data.doorsOpen);
      for (let i = 0; i < this.doors.length; i++) {
        this.doors[i].open = openSet.has(this.doors[i].id);
      }
    }
    if (Array.isArray(data.collectedItems)) {
      for (const id of data.collectedItems) this.collectedItems.add(id);
    }
    if (Array.isArray(data.collectedNotes)) {
      for (const id of data.collectedNotes) this.collectedNotes.add(id);
    }
    if (data.fuseInserted) this.fuseInserted = true;
    if (data.breakerSolved) { this.breakerSolved = true; this.fuseInserted = true; }
    if (data.acousticSolved) this.acousticSolved = true;
    if (data.evacSolved) this.evacSolved = true;
  }

  findNearestInteractable(px, pz, currentlyHiding = null, lang = 'tr') {
    if (currentlyHiding) {
      return {
        id: currentlyHiding.id,
        type: 'unhide',
        spotType: currentlyHiding.type,
        x: currentlyHiding.x,
        z: currentlyHiding.z,
        dist: 0,
        locked: false,
        label: currentlyHiding.type === 'bed' ? tr(lang, 'interact.unhideBed') : tr(lang, 'interact.unhideLocker'),
      };
    }

    let best = null;
    let bestDist = Infinity;

    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const dist = Math.hypot(d.x - px, d.z - pz);
      if (dist <= 2.65 && dist < bestDist) {
        best = {
          id: d.id, type: 'door', x: d.x, z: d.z, dist,
          label: `${d.open ? tr(lang, 'interact.closeDoor') : tr(lang, 'interact.openDoor')}: ${d.label}`,
          locked: false,
        };
        bestDist = dist;
      }
    }

    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      if ((it.type === 'pistol' || it.type === 'ammo' || it.type === 'med') && this.collectedPickups.has(it.id)) continue;
      if (it.type === 'item' && this.collectedItems.has(it.id)) continue;
      if (it.type === 'breaker' && this.breakerSolved) continue;
      if (it.type === 'acoustic' && this.acousticSolved) continue;
      if (it.type === 'keypad' && this.evacSolved) continue;
      const dist = Math.hypot(it.x - px, it.z - pz);
      if (dist <= it.radius && dist < bestDist) {
        let locked = false;
        let needsFuseInsert = false;
        let label = it.label;
        if (it.type === 'pistol') label = tr(lang, 'interact.pistol');
        else if (it.type === 'ammo') label = tr(lang, 'interact.ammo');
        else if (it.type === 'med') label = tr(lang, 'interact.med');
        else if (it.type === 'item') label = tr(lang, `interact.${it.id}`);
        else if (it.type === 'breaker') {
          if (!this.collectedItems.has('item_fuse')) {
            locked = true; label = tr(lang, 'interact.lockFuse');
          } else if (!this.fuseInserted) {
            needsFuseInsert = true; label = tr(lang, 'interact.placeFuse');
          } else {
            label = tr(lang, 'interact.breaker');
          }
        } else if (it.type === 'acoustic') {
          if (!this.collectedItems.has('item_card')) {
            locked = true; label = tr(lang, 'interact.lockCard');
          } else label = tr(lang, 'interact.acoustic');
        } else if (it.type === 'keypad') label = tr(lang, 'interact.keypad');
        else if (it.type === 'exit_main' || it.type === 'exit_service') {
          if (!this.canEscape()) {
            locked = true;
            const needKey = !this.collectedItems.has('item_key');
            const needCode = !this.evacSolved;
            if (lang === 'en') {
              label = needKey && needCode
                ? 'LOCKED: Exit Key + Evac Code required'
                : needKey ? 'LOCKED: Exit Key required' : 'LOCKED: Evac Keypad code required';
            } else {
              label = needKey && needCode
                ? 'KİLİTLİ: Çıkış Anahtarı + Tahliye Kodu gerekli'
                : needKey ? 'KİLİTLİ: Çıkış Anahtarı gerekli' : 'KİLİTLİ: Tahliye Kodunu gir';
            }
          } else label = tr(lang, `interact.${it.type}`);
        }
        best = { ...it, dist, locked, needsFuseInsert, label };
        bestDist = dist;
      }
    }

    if (this.lootCabinets) {
      for (let i = 0; i < this.lootCabinets.length; i++) {
        const c = this.lootCabinets[i];
        const dist = Math.hypot(c.x - px, c.z - pz);
        if (dist <= 2.55 && dist < bestDist) {
          if (!c.open) {
            best = { id: c.id, type: 'cabinet_open', x: c.x, z: c.z, dist, locked: false, label: tr(lang, 'interact.openCabinet') };
          } else if (!c.taken) {
            const lootLbl = c.lootType === 'med' ? tr(lang, 'interact.takeMed') : tr(lang, 'interact.takeAmmo');
            best = { id: c.id, type: 'cabinet_loot', x: c.x, z: c.z, dist, locked: false, label: lootLbl };
          } else {
            best = { id: c.id, type: 'cabinet_open', x: c.x, z: c.z, dist, locked: false, label: tr(lang, 'interact.closeCabinet') };
          }
          bestDist = dist;
        }
      }
    }

    for (let i = 0; i < this.hidingSpots.length; i++) {
      const h = this.hidingSpots[i];
      const dist = Math.hypot(h.x - px, h.z - pz);
      if (dist <= h.radius && dist < bestDist) {
        const lbl = h.type === 'locker'
          ? tr(lang, 'interact.hideLocker')
          : (h.id === 'hide_bed_rad' || h.id === 'hide_bed_morg'
            ? tr(lang, 'interact.hideBedStretcher')
            : tr(lang, 'interact.hideBed'));
        best = {
          id: h.id,
          type: 'hide',
          spotType: h.type,
          spotRef: h,
          x: h.x,
          z: h.z,
          dist,
          locked: false,
          label: lbl,
        };
        bestDist = dist;
      }
    }

    return best;
  }
}
