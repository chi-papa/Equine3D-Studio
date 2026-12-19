(function (global) {
  'use strict';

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

  function hashStr(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  var COATS = {
    bay:      { id: 'bay',      name: '鹿毛',     hex: '#8a4824', mane: 0x1a130e },
    dark_bay: { id: 'dark_bay', name: '黒鹿毛',   hex: '#33221a', mane: 0x120d0a },
    chestnut: { id: 'chestnut', name: '栗毛',     hex: '#a85826', mane: 0x6f3112 },
    gray:     { id: 'gray',     name: '芦毛',     hex: '#c2cbd4', mane: 0x6f7b87 },
    black:    { id: 'black',    name: '青毛',     hex: '#1c1f26', mane: 0x0c0d10 },
    white:    { id: 'white',    name: '白毛',     hex: '#f3f1ec', mane: 0xdcd7cd },
    palomino: { id: 'palomino', name: '尾花栗毛', hex: '#c88d42', mane: 0xf1e6cc },
    buckskin: { id: 'buckskin', name: '河原毛',   hex: '#be9a63', mane: 0x1c1712 },
    crimson:  { id: 'crimson',  name: '紅栗毛',   hex: '#8e2d24', mane: 0x47120e },
    indigo:   { id: 'indigo',   name: '蒼青毛',   hex: '#202b40', mane: 0x0e131e }
  };

  // 旧厩舎キー(blackbay)の互換エイリアス
  function resolveCoatId(coatId) {
    if (coatId === 'blackbay') return 'dark_bay';
    return COATS[coatId] ? coatId : 'bay';
  }

  var PATTERNS = {
    solid:     { id: 'solid',     name: '無地',         eccentric: false },
    dapple:    { id: 'dapple',    name: '連銭',         eccentric: false },
    pinto:     { id: 'pinto',     name: 'パイドぶち',   eccentric: true },
    appaloosa: { id: 'appaloosa', name: 'アパルーサ',   eccentric: true },
    brindle:   { id: 'brindle',   name: 'ブリンドル虎', eccentric: true },
    galaxy:    { id: 'galaxy',    name: 'スターダスト', eccentric: true },
    kintsugi:  { id: 'kintsugi',  name: '金継ぎ',       eccentric: true },
    calico:    { id: 'calico',    name: '三毛',         eccentric: true },
    splatter:  { id: 'splatter',  name: 'スプラッシュ', eccentric: true },
    split:     { id: 'split',     name: 'バイカラー',   eccentric: true },
    zebra:     { id: 'zebra',     name: 'ゼブラ縞',     eccentric: true },
    sakura:    { id: 'sakura',    name: '桜吹雪',       eccentric: true }
  };

  var MENKO_PRESETS = [
    { id: 'off',      label: 'なし',       css: null },
    { id: 'charcoal', label: 'チャコール', css: '#272e3a' },
    { id: 'navy',     label: 'ネイビー',   css: '#1b3556' },
    { id: 'bordeaux', label: 'ボルドー',   css: '#641e30' },
    { id: 'sand',     label: 'サンド',     css: '#c2ab85' },
    { id: 'cyan',     label: '水色',       css: '#06b6d4' },
    { id: 'red',      label: '赤',         css: '#dc2626' },
    { id: 'blue',     label: '青',         css: '#2563eb' },
    { id: 'yellow',   label: '黄',         css: '#eab308' },
    { id: 'pink',     label: '桃',         css: '#ec4899' }
  ];

  var coatTexCache = {};
  var swatchUrlCache = {};
  var menkoTexCache = {};
  var clothTexCache = {};

  function renderPatternCanvas(coatId, patternId, size) {
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var g = c.getContext('2d');
    var cid = resolveCoatId(coatId);
    var pid = PATTERNS[patternId] ? patternId : 'solid';
    var cDef = COATS[cid];
    var rng = mulberry32(hashStr(cid + '_' + pid));

    g.fillStyle = cDef.hex;
    g.fillRect(0, 0, size, size);

    g.fillStyle = 'rgba(255,255,255,0.035)';
    for (var n = 0; n < 120; n++) {
      g.fillRect(rng() * size, rng() * size, 2, 4);
    }

    if (pid === 'dapple') {
      for (var d = 0; d < 28; d++) {
        var dx = rng() * size, dy = rng() * size, dr = size * (0.04 + rng() * 0.05);
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = size * 0.015;
        g.beginPath(); g.arc(dx, dy, dr, 0, Math.PI * 2); g.stroke();
      }
    } else if (pid === 'pinto') {
      g.fillStyle = '#f5f2eb';
      for (var p = 0; p < 7; p++) {
        g.beginPath();
        g.ellipse(rng() * size, rng() * size, size * (0.14 + rng() * 0.14), size * (0.10 + rng() * 0.12), rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    } else if (pid === 'appaloosa') {
      g.fillStyle = '#f4f1ea';
      g.fillRect(0, size * 0.45, size, size * 0.55);
      g.fillStyle = cDef.hex;
      for (var a = 0; a < 42; a++) {
        g.beginPath();
        g.arc(rng() * size, size * 0.35 + rng() * size * 0.65, size * (0.015 + rng() * 0.025), 0, Math.PI * 2);
        g.fill();
      }
    } else if (pid === 'brindle') {
      g.strokeStyle = 'rgba(18, 12, 8, 0.46)';
      for (var b = 0; b < 22; b++) {
        var bx = (b / 22) * size;
        g.lineWidth = size * (0.012 + rng() * 0.016);
        g.beginPath();
        g.moveTo(bx, 0);
        g.bezierCurveTo(bx + size * 0.06, size * 0.33, bx - size * 0.06, size * 0.66, bx + size * 0.03, size);
        g.stroke();
      }
    } else if (pid === 'galaxy') {
      var grad = g.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#141933');
      grad.addColorStop(0.5, '#2b1e4a');
      grad.addColorStop(1, '#12263a');
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
      for (var gl = 0; gl < 5; gl++) {
        var rg = g.createRadialGradient(rng() * size, rng() * size, 2, rng() * size, rng() * size, size * 0.35);
        rg.addColorStop(0, gl % 2 === 0 ? 'rgba(147,197,253,0.28)' : 'rgba(216,180,254,0.26)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, size, size);
      }
      g.fillStyle = '#fff9e6';
      for (var st = 0; st < 65; st++) {
        g.beginPath();
        g.arc(rng() * size, rng() * size, 0.7 + rng() * 1.5, 0, Math.PI * 2);
        g.fill();
      }
    } else if (pid === 'kintsugi') {
      g.fillStyle = '#1b1715';
      g.fillRect(0, 0, size, size);
      g.strokeStyle = '#e5bd66';
      for (var k = 0; k < 10; k++) {
        g.lineWidth = 1.2 + rng() * 2.2;
        g.beginPath();
        var kx = rng() * size, ky = 0;
        g.moveTo(kx, ky);
        for (var ks = 0; ks < 6; ks++) {
          kx += (rng() - 0.5) * size * 0.28;
          ky += size / 6;
          g.lineTo(kx, ky);
        }
        g.stroke();
      }
    } else if (pid === 'calico') {
      g.fillStyle = '#f7f4ee';
      g.fillRect(0, 0, size, size);
      var cCols = ['#c2672d', '#24201e'];
      for (var ca = 0; ca < 12; ca++) {
        g.fillStyle = cCols[ca % 2];
        g.beginPath();
        g.ellipse(rng() * size, rng() * size, size * (0.10 + rng() * 0.14), size * (0.08 + rng() * 0.12), rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    } else if (pid === 'splatter') {
      var sCols = ['#e67e22', '#2ec4b6', '#e71d36', '#f4d35e', '#ffffff'];
      for (var sp = 0; sp < 36; sp++) {
        g.fillStyle = sCols[Math.floor(rng() * sCols.length)];
        g.beginPath();
        g.arc(rng() * size, rng() * size, size * (0.015 + rng() * 0.055), 0, Math.PI * 2);
        g.fill();
      }
    } else if (pid === 'split') {
      g.fillStyle = '#f3efe6';
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(size * 0.52, 0); g.lineTo(size * 0.44, size); g.lineTo(0, size);
      g.closePath(); g.fill();
    } else if (pid === 'zebra') {
      g.fillStyle = '#f2f0ea';
      g.fillRect(0, 0, size, size);
      g.fillStyle = '#181a1f';
      for (var z = 0; z < 12; z++) {
        var zx = (z / 12) * size;
        g.beginPath();
        g.moveTo(zx, 0);
        g.lineTo(zx + size * 0.045, 0);
        g.lineTo(zx + size * 0.015, size * 0.5);
        g.lineTo(zx + size * 0.055, size);
        g.lineTo(zx + size * 0.01, size);
        g.lineTo(zx - size * 0.02, size * 0.5);
        g.closePath();
        g.fill();
      }
    } else if (pid === 'sakura') {
      g.fillStyle = '#fbf3f4';
      g.fillRect(0, 0, size, size);
      for (var sk = 0; sk < 42; sk++) {
        g.save();
        g.translate(rng() * size, rng() * size);
        g.rotate(rng() * Math.PI * 2);
        g.fillStyle = sk % 3 === 0 ? '#f4a7b9' : '#f9cad6';
        g.beginPath();
        g.ellipse(0, 0, size * 0.028, size * 0.015, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
    return c;
  }

  function getCoatTexture(coatId, patternId) {
    var cid = resolveCoatId(coatId);
    var pid = PATTERNS[patternId] ? patternId : 'solid';
    var key = cid + '|' + pid;
    if (coatTexCache[key]) return coatTexCache[key];
    var THREE = global.THREE;
    var canvas = renderPatternCanvas(cid, pid, 256);
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.userData = { cached: true };
    coatTexCache[key] = tex;
    return tex;
  }

  function getSwatchUrl(coatId, patternId) {
    var cid = resolveCoatId(coatId);
    var pid = PATTERNS[patternId] ? patternId : 'solid';
    var key = cid + '|' + pid;
    if (swatchUrlCache[key]) return swatchUrlCache[key];
    var canvas = renderPatternCanvas(cid, pid, 48);
    var url = canvas.toDataURL('image/png');
    swatchUrlCache[key] = url;
    return url;
  }

  function resolveMenkoCss(menkoVal) {
    if (!menkoVal || menkoVal === 'off' || menkoVal === 'none') return null;
    if (menkoVal.charAt(0) === '#') return menkoVal;
    for (var i = 0; i < MENKO_PRESETS.length; i++) {
      if (MENKO_PRESETS[i].id === menkoVal) return MENKO_PRESETS[i].css;
    }
    return '#272e3a';
  }

  function getMenkoTexture(menkoVal) {
    var css = resolveMenkoCss(menkoVal);
    if (!css) return null;
    if (menkoTexCache[css]) return menkoTexCache[css];
    var THREE = global.THREE;
    var c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = css;
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 5;
    g.strokeRect(4, 4, 248, 120);
    // 目のくり抜き窓
    g.fillStyle = '#0f172a';
    g.beginPath(); g.arc(72, 62, 16, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(184, 62, 16, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath(); g.arc(72, 62, 17, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(184, 62, 17, 0, Math.PI * 2); g.stroke();
    var tex = new THREE.CanvasTexture(c);
    tex.userData = { cached: true };
    menkoTexCache[css] = tex;
    return tex;
  }

  function getSaddleClothTexture(num, bg, fg) {
    var key = num + '|' + (bg || '#dc2626') + '|' + (fg || '#ffffff');
    if (clothTexCache[key]) return clothTexCache[key];
    var THREE = global.THREE;
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = bg || '#dc2626';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.strokeRect(4, 4, 120, 120);
    g.fillStyle = fg || '#ffffff';
    g.font = '900 72px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(num), 64, 68);
    var tex = new THREE.CanvasTexture(c);
    tex.userData = { cached: true };
    clothTexCache[key] = tex;
    return tex;
  }

  global.EquineCoats = {
    COATS: COATS,
    COAT_IDS: Object.keys(COATS),
    PATTERNS: PATTERNS,
    PATTERN_IDS: Object.keys(PATTERNS),
    MENKO_PRESETS: MENKO_PRESETS,
    resolveCoatId: resolveCoatId,
    resolveMenkoCss: resolveMenkoCss,
    getCoatTexture: getCoatTexture,
    getSwatchUrl: getSwatchUrl,
    getMenkoTexture: getMenkoTexture,
    getSaddleClothTexture: getSaddleClothTexture
  };
})(window);
