(function (global) {
  'use strict';

  var STORAGE_KEY_V3 = 'equine3d_save_v3';
  var STORAGE_KEY_V2 = 'equine3d_save_v2';

  var STAT_KEYS = ['speed', 'stamina', 'power', 'accel', 'guts'];
  var PERSONALITY_AXES = ['courage', 'calm', 'curiosity', 'affection', 'spirit', 'docility'];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function clamp(v, mn, mx) {
    return v < mn ? mn : (v > mx ? mx : v);
  }

  // 統一馬スキーマ (v3) 正規化：繁殖・厩舎・パドック・競馬場すべての項目を欠損なく保持
  function normalizeHorse(raw, index) {
    var src = raw || {};
    var id = src.id || ('h_' + Date.now().toString(36) + '_' + (index || 0));
    var baseStats = src.stats || {};
    var capStats = src.stats_cap || {};
    var stats = {
      speed: clamp(Number(baseStats.speed || 70), 1, 100),
      stamina: clamp(Number(baseStats.stamina || 68), 1, 100),
      power: clamp(Number(baseStats.power || 68), 1, 100),
      accel: clamp(Number(baseStats.accel || 68), 1, 100),
      guts: clamp(Number(baseStats.guts || 70), 1, 100)
    };
    var statsCap = {
      speed: clamp(Number(capStats.speed || Math.max(stats.speed + 12, 82)), 45, 100),
      stamina: clamp(Number(capStats.stamina || Math.max(stats.stamina + 12, 80)), 45, 100),
      power: clamp(Number(capStats.power || Math.max(stats.power + 12, 80)), 45, 100),
      accel: clamp(Number(capStats.accel || Math.max(stats.accel + 12, 80)), 45, 100),
      guts: clamp(Number(capStats.guts || Math.max(stats.guts + 12, 80)), 45, 100)
    };

    var tack = src.tack || {};
    var p = src.personality || {};
    var pAxes = p.axes || { courage: 55, calm: 60, curiosity: 58, affection: 65, spirit: 60, docility: 64 };
    var disc = p.discovered || { axes: [], likes: [], dislikes: [], tags: [] };

    return {
      version: 3,
      id: id,
      name: src.name || 'サクラミライ',
      age: Number(src.age || 3),
      bornYear: Number(src.bornYear || 1),
      seed: src.seed || 1001,

      // 外見・柄・体格（繁殖・厩舎・パドック・競馬場で共有）
      coat: src.coat || 'chestnut',
      pattern: src.pattern || 'solid',
      blaze: typeof src.blaze === 'number' ? src.blaze : (src.blaze ? 2 : 0),
      socks: Array.isArray(src.socks) ? src.socks.slice(0, 4) : (src.socks ? [1, 1, 1, 1] : [0, 0, 0, 0]),
      muscleLevel: clamp(Number(src.muscleLevel !== undefined ? src.muscleLevel : 0.48), 0, 1),
      foreMuscle: clamp(Number(src.foreMuscle || 1.0), 0.75, 1.45),
      hindMuscle: clamp(Number(src.hindMuscle || 1.0), 0.75, 1.45),

      // 血統・適性
      aptitude: src.aptitude || '芝・中距離',
      sireLine: src.sireLine || 'SS',
      damSireLine: src.damSireLine || 'ND',
      tags: Array.isArray(src.tags) ? src.tags.slice() : ['芝', 'スピード', 'バランス'],
      pedigree: src.pedigree || { sireName: 'ヴェロシティ', damName: 'サクラフローラ', sireId: 's1', damId: 'm1' },

      // 能力・コンディション・ふれあい
      stats: stats,
      stats_cap: statsCap,
      condition: clamp(Number(src.condition !== undefined ? src.condition : 84), 0, 100),
      fatigue: clamp(Number(src.fatigue !== undefined ? src.fatigue : 12), 0, 100),
      stress: clamp(Number(src.stress !== undefined ? src.stress : 10), 0, 100),
      readiness: clamp(Number(src.readiness !== undefined ? src.readiness : 54), 0, 100),
      weight: Number(src.weight || 478),
      gloss: clamp(Number(src.gloss !== undefined ? src.gloss : 0.45), 0, 1),
      bond: clamp(Number(src.bond !== undefined ? src.bond : 50), 0, 100),

      // 馬具・レース設定
      tack: {
        menko: tack.menko || 'off',
        blinker: !!tack.blinker,
        shadowRoll: !!tack.shadowRoll,
        bandages: !!tack.bandages
      },
      silksIdx: Number(src.silksIdx || 0),
      riderStyle: src.riderStyle || 'classic',
      raceMode: src.raceMode || 'auto',
      targetRaceId: src.targetRaceId || 'r1',
      weeksLeft: Number(src.weeksLeft !== undefined ? src.weeksLeft : 3),
      record: Array.isArray(src.record) ? src.record.slice(0, 4) : [0, 0, 0, 0],

      // 性格・個性（繁殖遺伝・厩舎観察連動）
      personality: {
        axes: clone(pAxes),
        tags: Array.isArray(p.tags) ? p.tags.slice() : [],
        likes: clone(p.likes || { touch: 'brush', food: 'apple' }),
        dislikes: clone(p.dislikes || { sound: 'thunder', thing: 'bucket' }),
        discovered: {
          axes: Array.isArray(disc.axes) ? disc.axes.slice() : [],
          likes: Array.isArray(disc.likes) ? disc.likes.slice() : [],
          dislikes: Array.isArray(disc.dislikes) ? disc.dislikes.slice() : [],
          tags: Array.isArray(disc.tags) ? disc.tags.slice() : []
        },
        moodBase: Number(p.moodBase || 55),
        moodSwing: Number(p.moodSwing || 7),
        plasticity: Number(p.plasticity !== undefined ? p.plasticity : 1.0)
      }
    };
  }

  function createDefaultState() {
    var starter1 = normalizeHorse({
      id: 'h_starter_1',
      name: 'サクラミライ',
      coat: 'chestnut',
      pattern: 'sakura',
      blaze: 2,
      socks: [1, 1, 2, 0],
      tags: ['芝', 'スピード', 'バランス'],
      stats: { speed: 74, stamina: 68, power: 68, accel: 72, guts: 70 },
      stats_cap: { speed: 88, stamina: 82, power: 80, accel: 86, guts: 84 },
      silksIdx: 0,
      riderStyle: 'classic',
      targetRaceId: 'r1',
      weeksLeft: 3
    }, 1);

    var starter2 = normalizeHorse({
      id: 'h_starter_2',
      name: 'ミッドナイト',
      coat: 'dark_bay',
      pattern: 'kintsugi',
      blaze: 1,
      socks: [0, 0, 0, 0],
      tags: ['パワー', 'スタミナ'],
      stats: { speed: 70, stamina: 74, power: 76, accel: 68, guts: 72 },
      stats_cap: { speed: 84, stamina: 88, power: 90, accel: 82, guts: 86 },
      silksIdx: 3,
      riderStyle: 'power',
      targetRaceId: 'r2',
      weeksLeft: 3
    }, 2);

    return {
      version: 3,
      meta: {
        year: 1,
        week: 1,
        ap: 2,
        funds: 3000,
        seasonIdx: 0,
        timeIdx: 1
      },
      stable: {
        unlockedSecond: false,
        activeSlot: 0,
        trainerId: 't2',
        companion: 'none',
        horses: [starter1, starter2]
      },
      breeding: {
        foals: [],
        homebredMares: [],
        homebredStallions: []
      },
      pendingRace: null
    };
  }

  var Store = {
    STAT_KEYS: STAT_KEYS,
    PERSONALITY_AXES: PERSONALITY_AXES,
    state: createDefaultState(),

    normalizeHorse: normalizeHorse,

    load: function () {
      try {
        var rawV3 = localStorage.getItem(STORAGE_KEY_V3);
        if (rawV3) {
          var parsed = JSON.parse(rawV3);
          if (parsed && parsed.version === 3) {
            this.state = parsed;
            if (this.state.stable && Array.isArray(this.state.stable.horses)) {
              this.state.stable.horses = this.state.stable.horses.map(normalizeHorse);
            }
            return this.state;
          }
        }
        // 旧 v2（繁殖牧場単体版）からの自動移行
        var rawV2 = localStorage.getItem(STORAGE_KEY_V2);
        if (rawV2) {
          var p2 = JSON.parse(rawV2);
          if (p2 && p2.version === 2) {
            this.state.meta.year = p2.year || 1;
            this.state.meta.funds = p2.funds || 3000;
            if (Array.isArray(p2.foals)) {
              this.state.breeding.foals = p2.foals.map(normalizeHorse);
            }
            this.save();
          }
        }
      } catch (e) {}
      return this.state;
    },

    save: function () {
      try {
        localStorage.setItem(STORAGE_KEY_V3, JSON.stringify(this.state));
      } catch (e) {}
    },

    getActiveStableHorse: function () {
      var list = this.state.stable.horses;
      var idx = clamp(this.state.stable.activeSlot || 0, 0, Math.max(0, list.length - 1));
      return list[idx];
    },

    // 繁殖で生まれた産駒を厩舎スロットへ入厩させる
    sendFoalToStable: function (foal, slotIdx) {
      var normalized = normalizeHorse(foal);
      var targetSlot = (typeof slotIdx === 'number') ? slotIdx : this.state.stable.activeSlot;
      if (targetSlot === 1 && !this.state.stable.unlockedSecond) {
        this.state.stable.unlockedSecond = true;
      }
      this.state.stable.horses[targetSlot] = normalized;
      this.state.stable.activeSlot = targetSlot;
      this.save();
      return normalized;
    }
  };

  global.EquineStore = Store;
})(window);
