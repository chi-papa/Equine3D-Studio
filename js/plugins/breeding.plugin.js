さ(function (global) {
  'use strict';

  function clamp(v, mn, mx) { return v < mn ? mn : (v > mx ? mx : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gauss(rng) {
    var u1 = Math.max(1e-12, rng());
    var u2 = rng();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  function hashStr(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  var STAT_KEYS = ['speed', 'stamina', 'power', 'accel', 'guts'];
  var PERSONALITY_AXES = ['courage', 'calm', 'curiosity', 'affection', 'spirit', 'docility'];
  var AXIS_LABELS = {
    courage: '気の強さ',
    calm: '落ち着き',
    curiosity: '好奇心',
    affection: '人懐っこさ',
    spirit: '闘争心',
    docility: '素直さ'
  };

  var REGISTRY = {
    ptags: new Map(),
    likePools: {
      touch: ['brush', 'neck_scratch', 'nose_stroke', 'mane_comb', 'forelock_stroke', 'pat'],
      food:  ['carrot', 'apple', 'sugar', 'fresh_hay', 'oat_mash'],
      sound: ['dryer', 'thunder', 'bell', 'clipper', 'shout'],
      thing: ['rain', 'water', 'brush_rough', 'bucket', 'wind_strong']
    },
    nicksPairs: [['SS', 'ND'], ['ND', 'MP'], ['SS', 'MP'], ['RT', 'ND'], ['HH', 'SS'], ['MP', 'RT']]
  };

  var PTAG_LIST = [
    { id: 'glutton',           name: '食いしん坊',           axisRange: null, conflicts: ['picky'], forces: {} },
    { id: 'water_averse',      name: '水が苦手',             axisRange: null, conflicts: ['rain_strong'], forces: { set: { 'dislikes.thing': 'water' } } },
    { id: 'sound_sensitive',   name: '音に敏感',             axisRange: null, conflicts: [], forces: {} },
    { id: 'carrot_lover',      name: '人参好き',             axisRange: null, conflicts: ['picky'], forces: { set: { 'likes.food': 'carrot' } } },
    { id: 'sleepyhead',        name: '寝坊助',               axisRange: null, conflicts: [], forces: {} },
    { id: 'wind_lover',        name: '風が好き',             axisRange: null, conflicts: [], forces: {} },
    { id: 'brush_lover',       name: 'ブラッシング好き',     axisRange: null, conflicts: ['hoof_refuse'], forces: { set: { 'likes.touch': 'brush' } } },
    { id: 'other_horse_aware', name: '他馬を気にする',       axisRange: null, conflicts: [], forces: {} },
    { id: 'rain_strong',       name: '雨に強い',             axisRange: null, conflicts: ['water_averse'], forces: { forbid: { 'dislikes.thing': 'rain' } } },
    { id: 'lead_lover',        name: '先頭が好き',           axisRange: { spirit: [50, 100] }, conflicts: ['crowd_hater', 'sora'], forces: {} },
    { id: 'crowd_hater',       name: '馬込みを嫌う',         axisRange: { courage: [3, 65] }, conflicts: ['lead_lover'], forces: {} },
    { id: 'moody',             name: '気分屋',               axisRange: { calm: [3, 70] }, conflicts: ['serious'], forces: {} },
    { id: 'lonely',            name: '寂しがり',             axisRange: { affection: [45, 100] }, conflicts: [], forces: {} },
    { id: 'picky',             name: '偏食',                 axisRange: null, conflicts: ['glutton', 'carrot_lover'], forces: {} },
    { id: 'showy',             name: '目立ちたがり',         axisRange: { courage: [45, 100] }, conflicts: ['newplace_freeze'], forces: {} },
    { id: 'newplace_freeze',   name: '初めての場所で固まる', axisRange: { courage: [3, 60] }, conflicts: ['showy'], forces: {} },
    { id: 'sky_watcher',       name: '空を気にする',         axisRange: { curiosity: [45, 100] }, conflicts: [], forces: {} },
    { id: 'hoof_refuse',       name: '蹄を触らせない',       axisRange: null, conflicts: ['brush_lover'], forces: {} },
    { id: 'serious',           name: '真面目',               axisRange: { docility: [45, 100] }, conflicts: ['moody', 'irregular', 'sora'], forces: {} },
    { id: 'irregular',         name: 'ムラ駆け',             axisRange: null, conflicts: ['serious'], forces: {} },
    { id: 'sora',              name: 'ソラを使う',           axisRange: { spirit: [3, 60] }, conflicts: ['serious', 'lead_lover'], forces: {} }
  ];
  for (var pt = 0; pt < PTAG_LIST.length; pt++) REGISTRY.ptags.set(PTAG_LIST[pt].id, PTAG_LIST[pt]);

  function applyTagForcesAndGuard(tags, likes, dislikes, rng) {
    for (var i = 0; i < tags.length; i++) {
      var def = REGISTRY.ptags.get(tags[i]);
      if (!def || !def.forces) continue;
      if (def.forces.set) {
        var sk = Object.keys(def.forces.set);
        for (var j = 0; j < sk.length; j++) {
          var parts = sk[j].split('.');
          if (parts[0] === 'likes') likes[parts[1]] = def.forces.set[sk[j]];
          if (parts[0] === 'dislikes') dislikes[parts[1]] = def.forces.set[sk[j]];
        }
      }
      if (def.forces.forbid) {
        var fk = Object.keys(def.forces.forbid);
        for (var k = 0; k < fk.length; k++) {
          var fp = fk[k].split('.');
          var forbidVal = def.forces.forbid[fk[k]];
          if (fp[0] === 'dislikes' && dislikes[fp[1]] === forbidVal) {
            var pool = REGISTRY.likePools[fp[1]];
            var alts = pool.filter(function (x) { return x !== forbidVal; });
            dislikes[fp[1]] = alts[Math.floor(rng() * alts.length)];
          }
        }
      }
    }
    if (likes.touch === 'brush' && dislikes.thing === 'brush_rough') {
      dislikes.thing = 'bucket';
    }
  }

  function buildPersonality(seed, axesArr, tags, fullyDiscovered) {
    var rng = mulberry32(seed >>> 0);
    var axes = {};
    for (var i = 0; i < PERSONALITY_AXES.length; i++) {
      axes[PERSONALITY_AXES[i]] = axesArr ? axesArr[i] : Math.round(clamp(50 + gauss(rng) * 16, 12, 92));
    }
    var chosenTags = tags ? tags.slice() : [];
    if (!tags) {
      var all = Array.from(REGISTRY.ptags.keys());
      var targetCnt = rng() < 0.2 ? 0 : (rng() < 0.65 ? 1 : 2);
      for (var tries = 0; tries < 10 && chosenTags.length < targetCnt; tries++) {
        var tid = all[Math.floor(rng() * all.length)];
        if (chosenTags.indexOf(tid) !== -1) continue;
        var def = REGISTRY.ptags.get(tid);
        var ok = true;
        if (def.axisRange) {
          var rks = Object.keys(def.axisRange);
          for (var r = 0; r < rks.length; r++) {
            var b = def.axisRange[rks[r]];
            if (axes[rks[r]] < b[0] || axes[rks[r]] > b[1]) ok = false;
          }
        }
        for (var c = 0; c < chosenTags.length; c++) {
          var cDef = REGISTRY.ptags.get(chosenTags[c]);
          if (def.conflicts.indexOf(chosenTags[c]) !== -1 || (cDef && cDef.conflicts.indexOf(tid) !== -1)) ok = false;
        }
        if (ok) chosenTags.push(tid);
      }
    }
    var likes = {
      touch: REGISTRY.likePools.touch[Math.floor(rng() * REGISTRY.likePools.touch.length)],
      food:  REGISTRY.likePools.food[Math.floor(rng() * REGISTRY.likePools.food.length)]
    };
    var dislikes = {
      sound: REGISTRY.likePools.sound[Math.floor(rng() * REGISTRY.likePools.sound.length)],
      thing: REGISTRY.likePools.thing[Math.floor(rng() * REGISTRY.likePools.thing.length)]
    };
    applyTagForcesAndGuard(chosenTags, likes, dislikes, rng);
    var moodBase = Math.round(clamp(50 + (axes.calm - 50) * 0.3 + (axes.docility - 50) * 0.2, 30, 70));
    var moodSwing = Math.round(clamp(6 + (50 - axes.calm) * 0.1 + (chosenTags.indexOf('moody') !== -1 ? 6 : 0), 3, 20));
    return {
      axes: axes,
      tags: chosenTags,
      likes: likes,
      dislikes: dislikes,
      discovered: fullyDiscovered ? {
        axes: PERSONALITY_AXES.slice(),
        likes: ['touch', 'food'],
        dislikes: ['sound', 'thing'],
        tags: chosenTags.slice()
      } : { axes: [], likes: [], dislikes: [], tags: [] },
      moodBase: moodBase,
      moodSwing: moodSwing,
      plasticity: fullyDiscovered ? 0.2 : 1.0
    };
  }

  var LINES = ['SS', 'ND', 'MP', 'RT', 'HH'];
  var APTITUDES = ['芝・短距離', '芝・マイル', '芝・中距離', '芝・長距離', 'ダート・マイル', 'ダート・中距離', '芝/ダート万能'];
  var MARE_NAMES = [
    'サクラフローラ', 'ホシゾラノユメ', 'キンツギヒメ', 'ミストベール', 'サクラフブキ',
    'ミケランジェラ', 'クリムゾンハート', 'ノーブルシオン', 'ルナティック', 'アンバーブリーズ',
    'ヴェールアリア', 'シルヴァーナ', 'コハクノカゼ', 'スズランミライ', 'アオイトリ',
    'カトレアソング', 'トワイライト', 'ハルカゼノオト', 'クレナイノツキ', 'リリィホワイト',
    'オリオンレディ', 'メープルリーフ', 'セレスティア', 'アヤメノマイ', 'スノードロップ',
    'エメラルドアイ', 'ピーチブロッサム', 'サンセットローズ', 'モモイロクモ', 'アカネゾラ'
  ];
  var STALLION_NAMES = [
    'ヴェロシティ', 'ギャラクシーノヴァ', 'キンツギオー', 'ゼブラストライク', 'スプラッシュアート',
    'ロングハーバー', 'ブラックグレイン', 'スロウブルーム', 'ミスティクロウ', 'アークライト',
    'ストームバレット', 'グランミラージュ', 'ダスクホライズン', 'オールドレター', 'タイガーブリンドル',
    'サクラダイオー', 'クロフネノカゼ', 'サンダーボルト', 'ゴールドクレスト', 'ナイトウォーカー',
    'ロイヤルブルー', 'ディープフォレスト', 'ブレイズランナー', 'シルバーアロー', 'ワイルドハーツ',
    'フェニックスウィング', 'アイアンウィル', 'スターダストキング', 'クリスタルガイザー', 'ラストエンペラー'
  ];

  function createInitialRosters() {
    var Coats = global.EquineCoats;
    var mares = [];
    var stallions = [];

    var sigMares = [
      { coat: 'chestnut', pattern: 'sakura',   blaze: 2, socks: [1, 1, 2, 0], axes: [48, 70, 60, 80, 40, 78], tags: ['brush_lover', 'lonely'] },
      { coat: 'indigo',   pattern: 'galaxy',   blaze: 1, socks: [0, 0, 1, 1], axes: [58, 76, 82, 62, 54, 72], tags: ['sky_watcher', 'wind_lover'] },
      { coat: 'black',    pattern: 'kintsugi', blaze: 0, socks: [0, 0, 0, 0], axes: [78, 66, 48, 42, 86, 62], tags: ['serious', 'showy'] },
      { coat: 'gray',     pattern: 'dapple',   blaze: 1, socks: [0, 1, 0, 1], axes: [35, 60, 75, 66, 38, 64], tags: ['newplace_freeze', 'sleepyhead'] },
      { coat: 'white',    pattern: 'sakura',   blaze: 0, socks: [0, 0, 0, 0], axes: [52, 82, 64, 88, 46, 84], tags: ['carrot_lover', 'brush_lover'] },
      { coat: 'white',    pattern: 'calico',   blaze: 2, socks: [2, 1, 2, 1], axes: [64, 48, 74, 70, 68, 52], tags: ['glutton', 'other_horse_aware'] }
    ];

    for (var i = 0; i < 30; i++) {
      var rng = mulberry32(1000 + i * 97);
      var sig = sigMares[i] || null;
      var coat = sig ? sig.coat : Coats.COAT_IDS[Math.floor(rng() * Coats.COAT_IDS.length)];
      var pattern = sig ? sig.pattern : (rng() < 0.45 ? 'solid' : Coats.PATTERN_IDS[Math.floor(rng() * Coats.PATTERN_IDS.length)]);
      var stats_cap = {};
      for (var k = 0; k < STAT_KEYS.length; k++) {
        stats_cap[STAT_KEYS[k]] = Math.round(clamp(68 + gauss(rng) * 10, 52, 92));
      }
      mares.push({
        id: 'm' + (i + 1),
        name: MARE_NAMES[i],
        age: 4 + Math.floor(rng() * 7),
        coat: coat,
        pattern: pattern,
        blaze: sig ? sig.blaze : Math.floor(rng() * 4),
        socks: sig ? sig.socks : [Math.floor(rng() * 3), Math.floor(rng() * 3), Math.floor(rng() * 3), Math.floor(rng() * 3)],
        muscleLevel: Number(clamp(0.45 + gauss(rng) * 0.12, 0.28, 0.78).toFixed(2)),
        aptitude: APTITUDES[Math.floor(rng() * APTITUDES.length)],
        sireLine: LINES[i % LINES.length],
        damSireLine: LINES[(i + 2) % LINES.length],
        stats_cap: stats_cap,
        personality: buildPersonality(2000 + i * 131, sig ? sig.axes : null, sig ? sig.tags : null, true),
        homebred: false,
        pregnant: false,
        pairedStallionId: null,
        pairedStallionName: null
      });
    }

    var sigStallions = [
      { coat: 'bay',      pattern: 'solid',    fee: 350, annual: 4, career: 18, axes: [62, 48, 40, 45, 70, 52], tags: ['lead_lover'] },
      { coat: 'indigo',   pattern: 'galaxy',   fee: 480, annual: 3, career: 12, axes: [70, 68, 84, 58, 76, 66], tags: ['sky_watcher', 'showy'] },
      { coat: 'black',    pattern: 'kintsugi', fee: 550, annual: 2, career: 10, axes: [84, 78, 52, 46, 90, 64], tags: ['serious', 'rain_strong'] },
      { coat: 'white',    pattern: 'zebra',    fee: 320, annual: 3, career: 14, axes: [76, 34, 62, 38, 84, 42], tags: ['irregular', 'lead_lover'] },
      { coat: 'palomino', pattern: 'splatter', fee: 360, annual: 3, career: 14, axes: [60, 44, 88, 72, 62, 48], tags: ['moody', 'wind_lover'] }
    ];

    for (var j = 0; j < 30; j++) {
      var sRng = mulberry32(5000 + j * 113);
      var sSig = sigStallions[j] || null;
      var sCoat = sSig ? sSig.coat : Coats.COAT_IDS[Math.floor(sRng() * Coats.COAT_IDS.length)];
      var sPat = sSig ? sSig.pattern : (sRng() < 0.40 ? 'solid' : Coats.PATTERN_IDS[Math.floor(sRng() * Coats.PATTERN_IDS.length)]);
      var sCap = {};
      for (var sk = 0; sk < STAT_KEYS.length; sk++) {
        sCap[STAT_KEYS[sk]] = Math.round(clamp(76 + gauss(sRng) * 10, 58, 97));
      }
      var annual = sSig ? sSig.annual : (2 + Math.floor(sRng() * 4));
      var career = sSig ? sSig.career : (10 + Math.floor(sRng() * 15));
      stallions.push({
        id: 's' + (j + 1),
        name: STALLION_NAMES[j],
        age: 5 + Math.floor(sRng() * 8),
        fee: sSig ? sSig.fee : (180 + Math.floor(sRng() * 9) * 40),
        annualLimit: annual,
        annualUsed: 0,
        careerLimit: career,
        careerUsed: 0,
        retired: false,
        coat: sCoat,
        pattern: sPat,
        blaze: Math.floor(sRng() * 4),
        socks: [Math.floor(sRng() * 3), Math.floor(sRng() * 3), Math.floor(sRng() * 3), Math.floor(sRng() * 3)],
        muscleLevel: Number(clamp(0.55 + gauss(sRng) * 0.14, 0.34, 0.88).toFixed(2)),
        aptitude: APTITUDES[Math.floor(sRng() * APTITUDES.length)],
        sireLine: LINES[j % LINES.length],
        damSireLine: LINES[(j + 1) % LINES.length],
        stats_cap: sCap,
        personality: buildPersonality(6000 + j * 149, sSig ? sSig.axes : null, sSig ? sSig.tags : null, true),
        homebred: false
      });
    }

    return { mares: mares, stallions: stallions };
  }

  function calcInbreedScore(sire, dam) {
    var score = 0;
    if (sire.sireLine === dam.sireLine) score += 0.16;
    if (sire.sireLine === dam.damSireLine) score += 0.10;
    if (sire.damSireLine === dam.sireLine) score += 0.10;
    if (sire.damSireLine === dam.damSireLine) score += 0.06;
    return clamp(score, 0, 0.30);
  }

  function calcNicksScore(sire, dam) {
    var pairs = REGISTRY.nicksPairs;
    for (var i = 0; i < pairs.length; i++) {
      var a = pairs[i][0], b = pairs[i][1];
      if ((sire.sireLine === a && dam.sireLine === b) || (sire.sireLine === b && dam.sireLine === a)) return 88;
      if ((sire.sireLine === a && dam.damSireLine === b) || (sire.sireLine === b && dam.damSireLine === a)) return 72;
    }
    return 48;
  }

  function diagnosePairing(sire, dam) {
    var inbreedScore = calcInbreedScore(sire, dam);
    var nicksScore = calcNicksScore(sire, dam);
    var avgStats = [], maxCap = 0, sumAvg = 0;
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var k = STAT_KEYS[i];
      var sv = sire.stats_cap[k], dv = dam.stats_cap[k];
      if (sv > maxCap) maxCap = sv;
      if (dv > maxCap) maxCap = dv;
      var avg = (sv + dv) * 0.5;
      avgStats.push(avg);
      sumAvg += avg;
    }
    var meanStat = sumAvg / STAT_KEYS.length;
    var diffSum = 0;
    for (var j = 0; j < avgStats.length; j++) diffSum += Math.abs(avgStats[j] - meanStat);
    var balanceScore = Math.round(clamp(100 - (diffSum / STAT_KEYS.length) * 1.6, 20, 100));

    var extSum = 0;
    for (var a = 0; a < PERSONALITY_AXES.length; a++) {
      var ak = PERSONALITY_AXES[a];
      var pAvg = (sire.personality.axes[ak] + dam.personality.axes[ak]) * 0.5;
      extSum += Math.abs(pAvg - 50) / 50;
    }
    var extremityExpected = extSum / PERSONALITY_AXES.length;
    var crossScore = Math.round(clamp((inbreedScore / 0.30) * 100, 0, 100));
    var explosiveness = Math.round(Math.min(100, maxCap * 0.5 + inbreedScore * 100 + extremityExpected * 15));

    var summary = 'のびのびと育ちやすい好相性の配合です。両親の長所が素直に伝わります。';
    if (extremityExpected >= 0.30 && inbreedScore >= 0.12) {
      summary = '個性が強く尖った一発配合。気難しい一面もありますが、噛み合えば規格外の大物になります。';
    } else if (nicksScore >= 80) {
      summary = '良質なニックスが成立しています。能力の底上げが期待できる王道配合です。';
    } else if (inbreedScore >= 0.16) {
      summary = '濃いクロスで爆発力が高まっています。繊細な気質になりやすいので丁寧なケアが活きます。';
    }

    return {
      inbreedScore: inbreedScore,
      crossScore: crossScore,
      nicksScore: nicksScore,
      balanceScore: balanceScore,
      explosiveness: explosiveness,
      sigma: 12 * (1 + inbreedScore * 3),
      summary: summary
    };
  }

  var FOAL_PRE = ['ハル', 'ソラ', 'サクラ', 'コハク', 'ホシ', 'アオ', 'ミドリ', 'カゼ', 'ルナ', 'ヒカリ', 'ノア', 'ユメ'];
  var FOAL_SUF = ['ミライ', 'ブリーズ', 'ノヴァ', 'シオン', 'アリア', 'ウィング', 'リボン', 'ドロップ', 'スター', 'リーフ'];
  function randomFoalName(seed) {
    var r = mulberry32((seed || Date.now()) >>> 0);
    return FOAL_PRE[Math.floor(r() * FOAL_PRE.length)] + FOAL_SUF[Math.floor(r() * FOAL_SUF.length)];
  }

  function generateFoal(sire, dam, bornYear, seed) {
    var Coats = global.EquineCoats;
    var Store = global.EquineStore;
    var useSeed = (typeof seed === 'number' ? seed : Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0;
    var rng = mulberry32(useSeed);
    var rngP = mulberry32((useSeed ^ 0x9E3779B1) >>> 0);

    var diag = diagnosePairing(sire, dam);
    var inbreedScore = diag.inbreedScore;

    var stats_cap = {}, stats = {};
    var nicksBonus = diag.nicksScore >= 80 ? 3.5 : (diag.nicksScore >= 70 ? 1.5 : 0);
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var k = STAT_KEYS[i];
      var avg = (sire.stats_cap[k] + dam.stats_cap[k]) * 0.5;
      var capVal = avg + nicksBonus + gauss(rng) * (4.5 + inbreedScore * 16);
      if (rng() < 0.03) capVal += 8 + rng() * 6;
      stats_cap[k] = Math.round(clamp(capVal, 45, 100));
      stats[k] = Math.round(clamp(stats_cap[k] * (0.48 + rng() * 0.10), 25, 72));
    }

    var coatRoll = rng();
    var coat = coatRoll < 0.45 ? dam.coat : (coatRoll < 0.90 ? sire.coat : Coats.COAT_IDS[Math.floor(rng() * Coats.COAT_IDS.length)]);
    var patRoll = rng();
    var pattern = patRoll < 0.45 ? dam.pattern : (patRoll < 0.90 ? sire.pattern : Coats.PATTERN_IDS[Math.floor(rng() * Coats.PATTERN_IDS.length)]);
    var blaze = Math.round(clamp((sire.blaze + dam.blaze) * 0.5 + gauss(rng) * 0.75, 0, 3));
    var socks = [];
    for (var s = 0; s < 4; s++) {
      socks.push(Math.round(clamp((sire.socks[s] + dam.socks[s]) * 0.5 + gauss(rng) * 0.65, 0, 2)));
    }
    var muscleLevel = Number(clamp((sire.muscleLevel + dam.muscleLevel) * 0.5 + gauss(rng) * 0.08, 0.25, 0.85).toFixed(3));

    var axes = {};
    var sigma = 12 * (1 + inbreedScore * 3);
    for (var a = 0; a < PERSONALITY_AXES.length; a++) {
      var ak = PERSONALITY_AXES[a];
      var sa = sire.personality.axes[ak], da = dam.personality.axes[ak];
      var pAvg = (sa + da) * 0.5;
      var dom = 0.5 + (rngP() - 0.5) * 0.4;
      var mixed = sa * dom + da * (1 - dom);
      axes[ak] = (mixed * 0.6 + pAvg * 0.4) + gauss(rngP) * sigma;
    }
    if (rngP() < 0.04) {
      var mAx = PERSONALITY_AXES[Math.floor(rngP() * PERSONALITY_AXES.length)];
      axes[mAx] += (rngP() < 0.5 ? -1 : 1) * (15 + rngP() * 10);
    }
    axes.calm -= inbreedScore * 40;
    axes.courage -= inbreedScore * 20;
    for (var ac = 0; ac < PERSONALITY_AXES.length; ac++) {
      axes[PERSONALITY_AXES[ac]] = Math.round(clamp(axes[PERSONALITY_AXES[ac]], 3, 97));
    }

    var candidates = [];
    var pTags = sire.personality.tags.concat(dam.personality.tags);
    for (var ti = 0; ti < pTags.length; ti++) {
      if (rngP() < 0.30) candidates.push(pTags[ti]);
    }
    if (rngP() < 0.06) {
      var allIds = Array.from(REGISTRY.ptags.keys());
      candidates.push(allIds[Math.floor(rngP() * allIds.length)]);
    }
    for (var sh = candidates.length - 1; sh > 0; sh--) {
      var sw = Math.floor(rngP() * (sh + 1));
      var tmp = candidates[sh]; candidates[sh] = candidates[sw]; candidates[sw] = tmp;
    }
    var adopted = [];
    for (var ci = 0; ci < candidates.length && adopted.length < 3; ci++) {
      var tid = candidates[ci];
      if (adopted.indexOf(tid) !== -1) continue;
      var def = REGISTRY.ptags.get(tid);
      if (!def) continue;
      var conflict = false;
      for (var ad = 0; ad < adopted.length; ad++) {
        var aDef = REGISTRY.ptags.get(adopted[ad]);
        if (def.conflicts.indexOf(adopted[ad]) !== -1 || (aDef && aDef.conflicts.indexOf(tid) !== -1)) {
          conflict = true; break;
        }
      }
      if (conflict) continue;
      var outRange = false;
      if (def.axisRange) {
        var rks = Object.keys(def.axisRange);
        for (var rk = 0; rk < rks.length; rk++) {
          var b = def.axisRange[rks[rk]];
          if (axes[rks[rk]] < b[0] || axes[rks[rk]] > b[1]) { outRange = true; break; }
        }
      }
      if (outRange) continue;
      adopted.push(tid);
    }

    var likes = {}, dislikes = {};
    var lks = ['touch', 'food'];
    for (var li = 0; li < lks.length; li++) {
      var lk = lks[li];
      likes[lk] = rngP() < 0.25
        ? (rngP() < 0.5 ? sire.personality.likes[lk] : dam.personality.likes[lk])
        : REGISTRY.likePools[lk][Math.floor(rngP() * REGISTRY.likePools[lk].length)];
    }
    var dks = ['sound', 'thing'];
    for (var di = 0; di < dks.length; di++) {
      var dk = dks[di];
      dislikes[dk] = rngP() < 0.25
        ? (rngP() < 0.5 ? sire.personality.dislikes[dk] : dam.personality.dislikes[dk])
        : REGISTRY.likePools[dk][Math.floor(rngP() * REGISTRY.likePools[dk].length)];
    }
    applyTagForcesAndGuard(adopted, likes, dislikes, rngP);

    var moodBase = Math.round(clamp(50 + (axes.calm - 50) * 0.3 + (axes.docility - 50) * 0.2 + gauss(rngP) * 4, 30, 70));
    var moodSwing = Math.round(clamp(6 + (50 - axes.calm) * 0.1 + (adopted.indexOf('moody') !== -1 ? 6 : 0) + Math.abs(gauss(rngP)) * 2, 3, 20));

    var rawFoal = {
      id: 'foal_' + useSeed.toString(16),
      seed: useSeed,
      age: 2,
      bornYear: bornYear || 1,
      name: randomFoalName(useSeed),
      coat: coat,
      pattern: pattern,
      blaze: blaze,
      socks: socks,
      muscleLevel: muscleLevel,
      foreMuscle: Number(clamp(0.92 + (stats_cap.speed - 65) * 0.008, 0.85, 1.25).toFixed(2)),
      hindMuscle: Number(clamp(0.92 + (stats_cap.power - 65) * 0.008, 0.85, 1.25).toFixed(2)),
      aptitude: sire.aptitude,
      sireLine: sire.sireLine,
      damSireLine: dam.sireLine,
      pedigree: { sireName: sire.name, damName: dam.name, sireId: sire.id, damId: dam.id },
      stats: stats,
      stats_cap: stats_cap,
      personality: {
        axes: axes,
        tags: adopted,
        likes: likes,
        dislikes: dislikes,
        discovered: { axes: [], likes: [], dislikes: [], tags: [] },
        moodBase: moodBase,
        moodSwing: moodSwing,
        plasticity: 1.0
      }
    };
    return Store ? Store.normalizeHorse(rawFoal) : rawFoal;
  }

  global.EquineBreeding = {
    STAT_KEYS: STAT_KEYS,
    PERSONALITY_AXES: PERSONALITY_AXES,
    AXIS_LABELS: AXIS_LABELS,
    REGISTRY: REGISTRY,
    buildPersonality: buildPersonality,
    diagnosePairing: diagnosePairing,
    generateFoal: generateFoal,
    runBreedingTests: function () {
      var st = global.EquineStore.state.breeding;
      var s0 = st.stallions[0], m0 = st.mares[0];
      var res = [];
      function check(name, ok, detail) { res.push({ name: name, pass: !!ok, detail: detail || '' }); }
      var tagErr = 0;
      for (var i = 0; i < 300; i++) {
        var f = generateFoal(s0, m0, 1, 30000 + i);
        if (f.personality.tags.length > 3) tagErr++;
        for (var t = 0; t < f.personality.tags.length; t++) {
          var def = REGISTRY.ptags.get(f.personality.tags[t]);
          if (def.axisRange) {
            var rks = Object.keys(def.axisRange);
            for (var r = 0; r < rks.length; r++) {
              var b = def.axisRange[rks[r]];
              if (f.personality.axes[rks[r]] < b[0] || f.personality.axes[rks[r]] > b[1]) tagErr++;
            }
          }
        }
      }
      check('1. 30頭ロスター初期化', st.mares.length === 30 && st.stallions.length === 30);
      check('2. タグ上限<=3＆axisRange違反0 (300頭)', tagErr === 0, 'err=' + tagErr);
      var f1 = generateFoal(s0, m0, 1, 424242);
      var f2 = generateFoal(s0, m0, 1, 424242);
      check('3. 同一seed再現性＆乱数分離', JSON.stringify(f1.stats_cap) === JSON.stringify(f2.stats_cap) && JSON.stringify(f1.personality) === JSON.stringify(f2.personality));
      check('4. 新生仔馬discovered空', f1.personality.discovered.axes.length === 0 && f1.personality.discovered.tags.length === 0);
      console.table(res);
      return res;
    }
  };

  function ensureStyles() {
    if (document.getElementById('style-breeding-plugin')) return;
    var css = [
      '.br-root{position:relative;width:100%;height:100%;--br-panel:rgba(252,250,245,0.88);--br-panel-s:rgba(252,250,245,0.96);--br-border:rgba(36,59,46,0.14);--br-accent:#c2783c;--br-accent-b:rgba(194,120,60,0.52);--br-accent-s:rgba(194,120,60,0.13);--br-forest:#2e5a44;--br-forest-s:rgba(46,90,68,0.12);--br-text:#243b2e;--br-sub:#546b5d;--br-dim:#7f9487;--br-danger:#b84a39;color:var(--br-text);}',
      '.br-glass{background:var(--br-panel);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--br-border);box-shadow:0 6px 22px rgba(36,59,46,0.09);}',
      '.br-top{position:absolute;top:max(10px,env(safe-area-inset-top));left:10px;right:10px;display:flex;flex-direction:column;gap:5px;}',
      '.br-row1{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;}',
      '.br-left,.br-right{display:flex;align-items:center;gap:5px;min-width:0;}',
      '.br-right{flex-shrink:0;}',
      '.br-year{padding:5px 11px;border-radius:999px;background:var(--br-panel);border:1px solid var(--br-border);font-size:12px;font-weight:700;white-space:nowrap;backdrop-filter:blur(12px);}',
      '.br-year span{color:var(--br-accent);margin-left:3px;}',
      '.br-preg{padding:5px 9px;border-radius:999px;background:var(--br-forest-s);border:1px solid rgba(46,90,68,0.24);color:var(--br-forest);font-size:10.5px;font-weight:700;white-space:nowrap;backdrop-filter:blur(12px);}',
      '.br-next{padding:6px 12px;border-radius:999px;border:none;background:var(--br-accent);color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:0 3px 10px rgba(194,120,60,0.30);}',
      '.br-icon{width:30px;height:30px;border-radius:50%;border:1px solid var(--br-border);background:var(--br-panel);color:var(--br-sub);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;backdrop-filter:blur(12px);}',
      '.br-icon.active{color:var(--br-accent);border-color:var(--br-accent-b);}',
      '.br-row2{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 6px;font-size:11px;font-weight:600;color:#1f3327;text-shadow:0 1px 6px rgba(255,255,255,0.85);}',
      '.br-sub-horse{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.br-view-bar{position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 58px);right:10px;display:none;gap:3px;padding:3px;border-radius:999px;}',
      '.br-view-bar.show{display:flex;}',
      '.br-vpill{padding:4px 9px;border-radius:999px;border:none;background:transparent;color:var(--br-sub);font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '.br-vpill.active{background:var(--br-forest);color:#fff;}',
      '.br-sheet{position:absolute;left:10px;right:10px;bottom:68px;max-width:560px;margin:0 auto;max-height:46vh;border-radius:18px;display:none;flex-direction:column;overflow:hidden;}',
      '.br-sheet.open{display:flex;}',
      '.br-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 13px;border-bottom:1px solid var(--br-border);flex-shrink:0;}',
      '.br-sheet-title{font-size:12.5px;font-weight:700;letter-spacing:0.04em;}',
      '.br-sheet-hr{display:flex;align-items:center;gap:6px;}',
      '.br-head-act{padding:4px 9px;border-radius:999px;border:1px solid var(--br-accent-b);background:var(--br-accent-s);color:var(--br-accent);font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;}',
      '.br-close{width:24px;height:24px;border-radius:50%;border:1px solid var(--br-border);background:rgba(36,59,46,0.06);color:var(--br-sub);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;}',
      '.br-sheet-body{padding:11px 13px;overflow-y:auto;scrollbar-width:thin;}',
      '.br-sec-lbl{font-size:10px;font-weight:700;letter-spacing:0.08em;color:var(--br-dim);margin:10px 0 6px;text-transform:uppercase;}',
      '.br-sec-lbl:first-child{margin-top:0;}',
      '.br-fbar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:8px;}',
      '.br-search{flex:1 1 110px;min-width:100px;padding:5px 10px;border-radius:999px;border:1px solid var(--br-border);background:rgba(255,255,255,0.72);color:var(--br-text);font-size:11.5px;outline:none;user-select:text;}',
      '.br-fpill{padding:4px 9px;border-radius:999px;border:1px solid var(--br-border);background:rgba(255,255,255,0.58);color:var(--br-sub);font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '.br-fpill.active{border-color:var(--br-forest);background:var(--br-forest);color:#fff;}',
      '.br-detail{padding:10px 11px;border-radius:13px;background:rgba(255,255,255,0.70);border:1px solid var(--br-border);margin-bottom:10px;}',
      '.br-dtop{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;}',
      '.br-dname{font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:7px;}',
      '.br-dgrid{display:grid;grid-template-columns:124px 1fr;gap:10px;align-items:center;}',
      '.br-swatch{width:24px;height:16px;border-radius:5px;border:1px solid rgba(36,59,46,0.28);background-size:cover;background-position:center;flex-shrink:0;}',
      '.br-list{display:flex;flex-direction:column;gap:6px;}',
      '.br-card{text-align:left;width:100%;padding:8px 10px;border-radius:12px;border:1px solid var(--br-border);background:rgba(255,255,255,0.58);color:var(--br-text);cursor:pointer;display:flex;flex-direction:column;gap:3px;}',
      '.br-card.active{border-color:var(--br-accent-b);background:rgba(194,120,60,0.12);}',
      '.br-card.disabled{opacity:0.55;}',
      '.br-ctop{display:flex;align-items:center;justify-content:space-between;gap:6px;}',
      '.br-cname{font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;min-width:0;}',
      '.br-meta{font-size:10.5px;color:var(--br-sub);}',
      '.br-badge{padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;}',
      '.br-badge.preg{background:var(--br-forest-s);color:var(--br-forest);}',
      '.br-badge.home{background:var(--br-accent-s);color:var(--br-accent);}',
      '.br-badge.out{background:rgba(184,74,57,0.14);color:var(--br-danger);}',
      '.br-tags{display:flex;flex-wrap:wrap;gap:4px;}',
      '.br-tag{padding:2px 7px;border-radius:999px;border:1px solid var(--br-border);background:rgba(255,255,255,0.75);color:var(--br-sub);font-size:10px;font-weight:600;}',
      '.br-tag.accent{border-color:var(--br-accent-b);background:var(--br-accent-s);color:var(--br-accent);}',
      '.br-tag.forest{border-color:rgba(46,90,68,0.3);background:var(--br-forest-s);color:var(--br-forest);}',
      '.br-pax{display:flex;align-items:center;gap:7px;margin-bottom:5px;font-size:10.5px;}',
      '.br-pax-lbl{width:58px;color:var(--br-sub);flex-shrink:0;}',
      '.br-pax-trk{position:relative;flex:1;height:7px;border-radius:999px;background:rgba(36,59,46,0.10);}',
      '.br-pax-fill{height:100%;border-radius:999px;background:var(--br-forest);}',
      '.br-pax-band{position:absolute;top:1px;bottom:1px;border-radius:999px;background:rgba(194,120,60,0.32);}',
      '.br-pmk{position:absolute;top:50%;width:7px;height:7px;border-radius:50%;transform:translate(-50%,-50%);border:1px solid #fff;}',
      '.br-pmk.dam{background:var(--br-forest);}.br-pmk.sire{background:var(--br-accent);}',
      '.br-pval{width:24px;text-align:right;font-size:10px;font-weight:700;}',
      '.br-punk{font-size:10.5px;color:var(--br-dim);font-weight:600;}',
      '.br-sum{padding:8px 10px;border-radius:10px;background:var(--br-forest-s);border:1px solid rgba(46,90,68,0.22);font-size:11px;margin-bottom:9px;}',
      '.br-mgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;margin-bottom:8px;}',
      '.br-mrow{display:flex;flex-direction:column;gap:2px;}',
      '.br-mhead{display:flex;justify-content:space-between;font-size:10.5px;color:var(--br-sub);}',
      '.br-mhead strong{color:var(--br-text);}',
      '.br-mtrk{height:4px;border-radius:999px;background:rgba(36,59,46,0.10);overflow:hidden;}',
      '.br-mfill{height:100%;border-radius:999px;background:var(--br-accent);}',
      '.br-inrow{display:flex;gap:6px;margin-bottom:8px;}',
      '.br-tinp{flex:1;min-width:0;padding:8px 11px;border-radius:10px;border:1px solid var(--br-border);background:rgba(255,255,255,0.88);color:var(--br-text);font-size:12.5px;outline:none;user-select:text;}',
      '.br-sq{width:36px;height:36px;border-radius:10px;border:1px solid var(--br-border);background:rgba(255,255,255,0.8);color:var(--br-forest);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;}',
      '.br-brow{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:7px;}',
      '.br-pbtn{width:100%;padding:9px 12px;border-radius:11px;border:none;background:var(--br-forest);color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;}',
      '.br-pbtn.accent{background:var(--br-accent);}',
      '.br-pbtn:disabled{opacity:0.38;cursor:default;}',
      '.br-sbtn{padding:8px 10px;border-radius:11px;border:1px solid var(--br-border);background:rgba(255,255,255,0.78);color:var(--br-text);font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;}',
      '.br-mys{padding:9px 11px;border-radius:10px;background:rgba(255,255,255,0.68);border:1px dashed rgba(46,90,68,0.35);margin-bottom:8px;}',
      '.br-mys-t{font-size:11.5px;font-weight:700;color:var(--br-forest);margin-bottom:2px;}',
      '.br-mys-n{font-size:10.5px;color:var(--br-sub);}',
      '.br-dock{position:absolute;left:10px;right:10px;bottom:8px;max-width:460px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:16px;}',
      '.br-tab{position:relative;border:none;background:transparent;color:var(--br-sub);padding:6px 4px;border-radius:11px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10.5px;font-weight:700;cursor:pointer;}',
      '.br-tab.active{background:var(--br-forest-s);color:var(--br-forest);}',
      '.br-tab.active::before{content:"";position:absolute;top:0;left:26%;right:26%;height:2.5px;border-radius:999px;background:var(--br-forest);}',
      '.br-root.showcase .br-left,.br-root.showcase .br-row2,.br-root.showcase .br-next,.br-root.showcase [data-action="toggle-sound"],.br-root.showcase .br-view-bar,.br-root.showcase .br-sheet,.br-root.showcase .br-dock{display:none!important;}',
      '.br-modal-bg{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(24,38,30,0.56);backdrop-filter:blur(8px);pointer-events:auto;}',
      '.br-modal-bg.open{display:flex;}',
      '.br-modal{width:min(94vw,440px);max-height:82vh;overflow-y:auto;border-radius:18px;padding:16px;background:rgba(252,250,245,0.97);border:1px solid rgba(36,59,46,0.16);color:#243b2e;display:flex;flex-direction:column;gap:10px;box-shadow:0 18px 40px rgba(24,38,30,0.24);}',
      '.br-mhead-row{display:flex;align-items:center;justify-content:space-between;}',
      '.br-mtitle{font-size:13.5px;font-weight:700;color:#2e5a44;}',
      '.br-json{width:100%;height:140px;padding:9px;border-radius:10px;border:1px solid rgba(36,59,46,0.18);background:#fff;color:#243b2e;font-family:ui-monospace,Menlo,monospace;font-size:11px;resize:none;user-select:text;}',
      '.br-season-curtain{position:fixed;inset:0;z-index:65;display:none;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(246,242,232,0.93);backdrop-filter:blur(12px);color:#2e5a44;text-align:center;padding:24px;pointer-events:auto;}',
      '.br-season-curtain.show{display:flex;}',
      '.br-season-big{font-size:22px;font-weight:700;letter-spacing:0.14em;}',
      '.br-season-sub{font-size:12.5px;color:#546b5d;}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'style-breeding-plugin';
    st.textContent = css;
    document.head.appendChild(st);
  }

  var ICONS = {
    mare: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="9" r="5"/><line x1="12" y1="14" x2="12" y2="21"/><line x1="9" y1="18" x2="15" y2="18"/></svg>',
    stallion: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="14" r="5"/><line x1="13.5" y1="10.5" x2="20" y2="4"/><polyline points="15 4 20 4 20 9"/></svg>',
    pair: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/></svg>',
    foal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><polygon points="12 2 15 9 22 9.5 16.5 14 18.2 21 12 17.2 5.8 21 7.5 14 2 9.5 9 9 12 2"/></svg>',
    soundOff: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    soundOn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    eye: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    close: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    dice: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="15.5" cy="15.5" r="1"/><circle cx="12" cy="12" r="1"/></svg>'
  };

  var uiState = {
    activeTab: 'mare',
    selectedMareId: 'm1',
    selectedStallionId: 's1',
    selectedFoalId: null,
    mareFilter: 'all',
    stallionFilter: 'all',
    mareSearch: '',
    stallionSearch: '',
    pastureView: 'mare',
    promoteRole: 'mare',
    showcase: false,
    birthTimer: 0,
    birthWobbleAmp: 1.0
  };

  var rt = null;

  function buildRadarSVG(primaryStats, secondaryStats, size) {
    var s = size || 122;
    var cx = s / 2, cy = s / 2 + 2, r = s * 0.34;
    function pt(idx, ratio) {
      var ang = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
      return (cx + Math.cos(ang) * r * ratio).toFixed(1) + ',' + (cy + Math.sin(ang) * r * ratio).toFixed(1);
    }
    var rings = [0.33, 0.66, 1.0];
    var svg = '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" style="display:block;margin:0 auto;">';
    for (var ri = 0; ri < rings.length; ri++) {
      var pts = [];
      for (var i = 0; i < 5; i++) pts.push(pt(i, rings[ri]));
      svg += '<polygon points="' + pts.join(' ') + '" fill="none" stroke="rgba(36,59,46,0.14)" stroke-width="1"/>';
    }
    for (var ax = 0; ax < 5; ax++) {
      var ep = pt(ax, 1.0).split(',');
      svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + ep[0] + '" y2="' + ep[1] + '" stroke="rgba(36,59,46,0.12)" stroke-width="1"/>';
    }
    var pPts = [];
    for (var p = 0; p < 5; p++) pPts.push(pt(p, clamp((primaryStats[STAT_KEYS[p]] || 50) / 100, 0.1, 1)));
    svg += '<polygon points="' + pPts.join(' ') + '" fill="rgba(46,90,68,0.28)" stroke="#2e5a44" stroke-width="1.6"/>';

    if (secondaryStats) {
      var sPts = [];
      for (var q = 0; q < 5; q++) sPts.push(pt(q, clamp((secondaryStats[STAT_KEYS[q]] || 50) / 100, 0.1, 1)));
      svg += '<polygon points="' + sPts.join(' ') + '" fill="rgba(194,120,60,0.18)" stroke="#c2783c" stroke-width="1.8" stroke-dasharray="3 2"/>';
    }
    var shortLbls = ['ｽﾋﾟ', 'ｽﾀﾐ', 'ﾊﾟﾜｰ', '瞬発', '根性'];
    for (var lb = 0; lb < 5; lb++) {
      var lp = pt(lb, 1.24).split(',');
      svg += '<text x="' + lp[0] + '" y="' + (Number(lp[1]) + 3) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#546b5d">' + shortLbls[lb] + '</text>';
    }
    svg += '</svg>';
    return svg;
  }

  function buildPersonalityHTML(pObj) {
    var html = '';
    for (var i = 0; i < PERSONALITY_AXES.length; i++) {
      var ak = PERSONALITY_AXES[i];
      var disc = pObj.discovered && pObj.discovered.axes.indexOf(ak) !== -1;
      html += '<div class="br-pax"><span class="br-pax-lbl">' + AXIS_LABELS[ak] + '</span>';
      if (disc) {
        var v = pObj.axes[ak];
        html += '<div class="br-pax-trk"><div class="br-pax-fill" style="width:' + v + '%"></div></div><span class="br-pval num">' + v + '</span>';
      } else {
        html += '<span class="br-punk">?（未観察）</span>';
      }
      html += '</div>';
    }
    html += '<div class="br-tags" style="margin-top:4px;">';
    var shown = 0;
    for (var t = 0; t < pObj.tags.length; t++) {
      var tid = pObj.tags[t];
      if (pObj.discovered && pObj.discovered.tags.indexOf(tid) !== -1) {
        var td = REGISTRY.ptags.get(tid);
        if (td) { html += '<span class="br-tag accent">' + td.name + '</span>'; shown++; }
      }
    }
    if (shown === 0) {
      html += '<span class="br-tag">' + (pObj.tags.length > 0 ? '未観察の個性あり' : '素直な標準気質') + '</span>';
    }
    html += '</div>';
    return html;
  }

  function ensureBreedingStore(store) {
    var b = store.state.breeding;
    if (!Array.isArray(b.mares) || b.mares.length === 0 || !Array.isArray(b.stallions) || b.stallions.length === 0) {
      var init = createInitialRosters();
      b.mares = init.mares;
      b.stallions = init.stallions;
      store.save();
    }
    if (!Array.isArray(b.foals)) b.foals = [];
    return b;
  }

  function animPastureHorse(rig, simTime, offset, isBirthFoal) {
    if (!rig.root.visible || !rig.horseData) return;
    var axes = rig.horseData.personality.axes;
    var breath = Math.sin(simTime * 1.6 + offset) * 0.012;
    var grazeCycle = Math.sin(simTime * 0.45 + offset);
    var grazeDip = (!isBirthFoal && grazeCycle > 0.55) ? (grazeCycle - 0.55) * 1.45 : 0;

    rig.body.position.y = breath;
    rig.body.rotation.z = 0;
    rig.lowerNeck.rotation.x = 0.44 + grazeDip + Math.sin(simTime * 1.1 + offset) * 0.025;
    rig.upperNeck.rotation.x = 0.08 + grazeDip * 0.35;
    rig.head.rotation.x = 0.24 - grazeDip * 0.25;
    rig.head.rotation.y = Math.sin(simTime * 0.6 + offset) * lerp(0.04, 0.16, axes.curiosity / 100);

    var earF = lerp(4.0, 1.4, axes.calm / 100);
    rig.ears[0].rotation.x = Math.sin(simTime * earF + offset) * 0.12;
    rig.ears[1].rotation.x = -Math.sin(simTime * earF + offset) * 0.10;
    rig.tail1.rotation.z = Math.sin(simTime * 1.5 + offset) * 0.09;
    rig.tail2.rotation.z = Math.sin(simTime * 1.5 + offset - 0.5) * 0.12;

    if (isBirthFoal && uiState.birthTimer > 0) {
      var prog = clamp(uiState.birthTimer / 3.2, 0, 1);
      rig.body.rotation.z = Math.sin(simTime * 9.0) * 0.055 * uiState.birthWobbleAmp * prog;
      rig.body.position.y = breath - prog * 0.10;
    }
  }

  var BreedingPlugin = {
    id: 'breeding',
    name: '繁殖牧場',
    icon: '🌱',
    theme: 'pastoral',
    defaultFov: 40,
    cameraFar: 160,
    useShadows: true,

    mount: function (ctx) {
      ensureStyles();
      var THREE = ctx.THREE;
      var Coats = global.EquineCoats;
      var Factory = global.EquineHorseFactory;
      var bData = ensureBreedingStore(ctx.store);

      ctx.scene.fog = new THREE.Fog(0xd8e8dc, 22, 74);
      var ranchGroup = new THREE.Group();
      var cloudsGroup = new THREE.Group();
      var treesGroup = new THREE.Group();
      var horsesGroup = new THREE.Group();
      var particlesGroup = new THREE.Group();
      ctx.scene.add(ranchGroup, cloudsGroup, treesGroup, horsesGroup, particlesGroup);

      ctx.scene.add(new THREE.HemisphereLight(0xd4ecff, 0x6f9458, 0.85));
      var sunLight = new THREE.DirectionalLight(0xfff5e0, 1.15);
      sunLight.position.set(14, 22, 12);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 55;
      sunLight.shadow.camera.left = -10;
      sunLight.shadow.camera.right = 10;
      sunLight.shadow.camera.top = 10;
      sunLight.shadow.camera.bottom = -10;
      sunLight.shadow.bias = -0.0005;
      ctx.scene.add(sunLight);

      var skyC = document.createElement('canvas');
      skyC.width = 16; skyC.height = 256;
      var sg = skyC.getContext('2d');
      var grad = sg.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, '#6bb3e8');
      grad.addColorStop(0.45, '#b6dcf5');
      grad.addColorStop(0.72, '#e6efe4');
      grad.addColorStop(1.0, '#f5f2e6');
      sg.fillStyle = grad;
      sg.fillRect(0, 0, 16, 256);
      ranchGroup.add(new THREE.Mesh(
        new THREE.SphereGeometry(95, 24, 16),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyC), side: THREE.BackSide, fog: false })
      ));

      var mC = document.createElement('canvas');
      mC.width = 256; mC.height = 256;
      var mg = mC.getContext('2d');
      mg.fillStyle = '#6ea055';
      mg.fillRect(0, 0, 256, 256);
      for (var gIdx = 0; gIdx < 900; gIdx++) {
        mg.fillStyle = gIdx % 2 === 0 ? 'rgba(138,186,98,0.28)' : 'rgba(72,118,56,0.22)';
        mg.fillRect(Math.random() * 256, Math.random() * 256, 3, 7);
      }
      var meadowTex = new THREE.CanvasTexture(mC);
      meadowTex.wrapS = THREE.RepeatWrapping;
      meadowTex.wrapT = THREE.RepeatWrapping;
      meadowTex.repeat.set(22, 22);

      var terrainGeo = new THREE.PlaneGeometry(140, 140, 48, 48);
      terrainGeo.rotateX(-Math.PI / 2);
      var pos = terrainGeo.attributes.position;
      for (var vi = 0; vi < pos.count; vi++) {
        var vx = pos.getX(vi), vz = pos.getZ(vi);
        var r = Math.hypot(vx, vz);
        if (r > 9.5) {
          var factor = clamp((r - 9.5) / 18, 0, 1);
          var hill = (Math.sin(vx * 0.08) * Math.cos(vz * 0.07) * 2.8 + Math.sin(vx * 0.04 + vz * 0.05) * 3.2) * factor * factor;
          pos.setY(vi, Math.max(-0.4, hill));
        }
      }
      terrainGeo.computeVertexNormals();
      var terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.94 }));
      terrain.receiveShadow = true;
      ranchGroup.add(terrain);

      var fenceMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.72 });
      var fenceSegs = 20, fenceR = 8.6;
      for (var fi = 0; fi < fenceSegs; fi++) {
        var a1 = (fi / fenceSegs) * Math.PI * 2;
        var a2 = ((fi + 1) / fenceSegs) * Math.PI * 2;
        var x1 = Math.cos(a1) * fenceR, z1 = Math.sin(a1) * fenceR;
        var x2 = Math.cos(a2) * fenceR, z2 = Math.sin(a2) * fenceR;
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 0.14), fenceMat);
        post.position.set(x1, 0.59, z1); post.castShadow = true; ranchGroup.add(post);
        var len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1);
        for (var ry = 0; ry < 2; ry++) {
          var rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, len), fenceMat);
          rail.position.set((x1 + x2) * 0.5, ry === 0 ? 0.92 : 0.52, (z1 + z2) * 0.5);
          rail.rotation.y = ang; rail.castShadow = true; ranchGroup.add(rail);
        }
      }

      var trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4f3a, roughness: 0.9 });
      var leafMats = [
        new THREE.MeshStandardMaterial({ color: 0x4c8248, roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: 0x5c9652, roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: 0x73a860, roughness: 0.85 })
      ];
      var treeCoords = [[-13,-12,1.1],[-7,-15,0.95],[4,-16,1.2],[12,-11,1.0],[15,-2,0.9],[-15,3,1.05],[-11,13,0.95],[10,14,1.15]];
      for (var ti = 0; ti < treeCoords.length; ti++) {
        var tc = treeCoords[ti];
        var tree = new THREE.Group();
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 8), trunkMat);
        trunk.position.y = 0.9; tree.add(trunk);
        var crown = new THREE.Group(); crown.position.y = 2.1;
        crown.add(new THREE.Mesh(new THREE.SphereGeometry(1.25, 10, 8), leafMats[ti % 3]));
        var c2 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), leafMats[(ti + 1) % 3]);
        c2.position.set(0.65, -0.25, 0.3); crown.add(c2);
        var c3 = new THREE.Mesh(new THREE.SphereGeometry(0.88, 10, 8), leafMats[(ti + 2) % 3]);
        c3.position.set(-0.6, -0.2, -0.25); crown.add(c3);
        tree.add(crown);
        tree.position.set(tc[0], 0, tc[1]); tree.scale.setScalar(tc[2]);
        tree.userData.crown = crown; tree.userData.phase = ti * 1.1;
        treesGroup.add(tree);
      }

      var cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, fog: false });
      for (var ci = 0; ci < 7; ci++) {
        var cl = new THREE.Group();
        var p1 = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), cloudMat); p1.scale.set(1.5, 0.72, 0.9); cl.add(p1);
        var p2 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), cloudMat); p2.position.set(1.9, -0.2, 0.2); p2.scale.set(1.3, 0.65, 0.9); cl.add(p2);
        var p3 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), cloudMat); p3.position.set(-1.8, -0.25, -0.1); p3.scale.set(1.3, 0.65, 0.9); cl.add(p3);
        cl.position.set(-36 + ci * 13, 14 + (ci % 3) * 2.5, -26 - (ci % 2) * 14);
        cl.userData.speed = 0.25 + (ci % 3) * 0.12;
        cloudsGroup.add(cl);
      }

      var BREEZE_N = 65;
      var breezePos = new Float32Array(BREEZE_N * 3);
      var breezeMeta = [];
      for (var bp = 0; bp < BREEZE_N; bp++) {
        var bx = (Math.random() - 0.5) * 14, by = 0.25 + Math.random() * 3.2, bz = (Math.random() - 0.5) * 14;
        breezePos[bp * 3] = bx; breezePos[bp * 3 + 1] = by; breezePos[bp * 3 + 2] = bz;
        breezeMeta.push({ x: bx, y: by, z: bz, spd: 0.18 + Math.random() * 0.25, ph: Math.random() * 6.28 });
      }
      var breezeGeo = new THREE.BufferGeometry();
      breezeGeo.setAttribute('position', new THREE.BufferAttribute(breezePos, 3));
      particlesGroup.add(new THREE.Points(breezeGeo, new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.065, transparent: true, opacity: 0.72, depthWrite: false })));

      var mareRig = Factory.buildHorse({ castShadow: true, dropShadow: false });
      var foalRig = Factory.buildHorse({ castShadow: true, dropShadow: false });
      foalRig.root.visible = false;
      horsesGroup.add(mareRig.root, foalRig.root);

      var camState = {
        yaw: 0.72, pitch: 0.17, dist: 4.9,
        targetYaw: 0.72, targetPitch: 0.17, targetDist: 4.9,
        look: new THREE.Vector3(0, 1.05, 0),
        targetLook: new THREE.Vector3(0, 1.05, 0),
        userDragging: false
      };

      rt = {
        ctx: ctx, bData: bData, mareRig: mareRig, foalRig: foalRig,
        treesGroup: treesGroup, cloudsGroup: cloudsGroup,
        breezeGeo: breezeGeo, breezePos: breezePos, breezeMeta: breezeMeta,
        camState: camState
      };

      ctx.hudRoot.innerHTML =
        '<div id="br-root" class="br-root">' +
          '<div class="br-top">' +
            '<div class="br-row1 ui-interactive">' +
              '<div class="br-left">' +
                '<div id="br-year" class="br-year num">Year 1 <span>春</span></div>' +
                '<div id="br-preg" class="br-preg num">受胎 0頭</div>' +
              '</div>' +
              '<div class="br-right">' +
                '<button class="br-next" type="button" data-action="next-year">翌年へ →</button>' +
                '<button id="br-sound" class="br-icon" type="button" data-action="toggle-sound" aria-label="Sound"></button>' +
                '<button id="br-showcase" class="br-icon" type="button" data-action="toggle-showcase" aria-label="鑑賞">' + ICONS.eye + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="br-row2">' +
              '<span id="br-sub" class="br-sub-horse"></span>' +
              '<span id="br-funds" class="num"></span>' +
            '</div>' +
          '</div>' +
          '<div id="br-view-bar" class="br-view-bar br-glass ui-interactive"></div>' +
          '<div id="br-sheet" class="br-sheet br-glass ui-interactive">' +
            '<div class="br-sheet-head">' +
              '<span id="br-sheet-title" class="br-sheet-title">繁殖牝馬</span>' +
              '<div class="br-sheet-hr">' +
                '<button id="br-head-promote" class="br-head-act" type="button" data-action="open-promote" style="display:none;">育成馬を繁殖へ</button>' +
                '<button class="br-close" type="button" data-action="close-sheet" aria-label="Close">' + ICONS.close + '</button>' +
              '</div>' +
            '</div>' +
            '<div id="br-sheet-body" class="br-sheet-body"></div>' +
          '</div>' +
          '<div id="br-dock" class="br-dock br-glass ui-interactive">' +
            '<button type="button" class="br-tab" data-action="open-tab" data-id="mare">' + ICONS.mare + '<span>牝馬</span></button>' +
            '<button type="button" class="br-tab" data-action="open-tab" data-id="stallion">' + ICONS.stallion + '<span>種牡馬</span></button>' +
            '<button type="button" class="br-tab" data-action="open-tab" data-id="pair">' + ICONS.pair + '<span>配合</span></button>' +
            '<button type="button" class="br-tab" data-action="open-tab" data-id="foal">' + ICONS.foal + '<span>産駒</span></button>' +
          '</div>' +
        '</div>';

      ctx.modalRoot.innerHTML =
        '<div id="br-season-curtain" class="br-season-curtain">' +
          '<div id="br-season-title" class="br-season-big">Year 2 · 春</div>' +
          '<div id="br-season-sub" class="br-season-sub">新しい命が牧場に誕生しました</div>' +
        '</div>' +
        '<div id="br-promote-modal" class="br-modal-bg">' +
          '<div class="br-modal">' +
            '<div class="br-mhead-row"><span class="br-mtitle">育成馬を繁殖へ登録</span><button class="br-close" type="button" data-action="close-promote">' + ICONS.close + '</button></div>' +
            '<div class="br-fbar" style="margin:0;">' +
              '<button type="button" class="br-fpill active" id="br-prom-mare" data-action="set-promote-role" data-id="mare">繁殖牝馬へ登録</button>' +
              '<button type="button" class="br-fpill" id="br-prom-stallion" data-action="set-promote-role" data-id="stallion">自家製種牡馬へ (年2/生涯8回)</button>' +
            '</div>' +
            '<div id="br-promote-list" class="br-list"></div>' +
            '<p class="br-sec-lbl" style="margin-bottom:2px;">またはJSONを貼り付け</p>' +
            '<textarea id="br-promote-json" class="br-json" style="height:84px;" placeholder="{&quot;name&quot;:&quot;サクラミライ&quot;,&quot;coat&quot;:&quot;chestnut&quot;}"></textarea>' +
            '<div class="br-brow" style="margin:0;">' +
              '<button type="button" class="br-pbtn" data-action="import-promote-json">JSONから繁殖入り</button>' +
              '<button type="button" class="br-sbtn" data-action="promote-sample">引退馬サンプル登録</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="br-json-modal" class="br-modal-bg">' +
          '<div class="br-modal">' +
            '<div class="br-mhead-row"><span class="br-mtitle">産駒データ JSON (v3)</span><button class="br-close" type="button" data-action="close-json">' + ICONS.close + '</button></div>' +
            '<textarea id="br-json-area" class="br-json" readonly></textarea>' +
            '<div class="br-brow" style="margin:0;">' +
              '<button type="button" class="br-pbtn" data-action="copy-json">コピー</button>' +
              '<button type="button" class="br-sbtn" data-action="close-json">閉じる</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      function getMare(id) {
        var tid = id || uiState.selectedMareId;
        for (var i = 0; i < bData.mares.length; i++) if (bData.mares[i].id === tid) return bData.mares[i];
        return bData.mares[0];
      }
      function getStallion(id) {
        var tid = id || uiState.selectedStallionId;
        for (var i = 0; i < bData.stallions.length; i++) if (bData.stallions[i].id === tid) return bData.stallions[i];
        return bData.stallions[0];
      }
      function getFoal(id) {
        var tid = id || uiState.selectedFoalId;
        for (var i = 0; i < bData.foals.length; i++) if (bData.foals[i].id === tid) return bData.foals[i];
        return bData.foals.length ? bData.foals[bData.foals.length - 1] : null;
      }
      function stallionRemaining(s) {
        return Math.min(Math.max(0, s.annualLimit - s.annualUsed), Math.max(0, s.careerLimit - s.careerUsed));
      }
      function getPortraitFactor() {
        var aspect = Math.max(window.innerWidth, 1) / Math.max(window.innerHeight, 1);
        return aspect < 1 ? clamp(0.75 / Math.max(aspect, 0.48), 1.0, 1.56) : 1.0;
      }

      function updateCameraTargets() {
        var pf = getPortraitFactor();
        var sheetOpen = !!uiState.activeTab;
        var baseDist = 4.9, ly = sheetOpen ? 0.74 : 1.12, yaw = 0.72, pitch = 0.17;
        if (uiState.activeTab === 'foal' && getFoal()) {
          if (uiState.pastureView === 'pair') { baseDist = 5.3; ly = sheetOpen ? 0.68 : 1.05; yaw = 0.28; }
          else if (uiState.pastureView === 'foal') { baseDist = 3.55; ly = sheetOpen ? 0.44 : 0.70; yaw = 0.65; }
        }
        camState.targetDist = baseDist * pf;
        camState.targetLook.set(0, ly, 0);
        if (!camState.userDragging) {
          camState.targetYaw = yaw;
          camState.targetPitch = pitch;
        }
      }
      rt.updateCameraTargets = updateCameraTargets;

      function syncPasture3D() {
        var mare = getMare();
        var foal = getFoal();
        var showingFoalTab = (uiState.activeTab === 'foal' && foal);
        if (showingFoalTab) {
          var mother = getMare(foal.pedigree && foal.pedigree.damId) || mare;
          Factory.applyHorseData(mareRig, mother, { isFoal: false, allowTack: false });
          Factory.applyHorseData(foalRig, foal, { isFoal: uiState.pastureView !== 'adult', allowTack: false });
          if (uiState.pastureView === 'pair') {
            mareRig.root.visible = true; foalRig.root.visible = true;
            mareRig.root.position.set(-0.62, 0, -0.15); mareRig.root.rotation.y = 0.25;
            foalRig.root.position.set(0.68, 0, 0.28); foalRig.root.rotation.y = -0.35;
          } else if (uiState.pastureView === 'mare') {
            mareRig.root.visible = true; foalRig.root.visible = false;
            mareRig.root.position.set(0, 0, 0); mareRig.root.rotation.y = 0;
          } else {
            mareRig.root.visible = false; foalRig.root.visible = true;
            foalRig.root.position.set(0, 0, 0); foalRig.root.rotation.y = 0;
          }
        } else {
          Factory.applyHorseData(mareRig, mare, { isFoal: false, allowTack: false });
          mareRig.root.visible = true; foalRig.root.visible = false;
          mareRig.root.position.set(0, 0, 0); mareRig.root.rotation.y = 0;
        }
        updateCameraTargets();
      }

      function renderHeader() {
        var meta = ctx.store.state.meta;
        var pregCount = bData.mares.filter(function (m) { return m.pregnant; }).length;
        var mare = getMare();
        var foal = getFoal();

        document.getElementById('br-year').innerHTML = 'Year ' + meta.year + ' <span>春</span>';
        document.getElementById('br-preg').textContent = '受胎 ' + pregCount + '頭';
        document.getElementById('br-funds').textContent = '資金 ' + meta.funds.toLocaleString() + '万';
        var sBtn = document.getElementById('br-sound');
        sBtn.innerHTML = ctx.audio.enabled ? ICONS.soundOn : ICONS.soundOff;
        sBtn.classList.toggle('active', !!ctx.audio.enabled);

        var cM = Coats.COATS[Coats.resolveCoatId(mare.coat)];
        var pM = Coats.PATTERNS[mare.pattern] || Coats.PATTERNS.solid;
        if (uiState.activeTab === 'foal' && foal) {
          var cF = Coats.COATS[Coats.resolveCoatId(foal.coat)];
          var pF = Coats.PATTERNS[foal.pattern] || Coats.PATTERNS.solid;
          document.getElementById('br-sub').textContent = '産駒: ' + foal.name + ' (' + cF.name + ' · ' + pF.name + ')';
        } else {
          document.getElementById('br-sub').textContent = '繁殖牝馬: ' + mare.name + ' (' + cM.name + ' · ' + pM.name + ')';
        }

        var tabs = ctx.hudRoot.querySelectorAll('.br-tab');
        for (var i = 0; i < tabs.length; i++) {
          tabs[i].classList.toggle('active', tabs[i].getAttribute('data-id') === uiState.activeTab);
        }

        var vBar = document.getElementById('br-view-bar');
        if (uiState.activeTab === 'foal' && foal) {
          vBar.classList.add('show');
          var vOpts = [{ id: 'pair', label: '母子' }, { id: 'foal', label: '仔馬' }, { id: 'adult', label: '成馬予想' }, { id: 'mare', label: '母馬' }];
          var vh = '';
          for (var v = 0; v < vOpts.length; v++) {
            vh += '<button type="button" class="br-vpill ' + (uiState.pastureView === vOpts[v].id ? 'active' : '') + '" data-action="pasture-view" data-id="' + vOpts[v].id + '">' + vOpts[v].label + '</button>';
          }
          vBar.innerHTML = vh;
        } else {
          vBar.classList.remove('show');
        }
      }

      function renderSheet() {
        var sheet = document.getElementById('br-sheet');
        var titleEl = document.getElementById('br-sheet-title');
        var promBtn = document.getElementById('br-head-promote');
        var bodyEl = document.getElementById('br-sheet-body');
        if (!uiState.activeTab) { sheet.classList.remove('open'); return; }
        sheet.classList.add('open');
        promBtn.style.display = (uiState.activeTab === 'mare' || uiState.activeTab === 'stallion') ? 'inline-block' : 'none';

        var mare = getMare(), sire = getStallion(), meta = ctx.store.state.meta;
        var html = '';

        if (uiState.activeTab === 'mare') {
          titleEl.textContent = '繁殖牝馬 (' + bData.mares.length + '/30)';
          var mSw = Coats.getSwatchUrl(mare.coat, mare.pattern);
          html += '<div class="br-detail">' +
            '<div class="br-dtop"><span class="br-dname"><span class="br-swatch" style="background-image:url(' + mSw + ')"></span>' + mare.name + '</span>' +
            '<span class="br-meta num">' + mare.age + '歳 · ' + mare.sireLine + '系</span></div>' +
            '<div class="br-meta" style="margin-bottom:6px;">' + Coats.COATS[Coats.resolveCoatId(mare.coat)].name + ' · ' + Coats.PATTERNS[mare.pattern].name + ' · ' + mare.aptitude + (mare.pregnant ? ' · 受胎中 (' + mare.pairedStallionName + ')' : '') + '</div>' +
            '<div class="br-dgrid"><div>' + buildRadarSVG(mare.stats_cap, null, 120) + '</div><div><p class="br-sec-lbl" style="margin-top:0;">個性値</p>' + buildPersonalityHTML(mare.personality) + '</div></div></div>';

          html += '<div class="br-fbar">' +
            '<input class="br-search" type="text" placeholder="牝馬を検索..." value="' + uiState.mareSearch + '" data-input="mare-search"/>' +
            '<button type="button" class="br-fpill ' + (uiState.mareFilter === 'all' ? 'active' : '') + '" data-action="mare-filter" data-id="all">すべて</button>' +
            '<button type="button" class="br-fpill ' + (uiState.mareFilter === 'eccentric' ? 'active' : '') + '" data-action="mare-filter" data-id="eccentric">奇抜柄</button>' +
            '<button type="button" class="br-fpill ' + (uiState.mareFilter === 'pregnant' ? 'active' : '') + '" data-action="mare-filter" data-id="pregnant">受胎中</button>' +
            '<button type="button" class="br-fpill ' + (uiState.mareFilter === 'homebred' ? 'active' : '') + '" data-action="mare-filter" data-id="homebred">自家製</button></div>';

          html += '<div class="br-list">';
          for (var i = 0; i < bData.mares.length; i++) {
            var m = bData.mares[i];
            if (uiState.mareFilter === 'eccentric' && !Coats.PATTERNS[m.pattern].eccentric) continue;
            if (uiState.mareFilter === 'pregnant' && !m.pregnant) continue;
            if (uiState.mareFilter === 'homebred' && !m.homebred) continue;
            if (uiState.mareSearch && m.name.indexOf(uiState.mareSearch) === -1) continue;
            var sw = Coats.getSwatchUrl(m.coat, m.pattern);
            html += '<button type="button" class="br-card ' + (m.id === mare.id ? 'active' : '') + '" data-action="select-mare" data-id="' + m.id + '">' +
              '<div class="br-ctop"><span class="br-cname"><span class="br-swatch" style="background-image:url(' + sw + ')"></span>' + m.name + '</span>' +
              (m.pregnant ? '<span class="br-badge preg">受胎中</span>' : (m.homebred ? '<span class="br-badge home">自家製</span>' : '<span class="br-meta">' + m.sireLine + '系</span>')) + '</div>' +
              '<div class="br-meta">' + Coats.COATS[Coats.resolveCoatId(m.coat)].name + ' · ' + Coats.PATTERNS[m.pattern].name + ' · ' + m.aptitude + '</div></button>';
          }
          html += '</div>';
        } else if (uiState.activeTab === 'stallion') {
          titleEl.textContent = '種牡馬 (' + bData.stallions.length + '/30)';
          var sSw = Coats.getSwatchUrl(sire.coat, sire.pattern);
          html += '<div class="br-detail">' +
            '<div class="br-dtop"><span class="br-dname"><span class="br-swatch" style="background-image:url(' + sSw + ')"></span>' + sire.name + '</span>' +
            '<span class="br-meta num" style="color:var(--br-accent);font-weight:700;">' + (sire.homebred ? '自家製 (無料)' : sire.fee + '万') + '</span></div>' +
            '<div class="br-meta num" style="margin-bottom:6px;">' + Coats.COATS[Coats.resolveCoatId(sire.coat)].name + ' · ' + Coats.PATTERNS[sire.pattern].name + ' · 今年 ' + (sire.annualLimit - sire.annualUsed) + '/' + sire.annualLimit + '回 · 生涯 ' + (sire.careerLimit - sire.careerUsed) + '/' + sire.careerLimit + '</div>' +
            '<div class="br-dgrid"><div>' + buildRadarSVG(sire.stats_cap, null, 120) + '</div><div><p class="br-sec-lbl" style="margin-top:0;">個性値</p>' + buildPersonalityHTML(sire.personality) + '</div></div></div>';

          html += '<div class="br-fbar">' +
            '<input class="br-search" type="text" placeholder="種牡馬を検索..." value="' + uiState.stallionSearch + '" data-input="stallion-search"/>' +
            '<button type="button" class="br-fpill ' + (uiState.stallionFilter === 'all' ? 'active' : '') + '" data-action="stallion-filter" data-id="all">すべて</button>' +
            '<button type="button" class="br-fpill ' + (uiState.stallionFilter === 'available' ? 'active' : '') + '" data-action="stallion-filter" data-id="available">残枠あり</button>' +
            '<button type="button" class="br-fpill ' + (uiState.stallionFilter === 'eccentric' ? 'active' : '') + '" data-action="stallion-filter" data-id="eccentric">奇抜柄</button>' +
            '<button type="button" class="br-fpill ' + (uiState.stallionFilter === 'homebred' ? 'active' : '') + '" data-action="stallion-filter" data-id="homebred">自家製</button></div>';

          html += '<div class="br-list">';
          for (var j = 0; j < bData.stallions.length; j++) {
            var s = bData.stallions[j], sRem = stallionRemaining(s);
            if (uiState.stallionFilter === 'available' && (s.retired || sRem <= 0)) continue;
            if (uiState.stallionFilter === 'eccentric' && !Coats.PATTERNS[s.pattern].eccentric) continue;
            if (uiState.stallionFilter === 'homebred' && !s.homebred) continue;
            if (uiState.stallionSearch && s.name.indexOf(uiState.stallionSearch) === -1) continue;
            var sws = Coats.getSwatchUrl(s.coat, s.pattern);
            html += '<button type="button" class="br-card ' + (s.id === sire.id ? 'active' : '') + (s.retired || sRem <= 0 ? ' disabled' : '') + '" data-action="select-stallion" data-id="' + s.id + '">' +
              '<div class="br-ctop"><span class="br-cname"><span class="br-swatch" style="background-image:url(' + sws + ')"></span>' + s.name + '</span>' +
              (s.retired ? '<span class="br-badge out">引退</span>' : (sRem <= 0 ? '<span class="br-badge out">満口</span>' : '<span class="br-meta num">残' + sRem + '回 · ' + (s.homebred ? '無料' : s.fee + '万') + '</span>')) + '</div>' +
              '<div class="br-meta">' + Coats.COATS[Coats.resolveCoatId(s.coat)].name + ' · ' + Coats.PATTERNS[s.pattern].name + ' · ' + s.aptitude + ' · ' + s.sireLine + '系</div></button>';
          }
          html += '</div>';
        } else if (uiState.activeTab === 'pair') {
          titleEl.textContent = '配合診断 (' + mare.name + ' × ' + sire.name + ')';
          var diag = diagnosePairing(sire, mare);
          var sFee = sire.homebred ? 0 : sire.fee;
          var sRemP = stallionRemaining(sire);
          html += '<div class="br-sum">' + diag.summary + '</div>';
          html += '<div class="br-detail"><div class="br-dgrid">' +
            '<div>' + buildRadarSVG(mare.stats_cap, sire.stats_cap, 122) + '<div class="br-meta" style="text-align:center;margin-top:2px;">緑:母 / 橙:父</div></div>' +
            '<div><div class="br-mgrid">' +
              '<div class="br-mrow"><div class="br-mhead"><span>クロス</span><strong class="num">' + diag.crossScore + '</strong></div><div class="br-mtrk"><div class="br-mfill" style="width:' + diag.crossScore + '%"></div></div></div>' +
              '<div class="br-mrow"><div class="br-mhead"><span>ニックス</span><strong class="num">' + diag.nicksScore + '</strong></div><div class="br-mtrk"><div class="br-mfill" style="width:' + diag.nicksScore + '%;background:var(--br-forest)"></div></div></div>' +
              '<div class="br-mrow"><div class="br-mhead"><span>バランス</span><strong class="num">' + diag.balanceScore + '</strong></div><div class="br-mtrk"><div class="br-mfill" style="width:' + diag.balanceScore + '%;background:#4a7c59"></div></div></div>' +
              '<div class="br-mrow"><div class="br-mhead"><span>爆発力</span><strong class="num">' + diag.explosiveness + '</strong></div><div class="br-mtrk"><div class="br-mfill" style="width:' + diag.explosiveness + '%"></div></div></div>' +
            '</div><div class="br-tags">' +
              '<span class="br-tag forest">母柄: ' + Coats.PATTERNS[mare.pattern].name + ' 45%</span>' +
              '<span class="br-tag accent">父柄: ' + Coats.PATTERNS[sire.pattern].name + ' 45%</span>' +
              '<span class="br-tag">奇抜変異 10%</span></div></div></div></div>';

          html += '<p class="br-sec-lbl">個性値の傾向（緑:母 / 橙:父 / 帯:期待範囲）</p>';
          for (var pa = 0; pa < PERSONALITY_AXES.length; pa++) {
            var ak = PERSONALITY_AXES[pa];
            var dOk = mare.personality.discovered.axes.indexOf(ak) !== -1;
            var sOk = sire.personality.discovered.axes.indexOf(ak) !== -1;
            html += '<div class="br-pax"><span class="br-pax-lbl">' + AXIS_LABELS[ak] + '</span>';
            if (dOk && sOk) {
              var dv = mare.personality.axes[ak], sv = sire.personality.axes[ak], avg = (dv + sv) * 0.5;
              var bL = clamp(avg - diag.sigma, 0, 100), bR = clamp(avg + diag.sigma, 0, 100);
              html += '<div class="br-pax-trk"><div class="br-pax-band" style="left:' + bL + '%;width:' + (bR - bL) + '%"></div><div class="br-pmk dam" style="left:' + dv + '%"></div><div class="br-pmk sire" style="left:' + sv + '%"></div></div>';
            } else {
              html += '<span class="br-punk">?（未観察）</span>';
            }
            html += '</div>';
          }
          var btnDisabled = mare.pregnant || sire.retired || sRemP <= 0 || meta.funds < sFee;
          var btnLabel = mare.pregnant ? 'この牝馬は受胎中（翌年出産予定）'
            : (sire.retired ? 'この種牡馬は引退済み'
            : (sRemP <= 0 ? '種付け残枠がありません'
            : (meta.funds < sFee ? '資金不足 (' + sFee + '万必要)' : '種付けする (' + (sFee > 0 ? sFee + '万' : '無料') + ' · 残' + sRemP + '回)')));
          html += '<button type="button" class="br-pbtn accent" style="margin-top:8px;" data-action="book-breeding" ' + (btnDisabled ? 'disabled' : '') + '>' + btnLabel + '</button>';
        } else if (uiState.activeTab === 'foal') {
          titleEl.textContent = '産駒 (' + bData.foals.length + '頭)';
          var f = getFoal();
          if (!f) {
            html += '<div class="br-mys"><div class="br-mys-t">まだ産駒が誕生していません</div><div class="br-mys-n">「配合」タブで種付けを予約し、右上の「翌年へ →」を進めると春に出産します。</div></div>';
          } else {
            var fSw = Coats.getSwatchUrl(f.coat, f.pattern);
            html += '<div class="br-detail">' +
              '<div class="br-dtop"><span class="br-dname"><span class="br-swatch" style="background-image:url(' + fSw + ')"></span>' + f.name + '</span><span class="br-meta">Year ' + f.bornYear + ' 産</span></div>' +
              '<div class="br-meta" style="margin-bottom:6px;">' + f.pedigree.sireName + ' × ' + f.pedigree.damName + ' · ' + Coats.COATS[Coats.resolveCoatId(f.coat)].name + ' · ' + Coats.PATTERNS[f.pattern].name + '</div>' +
              '<div class="br-mys"><div class="br-mys-t">性格: 未観察</div><div class="br-mys-n">厩舎へ入厩させてケアや調教を行うと、個性値とタグが少しずつ判明します。</div></div>' +
              '<div class="br-inrow"><input id="br-foal-name" class="br-tinp" type="text" maxlength="14" value="' + f.name + '"/><button type="button" class="br-sq" data-action="random-foal-name">' + ICONS.dice + '</button></div>' +
              '<div class="br-brow">' +
                '<button type="button" class="br-pbtn" data-action="send-to-stable" data-id="0">1号馬房へ入厩</button>' +
                '<button type="button" class="br-pbtn accent" data-action="send-to-stable" data-id="1">2号馬房へ入厩</button>' +
              '</div>' +
              '<div class="br-brow" style="margin-bottom:0;">' +
                '<button type="button" class="br-sbtn" data-action="graduate-foal" data-id="mare">繁殖牝馬へ</button>' +
                '<button type="button" class="br-sbtn" data-action="open-json">JSON出力</button>' +
              '</div></div>';

            html += '<p class="br-sec-lbl">誕生した産駒一覧</p><div class="br-list">';
            for (var fi2 = bData.foals.length - 1; fi2 >= 0; fi2--) {
              var item = bData.foals[fi2], isw = Coats.getSwatchUrl(item.coat, item.pattern);
              html += '<button type="button" class="br-card ' + (item.id === f.id ? 'active' : '') + '" data-action="select-foal" data-id="' + item.id + '">' +
                '<div class="br-ctop"><span class="br-cname"><span class="br-swatch" style="background-image:url(' + isw + ')"></span>' + item.name + '</span><span class="br-meta">Year ' + item.bornYear + '</span></div>' +
                '<div class="br-meta">' + Coats.COATS[Coats.resolveCoatId(item.coat)].name + ' · ' + Coats.PATTERNS[item.pattern].name + ' · ' + item.pedigree.sireName + ' × ' + item.pedigree.damName + '</div></button>';
            }
            html += '</div>';
          }
        }
        bodyEl.innerHTML = html;
      }

      function promoteHorseToBreeding(srcHorse, role) {
        var h = JSON.parse(JSON.stringify(srcHorse));
        h.coat = Coats.resolveCoatId(h.coat);
        if (!Coats.PATTERNS[h.pattern]) h.pattern = 'solid';
        if (!h.stats_cap) h.stats_cap = { speed: 78, stamina: 76, power: 76, accel: 78, guts: 76 };
        if (!h.personality) h.personality = buildPersonality(hashStr(h.name || 'homebred'), null, null, false);
        h.homebred = true;
        h.age = h.age || 4;
        h.sireLine = h.sireLine || 'SS';
        h.damSireLine = h.damSireLine || 'ND';
        h.aptitude = h.aptitude || '芝・中距離';

        if (role === 'mare') {
          h.id = 'm_hb_' + Date.now().toString(36);
          h.pregnant = false; h.pairedStallionId = null; h.pairedStallionName = null;
          if (bData.mares.length >= 30) {
            var repIdx = -1;
            for (var i = bData.mares.length - 1; i >= 0; i--) {
              if (!bData.mares[i].homebred && !bData.mares[i].pregnant) { repIdx = i; break; }
            }
            if (repIdx !== -1) bData.mares.splice(repIdx, 1); else bData.mares.pop();
          }
          bData.mares.unshift(h);
          uiState.selectedMareId = h.id;
          uiState.activeTab = 'mare';
          ctx.toast(h.name + ' が繁殖牝馬入りしました');
        } else {
          h.id = 's_hb_' + Date.now().toString(36);
          h.fee = 0; h.annualLimit = 2; h.annualUsed = 0; h.careerLimit = 8; h.careerUsed = 0; h.retired = false;
          if (bData.stallions.length >= 30) {
            var sRep = -1;
            for (var j = bData.stallions.length - 1; j >= 0; j--) {
              if (!bData.stallions[j].homebred) { sRep = j; break; }
            }
            if (sRep !== -1) bData.stallions.splice(sRep, 1); else bData.stallions.pop();
          }
          bData.stallions.unshift(h);
          uiState.selectedStallionId = h.id;
          uiState.activeTab = 'stallion';
          ctx.toast(h.name + ' が自家製種牡馬（年2/生涯8回）になりました');
        }
        ctx.store.save();
        syncPasture3D();
        renderHeader();
        renderSheet();
      }

      function renderPromoteModal() {
        document.getElementById('br-prom-mare').classList.toggle('active', uiState.promoteRole === 'mare');
        document.getElementById('br-prom-stallion').classList.toggle('active', uiState.promoteRole === 'stallion');
        var listEl = document.getElementById('br-promote-list');
        var stHorses = ctx.store.state.stable.horses || [];
        var html = '<p class="br-sec-lbl" style="margin:0;">厩舎の育成馬から登録</p>';
        for (var sh = 0; sh < stHorses.length; sh++) {
          var hs = stHorses[sh];
          html += '<button type="button" class="br-card" data-action="promote-stable-horse" data-id="' + sh + '">' +
            '<div class="br-ctop"><span class="br-cname">' + hs.name + '</span><span class="br-meta">厩舎' + (sh + 1) + '号 · ' + Coats.COATS[Coats.resolveCoatId(hs.coat)].name + '</span></div></button>';
        }
        if (bData.foals.length) {
          html += '<p class="br-sec-lbl">誕生済みの産駒から登録</p>';
          for (var i = bData.foals.length - 1; i >= 0; i--) {
            var f = bData.foals[i];
            html += '<button type="button" class="br-card" data-action="promote-saved-foal" data-id="' + f.id + '">' +
              '<div class="br-ctop"><span class="br-cname">' + f.name + '</span><span class="br-meta">' + Coats.COATS[Coats.resolveCoatId(f.coat)].name + ' · ' + Coats.PATTERNS[f.pattern].name + '</span></div></button>';
          }
        }
        listEl.innerHTML = html;
      }

      function advanceToNextYear() {
        ctx.store.state.meta.year++;
        var newlyBorn = [];
        for (var s = 0; s < bData.stallions.length; s++) {
          var st = bData.stallions[s];
          st.age++;
          st.annualUsed = 0;
          if (st.careerUsed >= st.careerLimit) st.retired = true;
        }
        for (var m = 0; m < bData.mares.length; m++) {
          var mr = bData.mares[m];
          mr.age++;
          if (mr.pregnant && mr.pairedStallionId) {
            var sire = getStallion(mr.pairedStallionId);
            var foal = generateFoal(sire, mr, ctx.store.state.meta.year);
            bData.foals.push(foal);
            newlyBorn.push(foal);
            mr.pregnant = false; mr.pairedStallionId = null; mr.pairedStallionName = null;
          }
        }
        ctx.store.save();

        var curtain = document.getElementById('br-season-curtain');
        document.getElementById('br-season-title').textContent = 'Year ' + ctx.store.state.meta.year + ' · 春';
        document.getElementById('br-season-sub').textContent = newlyBorn.length > 0
          ? (newlyBorn.length + '頭の新しい命が牧場に誕生しました')
          : '牧場に穏やかな春が訪れました（種牡馬の年間枠が回復）';
        curtain.classList.add('show');

        if (newlyBorn.length > 0) {
          if (ctx.audio.playBirthChord) ctx.audio.playBirthChord();
          var latest = newlyBorn[newlyBorn.length - 1];
          uiState.selectedFoalId = latest.id;
          uiState.activeTab = 'foal';
          uiState.pastureView = 'pair';
          uiState.birthTimer = 3.2;
          uiState.birthWobbleAmp = 1 + (50 - latest.personality.axes.calm) / 100;
        } else if (ctx.audio.playBook) {
          ctx.audio.playBook();
        }

        var timerId = setTimeout(function () {
          if (!rt) return;
          var cEl = document.getElementById('br-season-curtain');
          if (cEl) cEl.classList.remove('show');
          camState.userDragging = false;
          syncPasture3D();
          renderHeader();
          renderSheet();
        }, 1350);
        ctx.registerCleanup(function () { clearTimeout(timerId); });
      }

      var isDragging = false, lastX = 0, lastY = 0, pinchDist = 0;
      ctx.onDOM(ctx.canvas, 'pointerdown', function (e) {
        isDragging = true; camState.userDragging = true; lastX = e.clientX; lastY = e.clientY;
      });
      ctx.onDOM(window, 'pointermove', function (e) {
        if (!isDragging) return;
        camState.targetYaw -= (e.clientX - lastX) * 0.008;
        camState.targetPitch = clamp(camState.targetPitch + (e.clientY - lastY) * 0.005, 0.06, 0.85);
        lastX = e.clientX; lastY = e.clientY;
      });
      ctx.onDOM(window, 'pointerup', function () { isDragging = false; });
      ctx.onDOM(ctx.canvas, 'wheel', function (e) {
        camState.targetDist = clamp(camState.targetDist + e.deltaY * 0.004, 2.2, 10.5);
      }, { passive: true });
      ctx.onDOM(ctx.canvas, 'touchstart', function (e) {
        if (e.touches.length === 2) {
          isDragging = false;
          pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        }
      }, { passive: true });
      ctx.onDOM(ctx.canvas, 'touchmove', function (e) {
        if (e.touches.length === 2) {
          var nd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          camState.targetDist = clamp(camState.targetDist - (nd - pinchDist) * 0.015, 2.2, 10.5);
          pinchDist = nd;
        }
      }, { passive: true });

      function handleClick(e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        if (ctx.audio.unlock) ctx.audio.unlock();

        if (action === 'toggle-sound') {
          var on = ctx.audio.toggle ? ctx.audio.toggle() : false;
          if (on && ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          renderHeader();
          return;
        }
        if (action === 'toggle-showcase') {
          if (ctx.audio.playWoodClickさ ctx.audio.playWoodClick();
          uiState.showcase = !uiState.showcase;
          document.getElementById('br-root').classList.toggle('showcase', uiState.showcase);
          btn.classList.toggle('active', uiState.showcase);
          ctx.kernel.setGlobalNavVisible(!uiState.showcase);
          return;
        }
        if (action === 'next-year') { advanceToNextYear(); return; }
        if (action === 'open-tab') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          uiState.activeTab = (uiState.activeTab === id) ? null : id;
          camState.userDragging = false;
          syncPasture3D(); renderHeader(); renderSheet();
          return;
        }
        if (action === 'close-sheet') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          uiState.activeTab = null; camState.userDragging = false;
          syncPasture3D(); renderHeader(); renderSheet();
          return;
        }
        if (action === 'select-mare') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          uiState.selectedMareId = id; syncPasture3D(); renderHeader(); renderSheet();
          return;
        }
        if (action === 'select-stallion') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          uiState.selectedStallionId = id; renderHeader(); renderSheet();
          return;
        }
        if (action === 'mare-filter') { if (ctx.audio.playWoodClick) ctx.audio.playWoodClick(); uiState.mareFilter = id; renderSheet(); return; }
        if (action === 'stallion-filter') { if (ctx.audio.playWoodClick) ctx.audio.playWoodClick(); uiState.stallionFilter = id; renderSheet(); return; }
        if (action === 'pasture-view') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          uiState.pastureView = id; camState.userDragging = false; syncPasture3D(); renderHeader();
          return;
        }
        if (action === 'book-breeding') {
          var mare = getMare(), sire = getStallion();
          var fee = sire.homebred ? 0 : sire.fee;
          if (mare.pregnant || sire.retired || stallionRemaining(sire) <= 0 || ctx.store.state.meta.funds < fee) return;
          ctx.store.state.meta.funds -= fee;
          sire.annualUsed++; sire.careerUsed++;
          if (sire.careerUsed >= sire.careerLimit) sire.retired = true;
          mare.pregnant = true; mare.pairedStallionId = sire.id; mare.pairedStallionName = sire.name;
          ctx.store.save();
          if (ctx.audio.playBook) ctx.audio.playBook();
          renderHeader(); renderSheet();
          ctx.toast(mare.name + ' の種付けが完了しました（翌年春に出産）');
          ctx.bus.emit('breeding:booked', { mare: mare, sire: sire });
          return;
        }
        if (action === 'select-foal') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          uiState.selectedFoalId = id; uiState.pastureView = 'pair'; syncPasture3D(); renderHeader(); renderSheet();
          return;
        }
        if (action === 'random-foal-name') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          var rf = getFoal(); if (!rf) return;
          rf.name = randomFoalName((Date.now() ^ Math.floor(Math.random() * 99999)) >>> 0);
          var inp = document.getElementById('br-foal-name'); if (inp) inp.value = rf.name;
          ctx.store.save(); renderHeader();
          return;
        }
        if (action === 'send-to-stable') {
          if (ctx.audio.playBook) ctx.audio.playBook();
          var sf = getFoal(); if (!sf) return;
          var nEl = document.getElementById('br-foal-name');
          if (nEl && nEl.value.trim()) sf.name = nEl.value.trim();
          var slotIdx = parseInt(id, 10) || 0;
          ctx.store.sendFoalToStable(sf, slotIdx);
          ctx.toast(sf.name + ' を厩舎 ' + (slotIdx + 1) + '号馬房へ入厩させました！');
          if (ctx.kernel.plugins.stable) {
            ctx.switchTo('stable');
          } else {
            renderHeader(); renderSheet();
          }
          return;
        }
        if (action === 'graduate-foal') {
          if (ctx.audio.playBook) ctx.audio.playBook();
          var gf = getFoal(); if (!gf) return;
          var gnEl = document.getElementById('br-foal-name');
          if (gnEl && gnEl.value.trim()) gf.name = gnEl.value.trim();
          promoteHorseToBreeding(gf, id);
          return;
        }
        if (action === 'open-json') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          var jf = getFoal(); if (!jf) return;
          document.getElementById('br-json-area').value = JSON.stringify(jf, null, 2);
          document.getElementById('br-json-modal').classList.add('open');
          return;
        }
        if (action === 'close-json') { document.getElementById('br-json-modal').classList.remove('open'); return; }
        if (action === 'copy-json') {
          var ta = document.getElementById('br-json-area'); ta.select();
          try { document.execCommand('copy'); ctx.toast('JSONをコピーしました'); }
          catch (err) { ctx.toast('テキストを選択してコピーしてください'); }
          return;
        }
        if (action === 'open-promote') {
          if (ctx.audio.playWoodClick) ctx.audio.playWoodClick();
          uiState.promoteRole = uiState.activeTab === 'stallion' ? 'stallion' : 'mare';
          renderPromoteModal();
          document.getElementById('br-promote-modal').classList.add('open');
          return;
        }
        if (action === 'close-promote') { document.getElementById('br-promote-modal').classList.remove('open'); return; }
        if (action === 'set-promote-role') { uiState.promoteRole = id; renderPromoteModal(); return; }
        if (action === 'promote-stable-horse') {
          if (ctx.audio.playBook) ctx.audio.playBook();
          var stH = ctx.store.state.stable.horses[parseInt(id, 10)];
          if (stH) promoteHorseToBreeding(stH, uiState.promoteRole);
          document.getElementById('br-promote-modal').classList.remove('open');
          return;
        }
        if (action === 'promote-saved-foal') {
          if (ctx.audio.playBook) ctx.audio.playBook();
          var pf = getFoal(id);
          if (pf) promoteHorseToBreeding(pf, uiState.promoteRole);
          document.getElementById('br-promote-modal').classList.remove('open');
          return;
        }
        if (action === 'import-promote-json') {
          try {
            var obj = JSON.parse(document.getElementById('br-promote-json').value.trim());
            promoteHorseToBreeding(obj, uiState.promoteRole);
            document.getElementById('br-promote-modal').classList.remove('open');
          } catch (err) { ctx.toast('JSONの形式を確認してください'); }
          return;
        }
        if (action === 'promote-sample') {
          if (ctx.audio.playBook) ctx.audio.playBook();
          promoteHorseToBreeding({
            name: uiState.promoteRole === 'mare' ? 'サクラミライ' : 'ミッドナイトキング',
            coat: uiState.promoteRole === 'mare' ? 'chestnut' : 'indigo',
            pattern: uiState.promoteRole === 'mare' ? 'sakura' : 'kintsugi',
            blaze: 2, socks: [1, 1, 2, 2], muscleLevel: 0.62,
            stats_cap: { speed: 88, stamina: 84, power: 82, accel: 90, guts: 86 },
            personality: buildPersonality(9988, [72, 68, 60, 74, 82, 70], ['serious', 'wind_lover'], false)
          }, uiState.promoteRole);
          document.getElementById('br-promote-modal').classList.remove('open');
        }
      }

      ctx.onDOM(ctx.hudRoot, 'click', handleClick);
      ctx.onDOM(ctx.modalRoot, 'click', handleClick);
      ctx.onDOM(ctx.hudRoot, 'input', function (e) {
        var kind = e.target.getAttribute('data-input');
        if (kind === 'mare-search') { uiState.mareSearch = e.target.value.trim(); renderSheet(); }
        if (kind === 'stallion-search') { uiState.stallionSearch = e.target.value.trim(); renderSheet(); }
      });

      uiState.showcase = false;
      syncPasture3D();
      renderHeader();
      renderSheet();
    },

    update: function (dt, simTime, ctx) {
      if (!rt) return;
      if (uiState.birthTimer > 0) uiState.birthTimer = Math.max(0, uiState.birthTimer - dt);

      animPastureHorse(rt.mareRig, simTime, 0.0, false);
      animPastureHorse(rt.foalRig, simTime, 1.4, uiState.pastureView !== 'adult');

      for (var ti = 0; ti < rt.treesGroup.children.length; ti++) {
        var tr = rt.treesGroup.children[ti];
        if (tr.userData.crown) tr.userData.crown.rotation.z = Math.sin(simTime * 0.9 + tr.userData.phase) * 0.03;
      }
      for (var ci = 0; ci < rt.cloudsGroup.children.length; ci++) {
        var cl = rt.cloudsGroup.children[ci];
        cl.position.x += cl.userData.speed * dt;
        if (cl.position.x > 48) cl.position.x = -48;
      }
      for (var bp = 0; bp < rt.breezeMeta.length; bp++) {
        var bm = rt.breezeMeta[bp];
        bm.x += bm.spd * dt;
        if (bm.x > 7.5) bm.x = -7.5;
        rt.breezePos[bp * 3] = bm.x;
        rt.breezePos[bp * 3 + 1] = bm.y + Math.sin(simTime * 1.1 + bm.ph) * 0.18;
        rt.breezePos[bp * 3 + 2] = bm.z + Math.cos(simTime * 0.8 + bm.ph) * 0.15;
      }
      rt.breezeGeo.attributes.position.needsUpdate = true;

      var cs = rt.camState;
      var k = 1 - Math.exp(-6.0 * dt);
      cs.yaw = lerp(cs.yaw, cs.targetYaw, k);
      cs.pitch = lerp(cs.pitch, cs.targetPitch, k);
      cs.dist = lerp(cs.dist, cs.targetDist, k);
      cs.look.lerp(cs.targetLook, k);

      ctx.camera.position.set(
        cs.look.x + Math.sin(cs.yaw) * Math.cos(cs.pitch) * cs.dist,
        cs.look.y + Math.sin(cs.pitch) * cs.dist,
        cs.look.z + Math.cos(cs.yaw) * Math.cos(cs.pitch) * cs.dist
      );
      ctx.camera.lookAt(cs.look);
    },

    onResize: function () {
      if (rt && rt.updateCameraTargets) rt.updateCameraTargets();
    },

    unmount: function (ctx) {
      ctx.kernel.setGlobalNavVisible(true);
      rt = null;
    }
  };

  if (global.EquineKernel) {
    global.EquineKernel.registerPlugin(BreedingPlugin);
  }
})(window);
