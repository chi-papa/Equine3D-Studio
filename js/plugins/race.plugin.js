(function (global) {
  'use strict';

  function clamp(v, mn, mx) { return v < mn ? mn : (v > mx ? mx : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function hash01(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  var TRACK = {
    straight: 170,
    halfS: 85,
    radius: 48,
    turfWidth: 14.5,
    goalX: 58,
    gateX: -54,
    hurdleX: 12
  };
  var TURN_LEN = Math.PI * TRACK.radius;
  var LAP_LEN = TRACK.straight * 2 + TURN_LEN * 2;
  var GOAL_S = TRACK.halfS + TRACK.goalX;
  var SPURT_START_S = -121.5;
  var DIST_SCALE = 1.55;

  var RACES_NEXT_MAP = { r1: 'r2', r2: 'r3', r3: 'r4', r4: 'r1' };

  var SEASONS = [
    { key: 'spring', label: '🌸 春', fogCol: 0xf0e4ee, fogDensity: 0.0010, hemiSky: 0xfff5f9, hemiGnd: 0x3f6212, hemiInt: 0.96, sunCol: 0xfff6e5, sunInt: 1.24, sunOff: [-28, 52, -48], turfTint: 0xf6fff4, pSize: 0.34, pOpacity: 0.88, pFall: 0.80, pDrift: 1.60 },
    { key: 'summer', label: '🌻 夏', fogCol: 0xcbe9ff, fogDensity: 0.0009, hemiSky: 0xe0f2fe, hemiGnd: 0x166534, hemiInt: 0.98, sunCol: 0xffffff, sunInt: 1.32, sunOff: [22, 76, -34],  turfTint: 0xeaffea, pSize: 0.28, pOpacity: 0.65, pFall: 0.14, pDrift: 0.55 },
    { key: 'autumn', label: '🍁 秋', fogCol: 0xe8a87c, fogDensity: 0.0010, hemiSky: 0xfed7aa, hemiGnd: 0x713f12, hemiInt: 0.90, sunCol: 0xffa64d, sunInt: 1.28, sunOff: [16, 26, -64],  turfTint: 0xffe4bd, pSize: 0.36, pOpacity: 0.90, pFall: 1.05, pDrift: 1.90 },
    { key: 'winter', label: '❄️ 冬', fogCol: 0xdceafb, fogDensity: 0.0010, hemiSky: 0xf0f7ff, hemiGnd: 0x475569, hemiInt: 0.94, sunCol: 0xf0f9ff, sunInt: 1.15, sunOff: [-18, 36, -56], turfTint: 0xdbe7e8, pSize: 0.32, pOpacity: 0.92, pFall: 1.20, pDrift: 0.80 }
  ];

  var JRA_STALLS = [
    { num: 1, bg: '#f8fafc', fg: '#111827', hex: 0xf8fafc },
    { num: 2, bg: '#1e293b', fg: '#ffffff', hex: 0x1e293b },
    { num: 3, bg: '#dc2626', fg: '#ffffff', hex: 0xdc2626 },
    { num: 4, bg: '#2563eb', fg: '#ffffff', hex: 0x2563eb },
    { num: 5, bg: '#eab308', fg: '#111827', hex: 0xeab308 },
    { num: 6, bg: '#16a34a', fg: '#ffffff', hex: 0x16a34a },
    { num: 7, bg: '#f97316', fg: '#ffffff', hex: 0xf97316 },
    { num: 8, bg: '#ec4899', fg: '#ffffff', hex: 0xec4899 }
  ];

  // 2Dパノラマ・パーティクル・池のテクスチャキャッシュ（再マウント保護付き）
  var seasonTexCache = {};
  var particleTexCache = {};
  var pondTexCache = {};

  function buildParticleTexture(THREE, seasonKey) {
    if (particleTexCache[seasonKey]) return particleTexCache[seasonKey];
    var c = document.createElement('canvas'); c.width = 64; c.height = 64;
    var g = c.getContext('2d');
    if (seasonKey === 'spring') {
      g.save(); g.translate(32, 32); g.rotate(-0.4);
      var pg = g.createLinearGradient(-14, -18, 14, 18);
      pg.addColorStop(0, '#fff5f9'); pg.addColorStop(0.6, '#ffb7d5'); pg.addColorStop(1, '#f472b6');
      g.fillStyle = pg;
      g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(-18, 8, -20, -14, -4, -20);
      g.lineTo(0, -12); g.lineTo(4, -20); g.bezierCurveTo(20, -14, 18, 8, 0, 20); g.closePath(); g.fill(); g.restore();
    } else if (seasonKey === 'summer') {
      var sg = g.createRadialGradient(32, 32, 2, 32, 32, 26);
      sg.addColorStop(0, 'rgba(255,255,245,1)'); sg.addColorStop(0.4, 'rgba(254,249,195,0.8)'); sg.addColorStop(1, 'rgba(186,230,253,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
    } else if (seasonKey === 'autumn') {
      g.save(); g.translate(32, 34);
      var ag = g.createRadialGradient(0, 0, 2, 0, 0, 24);
      ag.addColorStop(0, '#fde047'); ag.addColorStop(0.5, '#ea580c'); ag.addColorStop(1, '#b91c1c');
      g.fillStyle = ag;
      var angs = [-2.2, -1.1, 0, 1.1, 2.2], lens = [15, 21, 24, 21, 15];
      g.beginPath(); g.moveTo(0, 12);
      for (var i = 0; i < 5; i++) {
        var a = angs[i] - Math.PI / 2, l = lens[i];
        g.lineTo(Math.cos(a - 0.26) * l * 0.45, Math.sin(a - 0.26) * l * 0.45);
        g.lineTo(Math.cos(a) * l, Math.sin(a) * l);
        g.lineTo(Math.cos(a + 0.26) * l * 0.45, Math.sin(a + 0.26) * l * 0.45);
      }
      g.closePath(); g.fill(); g.restore();
    } else {
      var wg = g.createRadialGradient(32, 32, 2, 32, 32, 24);
      wg.addColorStop(0, 'rgba(255,255,255,1)'); wg.addColorStop(0.5, 'rgba(224,242,254,0.8)'); wg.addColorStop(1, 'rgba(224,242,254,0)');
      g.fillStyle = wg; g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.userData = { cached: true };
    particleTexCache[seasonKey] = tex;
    return tex;
  }

  function buildPondTexture(THREE, seasonKey) {
    if (pondTexCache[seasonKey]) return pondTexCache[seasonKey];
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 256);
    if (seasonKey === 'spring') { grad.addColorStop(0, '#7dd3fc'); grad.addColorStop(0.6, '#93c5fd'); grad.addColorStop(1, '#fbcfe8'); }
    else if (seasonKey === 'summer') { grad.addColorStop(0, '#0284c7'); grad.addColorStop(0.5, '#0ea5e9'); grad.addColorStop(1, '#38bdf8'); }
    else if (seasonKey === 'autumn') { grad.addColorStop(0, '#4338ca'); grad.addColorStop(0.55, '#c2410c'); grad.addColorStop(1, '#fbbf24'); }
    else { grad.addColorStop(0, '#64748b'); grad.addColorStop(0.5, '#94a3b8'); grad.addColorStop(1, '#e2e8f0'); }
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2;
    for (var i = 0; i < 16; i++) {
      var y = 16 + i * 14;
      g.beginPath(); g.moveTo(20 + hash01(i * 3.1) * 40, y); g.lineTo(140 + hash01(i * 5.7) * 90, y); g.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.userData = { cached: true };
    pondTexCache[seasonKey] = tex;
    return tex;
  }

  function buildSeasonPanorama(THREE, seasonKey) {
    if (seasonTexCache[seasonKey]) return seasonTexCache[seasonKey];
    var W = 2048, H = 1024, horizonY = 512;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    function drawWrapped(fn) { fn(0); fn(-W); fn(W); }

    var skyGrad = g.createLinearGradient(0, 0, 0, horizonY + 14);
    if (seasonKey === 'spring') {
      skyGrad.addColorStop(0, '#2a6bc0'); skyGrad.addColorStop(0.3, '#5a9ee0'); skyGrad.addColorStop(0.58, '#9bcff5');
      skyGrad.addColorStop(0.8, '#d2e8fa'); skyGrad.addColorStop(0.92, '#f2dfeb'); skyGrad.addColorStop(1, '#f0e4ee');
    } else if (seasonKey === 'summer') {
      skyGrad.addColorStop(0, '#07358c'); skyGrad.addColorStop(0.28, '#1462c6'); skyGrad.addColorStop(0.56, '#3292e8');
      skyGrad.addColorStop(0.8, '#78c8fa'); skyGrad.addColorStop(1, '#cbe9ff');
    } else if (seasonKey === 'autumn') {
      skyGrad.addColorStop(0, '#13183d'); skyGrad.addColorStop(0.24, '#2f3068'); skyGrad.addColorStop(0.46, '#703d66');
      skyGrad.addColorStop(0.68, '#bd4e4f'); skyGrad.addColorStop(0.84, '#e8733a'); skyGrad.addColorStop(0.94, '#f8b952'); skyGrad.addColorStop(1, '#e8a87c');
    } else {
      skyGrad.addColorStop(0, '#1b386b'); skyGrad.addColorStop(0.3, '#3d70a6'); skyGrad.addColorStop(0.6, '#82b2dc');
      skyGrad.addColorStop(0.84, '#c6e0f6'); skyGrad.addColorStop(1, '#dceafb');
    }
    g.fillStyle = skyGrad; g.fillRect(0, 0, W, horizonY + 14);

    var gndGrad = g.createLinearGradient(0, horizonY, 0, H);
    if (seasonKey === 'spring') { gndGrad.addColorStop(0, '#5a9454'); gndGrad.addColorStop(1, '#346632'); }
    else if (seasonKey === 'summer') { gndGrad.addColorStop(0, '#2a7236'); gndGrad.addColorStop(1, '#184a22'); }
    else if (seasonKey === 'autumn') { gndGrad.addColorStop(0, '#78552e'); gndGrad.addColorStop(1, '#422e19'); }
    else { gndGrad.addColorStop(0, '#7a8f96'); gndGrad.addColorStop(1, '#4b5c66'); }
    g.fillStyle = gndGrad; g.fillRect(0, horizonY, W, H - horizonY);

    if (seasonKey === 'spring') {
      for (var sc = 0; sc < 32; sc++) {
        var cx = hash01(sc * 3.1) * W, cy = horizonY - 50 - hash01(sc * 7.3) * 190;
        var rx = 50 + hash01(sc * 5.7) * 95, ry = 4 + hash01(sc * 9.2) * 7;
        drawWrapped(function (ox) {
          var cg = g.createRadialGradient(cx + ox, cy, 1, cx + ox, cy, rx);
          cg.addColorStop(0, 'rgba(255,254,255,0.58)'); cg.addColorStop(0.6, 'rgba(255,244,250,0.20)'); cg.addColorStop(1, 'rgba(255,244,250,0)');
          g.fillStyle = cg; g.beginPath(); g.ellipse(cx + ox, cy, rx, ry, -0.02, 0, Math.PI * 2); g.fill();
        });
      }
    } else if (seasonKey === 'summer') {
      var ccs = [0.18, 0.44, 0.56, 0.80];
      for (var su = 0; su < ccs.length; su++) {
        var bx = ccs[su] * W, by = horizonY - 24;
        drawWrapped(function (ox) {
          for (var p = 0; p < 18; p++) {
            var hf = hash01(su * 17 + p * 5);
            var px = bx + ox + (hash01(su * 13 + p * 3) - 0.5) * 90 * (1.1 - hf * 0.5);
            var py = by - hf * 110, pr = 12 + hash01(su * 19 + p * 7) * 20;
            g.fillStyle = 'rgba(110,146,192,0.38)'; g.beginPath(); g.arc(px + 3, py + pr * 0.25, pr * 0.92, 0, Math.PI * 2); g.fill();
            var pg2 = g.createRadialGradient(px - pr * 0.25, py - pr * 0.3, 2, px, py, pr);
            pg2.addColorStop(0, 'rgba(255,255,252,0.95)'); pg2.addColorStop(0.65, 'rgba(240,248,255,0.82)'); pg2.addColorStop(1, 'rgba(205,228,248,0)');
            g.fillStyle = pg2; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
          }
        });
      }
    } else if (seasonKey === 'autumn') {
      var auX = W * 0.50, auY = horizonY - 64;
      var auG = g.createRadialGradient(auX, auY, 6, auX, auY, 170);
      auG.addColorStop(0, 'rgba(255,252,224,0.94)'); auG.addColorStop(0.25, 'rgba(255,206,108,0.62)');
      auG.addColorStop(0.6, 'rgba(249,115,22,0.20)'); auG.addColorStop(1, 'rgba(249,115,22,0)');
      g.fillStyle = auG; g.beginPath(); g.arc(auX, auY, 170, 0, Math.PI * 2); g.fill();
    } else {
      for (var stIdx = 0; stIdx < 48; stIdx++) {
        g.fillStyle = 'rgba(255,255,255,' + (0.25 + hash01(stIdx * 2.9) * 0.50) + ')';
        g.beginPath(); g.arc(hash01(stIdx * 11.7) * W, hash01(stIdx * 5.3) * (horizonY * 0.36), 1.0 + hash01(stIdx * 8.3) * 0.8, 0, Math.PI * 2); g.fill();
      }
    }

    function drawMountainLayer(baseY, amp, f1, f2, phase, fillStyle, sharp, snowCap) {
      g.beginPath(); g.moveTo(0, horizonY + 8);
      for (var x = 0; x <= W; x += 3) {
        var t = (x / W) * Math.PI * 2;
        var h1 = Math.sin(t * f1 + phase) * 0.52 + Math.sin(t * f2 + phase * 1.7) * 0.30 + Math.sin(t * (f1 + f2) + phase * 0.6) * 0.18;
        var val = Math.abs(h1); if (sharp) val = Math.pow(val, 1.35);
        g.lineTo(x, baseY - val * amp);
      }
      g.lineTo(W, horizonY + 8); g.closePath(); g.fillStyle = fillStyle; g.fill();
      if (snowCap) {
        g.save(); g.clip();
        var sg = g.createLinearGradient(0, baseY - amp, 0, baseY - amp * 0.14);
        sg.addColorStop(0, 'rgba(255,255,255,0.96)'); sg.addColorStop(0.45, 'rgba(226,240,255,0.80)'); sg.addColorStop(1, 'rgba(226,240,255,0)');
        g.fillStyle = sg; g.fillRect(0, baseY - amp - 4, W, amp * 0.92); g.restore();
      }
    }

    if (seasonKey === 'spring') {
      drawMountainLayer(horizonY - 6, 46, 4, 9, 0.6, 'rgba(136,156,208,0.56)', false, false);
      var fujiX = W * 0.50, fujiY = horizonY - 3;
      g.beginPath(); g.moveTo(fujiX - 130, fujiY + 6); g.quadraticCurveTo(fujiX - 46, fujiY - 24, fujiX - 14, fujiY - 84);
      g.lineTo(fujiX + 14, fujiY - 84); g.quadraticCurveTo(fujiX + 46, fujiY - 24, fujiX + 130, fujiY + 6); g.closePath();
      var fg = g.createLinearGradient(fujiX - 80, fujiY - 84, fujiX + 80, fujiY + 6);
      fg.addColorStop(0, '#5a78b8'); fg.addColorStop(0.55, '#8aa4d4'); fg.addColorStop(1, '#d2d8ee');
      g.fillStyle = fg; g.fill();
      g.beginPath(); g.moveTo(fujiX - 14, fujiY - 84); g.lineTo(fujiX + 14, fujiY - 84); g.lineTo(fujiX + 38, fujiY - 48);
      g.lineTo(fujiX + 22, fujiY - 56); g.lineTo(fujiX + 10, fujiY - 44); g.lineTo(fujiX, fujiY - 54);
      g.lineTo(fujiX - 12, fujiY - 42); g.lineTo(fujiX - 24, fujiY - 55); g.lineTo(fujiX - 38, fujiY - 48); g.closePath();
      g.fillStyle = '#f8fbff'; g.fill();
      drawMountainLayer(horizonY + 1, 22, 6, 13, 2.2, '#6c9c72', false, false);
      var skCols = ['#ffdbe8', '#ffc2d9', '#f9a8d4', '#fff2f7', '#f5d0fe'];
      for (var sk = 0; sk < 1600; sk++) {
        g.fillStyle = skCols[sk % skCols.length];
        g.beginPath(); g.arc(hash01(sk * 1.73) * W, horizonY - 1.5 - hash01(sk * 2.91) * 11, 1.2 + hash01(sk * 4.17) * 1.5, 0, Math.PI * 2); g.fill();
      }
    } else if (seasonKey === 'summer') {
      drawMountainLayer(horizonY - 6, 60, 4, 9, 1.1, '#3b7588', false, false);
      drawMountainLayer(horizonY + 1, 38, 6, 13, 2.7, '#246b48', false, false);
      drawMountainLayer(horizonY + 3, 20, 10, 19, 0.9, '#17442d', false, false);
    } else if (seasonKey === 'autumn') {
      drawMountainLayer(horizonY - 6, 56, 4, 8, 0.9, '#4c3c60', false, false);
      var autG = g.createLinearGradient(0, horizonY - 44, 0, horizonY + 6);
      autG.addColorStop(0, '#991b1b'); autG.addColorStop(0.45, '#dc2626'); autG.addColorStop(0.78, '#d97706'); autG.addColorStop(1, '#6b2e0e');
      drawMountainLayer(horizonY + 1, 38, 6, 12, 2.4, autG, false, false);
    } else {
      drawMountainLayer(horizonY - 5, 80, 5, 11, 0.4, '#5a789c', true, true);
      drawMountainLayer(horizonY + 1, 48, 7, 15, 2.1, '#445c78', true, true);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.userData = { cached: true };
    seasonTexCache[seasonKey] = tex;
    return tex;
  }

  // スコープ済みCSS注入
  function ensureStyles() {
    if (document.getElementById('style-race-plugin')) return;
    var css = [
      '.rc-root{position:relative;width:100%;height:100%;color:#f8fafc;}',
      '.rc-glass{background:rgba(15,23,42,0.78);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.16);box-shadow:0 4px 14px rgba(0,0,0,0.35);}',
      '.rc-top{position:absolute;top:max(6px,env(safe-area-inset-top));left:6px;right:6px;display:flex;flex-direction:column;gap:5px;pointer-events:none;}',
      '.rc-trow{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;width:100%;}',
      '.rc-cluster{display:flex;flex-wrap:wrap;align-items:center;gap:5px;pointer-events:auto;}',
      '.rc-pbtn{border:1px solid rgba(255,255,255,0.18);background:rgba(15,23,42,0.84);color:#f8fafc;border-radius:999px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:3px;white-space:nowrap;}',
      '.rc-pbtn.active{background:#0284c7;border-color:#38bdf8;color:#fff;}',
      '.rc-spd{display:inline-flex;border-radius:999px;padding:2px;gap:1px;}',
      '.rc-schip{border:none;background:transparent;color:#cbd5e1;border-radius:999px;padding:3px 7px;font-size:10.5px;font-weight:800;cursor:pointer;}',
      '.rc-schip.active{background:#0ea5e9;color:#fff;}',
      '.rc-hudrow{display:flex;flex-wrap:wrap;align-items:center;gap:5px;pointer-events:none;}',
      '.rc-hud{padding:4px 10px;border-radius:9px;pointer-events:auto;font-size:10.5px;font-weight:800;font-family:monospace;display:inline-flex;flex-wrap:wrap;align-items:center;gap:7px;color:#e2e8f0;}',
      '.rc-acc{color:#fde047;}',
      '.rc-jtag{background:rgba(14,165,233,0.28);border:1px solid rgba(56,189,248,0.55);color:#7dd3fc;padding:1px 6px;border-radius:999px;font-family:sans-serif;font-size:10px;font-weight:800;}',
      '.rc-jtag.hot{background:rgba(239,68,68,0.35);border-color:rgba(248,113,113,0.75);color:#fde047;}',
      '.rc-rbadge{padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#d4b483,#b45309);color:#0b0e14;font-size:10.5px;font-weight:900;pointer-events:auto;}',
      '.rc-gbadge{display:none;pointer-events:auto;width:fit-content;padding:4px 10px;border-radius:8px;background:linear-gradient(135deg,rgba(14,165,233,0.92),rgba(37,99,235,0.92));border:1px solid rgba(255,255,255,0.45);font-size:10.5px;font-weight:900;color:#fff;}',
      '.rc-gbadge.show{display:inline-block;}',
      '.rc-board{position:absolute;right:8px;bottom:56px;width:min(86vw,264px);background:linear-gradient(180deg,#111827 0%,#090d16 100%);border:2px solid #334155;border-radius:10px;padding:7px;box-shadow:0 10px 24px rgba(0,0,0,0.72);opacity:0;transform:translateY(14px) scale(0.96);pointer-events:none;transition:all 0.22s ease;}',
      '.rc-board.show{opacity:1;transform:translateY(0) scale(1);pointer-events:auto;}',
      '.rc-bhead{display:flex;justify-content:space-between;align-items:center;padding-bottom:4px;margin-bottom:4px;border-bottom:1px solid #1e293b;}',
      '.rc-lamps{display:flex;gap:4px;}',
      '.rc-lamp{font-size:10px;font-weight:900;padding:2px 6px;border-radius:4px;background:#1e293b;color:#475569;border:1px solid #334155;}',
      '.rc-lamp.lit-red{background:#dc2626;color:#fff;border-color:#f87171;box-shadow:0 0 10px rgba(239,68,68,0.9);}',
      '.rc-lamp.lit-orange{background:#ea580c;color:#fff;border-color:#fdba74;box-shadow:0 0 10px rgba(249,115,22,0.9);animation:rcPulse 0.55s ease-in-out infinite;}',
      '@keyframes rcPulse{0%,100%{opacity:1;}50%{opacity:0.35;}}',
      '.rc-btitle{font-size:10px;font-weight:800;color:#94a3b8;font-family:monospace;}',
      '.rc-brows{display:flex;flex-direction:column;gap:3px;}',
      '.rc-brow{display:grid;grid-template-columns:24px 26px 1fr auto;align-items:center;gap:5px;background:#020617;border:1px solid #1e293b;border-radius:4px;padding:3px 5px;font-family:monospace;font-size:11px;font-weight:900;}',
      '.rc-brow.hero{border-color:rgba(250,204,21,0.65);background:rgba(30,41,59,0.85);}',
      '.rc-brank{color:#94a3b8;font-size:10px;}',
      '.rc-bnum{display:inline-block;text-align:center;border-radius:3px;font-size:10.5px;padding:1px 0;font-weight:900;}',
      '.rc-bname{color:#e2e8f0;font-size:10px;font-family:sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.rc-bgap{color:#fb923c;text-align:right;font-size:10.5px;white-space:nowrap;}',
      '.rc-bgap.photo-blink{color:#f97316;animation:rcPulse 0.55s ease-in-out infinite;}',
      '.rc-bgap.close-lit{color:#fde047;background:rgba(220,38,38,0.92);padding:1px 5px;border-radius:4px;border:1px solid #f87171;}',
      '.rc-bsub{margin-top:4px;font-size:10px;font-weight:700;color:#cbd5e1;text-align:center;font-family:monospace;}',
      '.rc-bbtns{display:flex;gap:5px;margin-top:5px;}',
      '.rc-bbtn{flex:1;border:none;border-radius:7px;padding:6px 5px;font-size:10.5px;font-weight:900;color:#fff;cursor:pointer;}',
      '.rc-bbtn.replay{background:linear-gradient(135deg,#0284c7,#1d4ed8);}',
      '.rc-bbtn.spurt{background:linear-gradient(135deg,#f97316,#dc2626);}',
      '.rc-bbtn.gold{background:linear-gradient(135deg,#d4b483,#b45309);color:#0b0e14;}',
      '.rc-quick{position:absolute;right:10px;bottom:56px;border:1.5px solid rgba(250,204,21,0.8);background:linear-gradient(135deg,#f97316,#dc2626);color:#fff;border-radius:999px;padding:7px 12px;font-size:11px;font-weight:900;cursor:pointer;box-shadow:0 4px 14px rgba(220,38,38,0.45);}',
      '.rc-bbar{position:absolute;left:50%;transform:translateX(-50%);bottom:8px;display:flex;gap:2px;padding:3px;border-radius:999px;max-width:calc(100vw - 12px);overflow-x:auto;scrollbar-width:none;}',
      '.rc-bbar::-webkit-scrollbar{display:none;}',
      '.rc-mbtn{border:none;background:transparent;color:#cbd5e1;border-radius:999px;padding:6px 8px;font-size:10.5px;font-weight:800;cursor:pointer;white-space:nowrap;flex-shrink:0;}',
      '.rc-mbtn.active{background:linear-gradient(135deg,#0ea5e9,#2563eb);color:#fff;}',
      '.rc-panel{position:absolute;top:calc(max(6px,env(safe-area-inset-top)) + 72px);right:8px;width:min(90vw,290px);border-radius:14px;padding:12px;display:none;max-height:60vh;overflow-y:auto;}',
      '.rc-panel.open{display:block;}',
      '.rc-phead{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:900;color:#fde047;margin-bottom:9px;}',
      '.rc-cx{border:none;background:rgba(255,255,255,0.15);color:#fff;width:24px;height:24px;border-radius:50%;font-size:14px;font-weight:800;cursor:pointer;}',
      '.rc-srow{margin-bottom:9px;}',
      '.rc-slbl{display:flex;justify-content:space-between;font-size:11px;font-weight:700;margin-bottom:3px;}',
      '.rc-srow input[type="range"]{width:100%;accent-color:#38bdf8;}',
      '.rc-diag{padding:6px 8px;border-radius:8px;margin-bottom:9px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);font-size:10.5px;font-weight:700;color:#bae6fd;}',
      '.rc-mtitle{font-size:11px;font-weight:800;color:#cbd5e1;margin:7px 0 5px;}',
      '.rc-mrow{display:flex;flex-wrap:wrap;gap:5px;}',
      '.rc-mchip{border:1.5px solid rgba(255,255,255,0.25);background:rgba(30,41,59,0.9);color:#f8fafc;border-radius:999px;padding:4px 8px;font-size:10px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;}',
      '.rc-mchip.active{border-color:#fde047;background:rgba(2,132,199,0.6);}',
      '.rc-mdot{width:8px;height:8px;border-radius:50%;display:inline-block;border:1px solid #fff;}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'style-race-plugin';
    st.textContent = css;
    document.head.appendChild(st);
  }

  var trackSampleResult = { x: 0, z: 0, tx: 1, tz: 0, nx: 0, nz: 1, yaw: Math.PI * 0.5, curv: 0 };
  function sampleTrack(s, lane, outPos) {
    var ds = ((s % LAP_LEN) + LAP_LEN) % LAP_LEN;
    var x = 0, z = 0, tx = 1, tz = 0, nx = 0, nz = 1, yaw = Math.PI * 0.5, curv = 0;
    var R = TRACK.radius + lane;
    if (ds < TRACK.straight) {
      x = -TRACK.halfS + ds; z = R; tx = 1; tz = 0; nx = 0; nz = 1; yaw = Math.PI * 0.5; curv = 0;
    } else if (ds < TRACK.straight + TURN_LEN) {
      var a1 = ((ds - TRACK.straight) / TURN_LEN) * Math.PI;
      x = TRACK.halfS + Math.sin(a1) * R; z = Math.cos(a1) * R;
      tx = Math.cos(a1); tz = -Math.sin(a1); nx = Math.sin(a1); nz = Math.cos(a1);
      yaw = Math.atan2(tx, tz); curv = 1;
    } else if (ds < TRACK.straight * 2 + TURN_LEN) {
      var d2 = ds - (TRACK.straight + TURN_LEN);
      x = TRACK.halfS - d2; z = -R; tx = -1; tz = 0; nx = 0; nz = -1; yaw = -Math.PI * 0.5; curv = 0;
    } else {
      var th = ((ds - (TRACK.straight * 2 + TURN_LEN)) / TURN_LEN) * Math.PI;
      x = -TRACK.halfS - Math.sin(th) * R; z = -Math.cos(th) * R;
      tx = -Math.cos(th); tz = Math.sin(th); nx = -Math.sin(th); nz = -Math.cos(th);
      yaw = Math.atan2(tx, tz); curv = 1;
    }
    if (outPos) outPos.set(x, 0, z);
    trackSampleResult.x = x; trackSampleResult.z = z;
    trackSampleResult.tx = tx; trackSampleResult.tz = tz;
    trackSampleResult.nx = nx; trackSampleResult.nz = nz;
    trackSampleResult.yaw = yaw; trackSampleResult.curv = curv;
    return trackSampleResult;
  }

  function calcDrivePush(phase) {
    var u = ((phase % 1.0) + 1.0) % 1.0;
    if (u < 0.24) return lerp(0.0, -0.35, smoothstep(0.0, 0.24, u));
    if (u < 0.54) { var t = (u - 0.24) / 0.30; return lerp(-0.35, 1.0, 1.0 - Math.pow(1.0 - t, 2.4)); }
    if (u < 0.68) return lerp(1.0, 0.88, (u - 0.54) / 0.14);
    return lerp(0.88, 0.0, smoothstep(0.68, 1.0, u));
  }

  function formatMargin(dtSec) {
    var len = dtSec * 7.2;
    if (len < 0.08) return { text: 'ハナ', close: true };
    if (len < 0.18) return { text: 'アタマ', close: true };
    if (len < 0.34) return { text: 'クビ', close: true };
    if (len < 0.65) return { text: '1/2', close: false };
    if (len < 0.88) return { text: '3/4', close: false };
    if (len < 1.25) return { text: '1', close: false };
    if (len < 1.75) return { text: '1 1/2', close: false };
    if (len < 2.35) return { text: '2', close: false };
    if (len < 3.2) return { text: '2 1/2', close: false };
    return { text: Math.round(len) + '馬身', close: false };
  }

  var rt = null;

  var RacePlugin = {
    id: 'race',
    name: '競馬場',
    icon: '🏁',
    theme: 'dark',
    defaultFov: 42,
    cameraFar: 1200,
    useShadows: false,

    mount: function (ctx) {
      ensureStyles();
      var THREE = ctx.THREE;
      var Coats = global.EquineCoats;
      var Factory = global.EquineHorseFactory;
      var JockeySys = global.EquineJockeySystem;
      var store = ctx.store;
      var meta = store.state.meta;
      var heroData = store.getActiveStableHorse();

      // 厩舎からの本戦出走チェック
      var officialCtx = null;
      if (ctx.params && ctx.params.official) {
        officialCtx = { race: ctx.params.race, strategy: ctx.params.strategy || '差し', settled: false };
      } else if (store.state.pendingRace) {
        officialCtx = { race: store.state.pendingRace.race, strategy: store.state.pendingRace.strategy || '差し', settled: false };
      }

      var seasonIdx = meta.seasonIdx || 0;

      // 1. シーン・照明・2Dパノラマ・季節パーティクル
      ctx.scene.background = new THREE.Color(0xf0e4ee);
      ctx.scene.fog = new THREE.FogExp2(0xf0e4ee, 0.0010);

      var hemiLight = new THREE.HemisphereLight(0xfff5f9, 0x3f6212, 0.96);
      ctx.scene.add(hemiLight);
      var sunLight = new THREE.DirectionalLight(0xfff6e5, 1.24);
      sunLight.position.set(-28, 52, -48);
      ctx.scene.add(sunLight);

      var skyDomeMat = new THREE.MeshBasicMaterial({
        map: buildSeasonPanorama(THREE, SEASONS[seasonIdx].key),
        side: THREE.BackSide, depthWrite: false, fog: false
      });
      var skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 40, 24), skyDomeMat);
      skyDome.rotation.y = Math.PI / 2; skyDome.renderOrder = -10;
      ctx.scene.add(skyDome);

      var P_COUNT = 160;
      var pPositions = new Float32Array(P_COUNT * 3);
      var pSeeds = new Float32Array(P_COUNT);
      for (var pi = 0; pi < P_COUNT; pi++) {
        pPositions[pi * 3] = (Math.random() - 0.5) * 60;
        pPositions[pi * 3 + 1] = Math.random() * 14 + 0.5;
        pPositions[pi * 3 + 2] = (Math.random() - 0.5) * 60;
        pSeeds[pi] = Math.random() * Math.PI * 2;
      }
      var pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
      var pMat = new THREE.PointsMaterial({
        map: buildParticleTexture(THREE, SEASONS[seasonIdx].key),
        color: 0xffffff, size: 0.34, transparent: true, opacity: 0.88, alphaTest: 0.04, depthWrite: false
      });
      var seasonParticles = new THREE.Points(pGeo, pMat);
      seasonParticles.frustumCulled = false;
      ctx.scene.add(seasonParticles);

      // 2. オーバル競馬場・全周JRA白ラチ・池・3Dターフビジョン・ゴール板・スタンド
      var tc = document.createElement('canvas'); tc.width = 256; tc.height = 256;
      var tg = tc.getContext('2d');
      for (var ti = 0; ti < 8; ti++) { tg.fillStyle = (ti % 2 === 0) ? '#2f8a3c' : '#389e46'; tg.fillRect(ti * 32, 0, 32, 256); }
      tg.fillStyle = 'rgba(255,255,255,0.04)';
      for (var tn = 0; tn < 500; tn++) tg.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      var turfTex = new THREE.CanvasTexture(tc);
      turfTex.wrapS = THREE.RepeatWrapping; turfTex.wrapT = THREE.RepeatWrapping; turfTex.repeat.set(58, 58);

      var groundMat = new THREE.MeshLambertMaterial({ map: turfTex, color: 0xf6fff4 });
      var groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(760, 760), groundMat);
      groundMesh.rotation.x = -Math.PI / 2; groundMesh.position.y = -0.02;
      ctx.scene.add(groundMesh);

      function buildOvalRing(innerR, outerR, yPos, mat) {
        var segs = 220, verts = [], indices = [], pIn = new THREE.Vector3(), pOut = new THREE.Vector3();
        for (var i = 0; i <= segs; i++) {
          var s = (i / segs) * LAP_LEN;
          sampleTrack(s, innerR - TRACK.radius, pIn);
          sampleTrack(s, outerR - TRACK.radius, pOut);
          verts.push(pIn.x, yPos, pIn.z, pOut.x, yPos, pOut.z);
          if (i < segs) { var b = i * 2; indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geo.setIndex(indices); geo.computeVertexNormals();
        return new THREE.Mesh(geo, mat);
      }

      var HALF_W = TRACK.turfWidth * 0.5, INNER_R = TRACK.radius - HALF_W, OUTER_R = TRACK.radius + HALF_W;
      ctx.scene.add(buildOvalRing(28.5, 38.2, 0.01, new THREE.MeshLambertMaterial({ color: 0xc8a97e })));
      ctx.scene.add(buildOvalRing(INNER_R - 0.12, INNER_R + 0.18, 0.025, new THREE.MeshBasicMaterial({ color: 0xffffff })));

      var railMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      var RAIL_SEGS = 220, dummyObj = new THREE.Object3D(), pA = new THREE.Vector3(), pB = new THREE.Vector3();
      var mainRailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.18, 1.0), railMat, RAIL_SEGS * 2);
      var subRailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.10, 0.10, 1.0), railMat, RAIL_SEGS * 2);
      var rIdx = 0, railLanes = [-HALF_W, HALF_W];
      for (var rl = 0; rl < 2; rl++) {
        for (var i = 0; i < RAIL_SEGS; i++) {
          sampleTrack((i / RAIL_SEGS) * LAP_LEN, railLanes[rl], pA);
          sampleTrack(((i + 1) / RAIL_SEGS) * LAP_LEN, railLanes[rl], pB);
          var segLen = pA.distanceTo(pB) + 0.06, yawSeg = Math.atan2(pB.x - pA.x, pB.z - pA.z);
          dummyObj.position.set((pA.x + pB.x) * 0.5, 1.05, (pA.z + pB.z) * 0.5);
          dummyObj.rotation.set(0, yawSeg, 0); dummyObj.scale.set(1, 1, segLen); dummyObj.updateMatrix();
          mainRailInst.setMatrixAt(rIdx, dummyObj.matrix);
          dummyObj.position.y = 0.55; dummyObj.updateMatrix();
          subRailInst.setMatrixAt(rIdx, dummyObj.matrix);
          rIdx++;
        }
      }
      mainRailInst.instanceMatrix.needsUpdate = true; subRailInst.instanceMatrix.needsUpdate = true;
      ctx.scene.add(mainRailInst, subRailInst);

      var POST_N = Math.floor(LAP_LEN / 3.5);
      var postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.075, 1.12, 6), railMat, POST_N * 2);
      var pIdx = 0;
      for (var pl = 0; pl < 2; pl++) {
        for (var pi2 = 0; pi2 < POST_N; pi2++) {
          sampleTrack((pi2 / POST_N) * LAP_LEN, railLanes[pl], pA);
          dummyObj.position.set(pA.x, 0.56, pA.z); dummyObj.rotation.set(0, 0, 0); dummyObj.scale.set(1, 1, 1); dummyObj.updateMatrix();
          postInst.setMatrixAt(pIdx++, dummyObj.matrix);
        }
      }
      postInst.instanceMatrix.needsUpdate = true; ctx.scene.add(postInst);

      var pondMat = new THREE.MeshLambertMaterial({ map: buildPondTexture(THREE, SEASONS[seasonIdx].key) });
      var pondMesh = new THREE.Mesh(new THREE.CircleGeometry(20, 32), pondMat);
      pondMesh.rotation.x = -Math.PI / 2; pondMesh.position.set(-22, 0.03, 0); ctx.scene.add(pondMesh);

      // 3Dターフビジョン
      var board3DCanvas = document.createElement('canvas'); board3DCanvas.width = 512; board3DCanvas.height = 256;
      var board3DCtx = board3DCanvas.getContext('2d');
      var board3DTex = new THREE.CanvasTexture(board3DCanvas);
      function draw3DBoard(statusText, rows, confirmed, photoBlink) {
        var g = board3DCtx;
        g.fillStyle = '#090d16'; g.fillRect(0, 0, 512, 256);
        g.strokeStyle = '#334155'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 250);
        g.fillStyle = '#111827'; g.fillRect(8, 8, 496, 44);
        g.fillStyle = confirmed ? '#dc2626' : '#1e293b'; g.fillRect(18, 15, 72, 30);
        g.fillStyle = confirmed ? '#ffffff' : '#64748b'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('確定', 54, 36);
        g.fillStyle = photoBlink ? '#ea580c' : '#1e293b'; g.fillRect(98, 15, 72, 30);
        g.fillStyle = photoBlink ? '#ffffff' : '#64748b'; g.fillText('写真', 134, 36);
        g.fillStyle = '#fde047'; g.textAlign = 'right'; g.font = 'bold 18px monospace';
        g.fillText(statusText || 'G1 着順掲示板', 492, 36);
        if (rows && rows.length) {
          for (var i = 0; i < Math.min(5, rows.length); i++) {
            var r = rows[i], y = 66 + i * 36;
            g.fillStyle = '#020617'; g.fillRect(16, y, 480, 30);
            g.fillStyle = '#94a3b8'; g.textAlign = 'left'; g.font = 'bold 18px monospace'; g.fillText((i + 1) + '着', 26, y + 21);
            g.fillStyle = r.numBg; g.fillRect(78, y + 3, 36, 24);
            g.fillStyle = r.numFg; g.textAlign = 'center'; g.fillText(String(r.num), 96, y + 21);
            g.fillStyle = '#f8fafc'; g.textAlign = 'left'; g.font = 'bold 17px sans-serif'; g.fillText(r.name, 128, y + 21);
            g.fillStyle = r.isClose ? '#fde047' : '#fb923c'; g.textAlign = 'right'; g.font = 'bold 18px monospace'; g.fillText(r.gap, 484, y + 21);
          }
        } else {
          g.fillStyle = '#64748b'; g.textAlign = 'center'; g.font = 'bold 26px sans-serif';
          g.fillText(officialCtx ? officialCtx.race.name : 'JRA G1 LIVE', 256, 155);
        }
        board3DTex.needsUpdate = true;
      }
      draw3DBoard(officialCtx ? officialCtx.race.name : 'G1 着順掲示板', null, false, false);

      var b3Group = new THREE.Group(); b3Group.position.set(36, 0, -4);
      var tvPillarMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
      var b3L = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.5, 0.8), tvPillarMat); b3L.position.set(-5.8, 3.75, 0); b3Group.add(b3L);
      var b3R = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.5, 0.8), tvPillarMat); b3R.position.set(5.8, 3.75, 0); b3Group.add(b3R);
      var b3F = new THREE.Mesh(new THREE.BoxGeometry(14.8, 7.8, 0.7), new THREE.MeshLambertMaterial({ color: 0x0f172a })); b3F.position.set(0, 9.2, 0); b3Group.add(b3F);
      var b3S = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 7.0), new THREE.MeshBasicMaterial({ map: board3DTex })); b3S.position.set(0, 9.2, 0.38); b3Group.add(b3S);
      ctx.scene.add(b3Group);

      // ハロン棒＆ゴール板
      var furlongDists = [400, 300, 200, 100];
      var fRedMat = new THREE.MeshLambertMaterial({ color: 0xef4444 }), fWhtMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      for (var fi = 0; fi < furlongDists.length; fi++) {
        var fs = GOAL_S - (furlongDists[fi] / DIST_SCALE), isRed = (furlongDists[fi] === 200 || furlongDists[fi] === 400);
        var fSides = [-HALF_W - 0.9, HALF_W + 0.9];
        for (var fsi = 0; fsi < 2; fsi++) {
          var fInfo = sampleTrack(fs, fSides[fsi], pA);
          var fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 8), railMat); fPole.position.set(pA.x, 1.35, pA.z); ctx.scene.add(fPole);
          var fDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 16), isRed ? fRedMat : fWhtMat);
          fDisc.rotation.z = Math.PI / 2; fDisc.rotation.y = fInfo.yaw; fDisc.position.set(pA.x, 2.75, pA.z); ctx.scene.add(fDisc);
        }
      }

      var goalW = new THREE.Mesh(new THREE.PlaneGeometry(0.80, TRACK.turfWidth), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      goalW.rotation.x = -Math.PI / 2; goalW.position.set(TRACK.goalX, 0.03, TRACK.radius); ctx.scene.add(goalW);
      var goalR = new THREE.Mesh(new THREE.PlaneGeometry(0.16, TRACK.turfWidth), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
      goalR.rotation.x = -Math.PI / 2; goalR.position.set(TRACK.goalX, 0.04, TRACK.radius); ctx.scene.add(goalR);

      function buildGoalPost(zPos) {
        var gp = new THREE.Group(); gp.position.set(TRACK.goalX, 0, zPos);
        var base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 1.1), fWhtMat); base.position.y = 0.3; gp.add(base);
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.6, 10), new THREE.MeshLambertMaterial({ color: 0xdc2626 })); pole.position.y = 2.6; gp.add(pole);
        var ring = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.18, 20), new THREE.MeshLambertMaterial({ color: 0xfacc15 })); ring.rotation.x = Math.PI / 2; ring.position.y = 4.9; gp.add(ring);
        var disc = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.70, 0.22, 20), new THREE.MeshLambertMaterial({ color: 0xdc2626 })); disc.rotation.x = Math.PI / 2; disc.position.y = 4.9; gp.add(disc);
        ctx.scene.add(gp);
      }
      buildGoalPost(INNER_R - 1.1); buildGoalPost(OUTER_R + 1.1);

      var standGroup = new THREE.Group(); standGroup.position.set(16, 0, 86);
      var sBase = new THREE.Mesh(new THREE.BoxGeometry(118, 14, 14), new THREE.MeshLambertMaterial({ color: 0x334155 })); sBase.position.set(0, 7, 4); standGroup.add(sBase);
      var sSeat = new THREE.Mesh(new THREE.BoxGeometry(116, 8, 8), new THREE.MeshLambertMaterial({ color: 0x475569 })); sSeat.position.set(0, 4, -2); standGroup.add(sSeat);
      var standRoofMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9, transparent: true, opacity: 1.0 });
      var sRoof = new THREE.Mesh(new THREE.BoxGeometry(122, 1.0, 18), standRoofMat); sRoof.position.set(0, 15.5, -1); standGroup.add(sRoof);
      ctx.scene.add(standGroup);

      // 障害ハードル＆8枠スターティングゲート
      var hurdleGroup = new THREE.Group();
      var hBar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 14), new THREE.MeshLambertMaterial({ color: 0x166534 })); hBar.position.set(0, 0.58, 0); hurdleGroup.add(hBar);
      var hTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 14.2), new THREE.MeshLambertMaterial({ color: 0xfacc15 })); hTop.position.set(0, 1.18, 0); hurdleGroup.add(hTop);
      hurdleGroup.position.set(TRACK.hurdleX, 0, TRACK.radius); hurdleGroup.visible = false; ctx.scene.add(hurdleGroup);

      var gateGroup = new THREE.Group(); gateGroup.position.set(TRACK.gateX, 0, TRACK.radius);
      var STALL_W = 1.88, GATE_TOTAL_W = STALL_W * 8, gateDoors = [], gateLamps = [];
      var gateFrameMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      var trussTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.30, GATE_TOTAL_W + 1.4), gateFrameMat); trussTop.position.set(0, 3.30, 0); gateGroup.add(trussTop);
      for (var si = 0; si < 8; si++) {
        var st = JRA_STALLS[si], zCenter = -GATE_TOTAL_W * 0.5 + (si + 0.5) * STALL_W;
        var colorMat = new THREE.MeshLambertMaterial({ color: st.hex });
        var plateMat = new THREE.MeshBasicMaterial({ map: Coats.getSaddleClothTexture(st.num, st.bg, st.fg) });
        var div = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.10), gateFrameMat); div.position.set(0, 1.1, zCenter - STALL_W * 0.5); gateGroup.add(div);
        if (si === 7) { var divL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.10), gateFrameMat); divL.position.set(0, 1.1, zCenter + STALL_W * 0.5); gateGroup.add(divL); }
        var tBar = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.28, STALL_W - 0.06), colorMat); tBar.position.set(0, 2.92, zCenter); gateGroup.add(tBar);
        var fPl = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), plateMat); fPl.rotation.y = Math.PI / 2; fPl.position.set(1.66, 2.82, zCenter); gateGroup.add(fPl);
        var bPl = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), plateMat); bPl.rotation.y = -Math.PI / 2; bPl.position.set(-1.66, 2.82, zCenter); gateGroup.add(bPl);
        var lMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lMat); lamp.position.set(1.68, 3.42, zCenter); gateGroup.add(lamp); gateLamps.push(lMat);
        var dW = STALL_W * 0.46;
        var lpiv = new THREE.Group(); lpiv.position.set(1.55, 0, zCenter - STALL_W * 0.46);
        var lm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.62, dW), gateFrameMat); lm.position.set(0, 0.92, dW * 0.5); lpiv.add(lm);
        var la = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.32, dW), colorMat); la.position.set(0, 1.56, dW * 0.5); lpiv.add(la); gateGroup.add(lpiv);
        var rpiv = new THREE.Group(); rpiv.position.set(1.55, 0, zCenter + STALL_W * 0.46);
        var rm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.62, dW), gateFrameMat); rm.position.set(0, 0.92, -dW * 0.5); rpiv.add(rm);
        var ra = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.32, dW), colorMat); ra.position.set(0, 1.56, -dW * 0.5); rpiv.add(ra); gateGroup.add(rpiv);
        gateDoors.push({ left: lpiv, right: rpiv });
      }
      gateGroup.visible = false; ctx.scene.add(gateGroup);

      // 3. 出走馬5頭（#7に自分の愛馬を連動＋ライバル4頭）＆18頭対応IK騎手
      var heroSilks = heroData.silksIdx || 0;
      var HORSE_SPECS = [
        { num: 7, name: heroData.name, data: heroData, silks: heroSilks, style: heroData.riderStyle || 'classic', stall: 3, cornerLane: -2.8, straightLane:  2.4, numBg: '#dc2626', numFg: '#ffffff', hero: true },
        { num: 2, name: 'クリムゾンフレア', data: { coat: 'crimson',  pattern: 'solid',  blaze: 2, socks: [1,1,0,0], tack: { menko: 'red' } },      silks: 1, style: 'euro',  stall: 2, cornerLane: -5.2, straightLane: -3.8, numBg: '#1e293b', numFg: '#ffffff', hero: false },
        { num: 4, name: 'シルバーウインド', data: { coat: 'gray',     pattern: 'dapple', blaze: 1, socks: [0,0,1,1], tack: { menko: 'blue' } },     silks: 2, style: 'jpn',   stall: 4, cornerLane: -3.9, straightLane: -1.6, numBg: '#2563eb', numFg: '#ffffff', hero: false },
        { num: 9, name: 'ミッドナイトキング', data: { coat: 'black',  pattern: 'kintsugi', blaze: 0, socks: [0,0,0,0], tack: { menko: 'charcoal' } }, silks: 3, style: 'tempo', stall: 5, cornerLane: -1.7, straightLane:  0.4, numBg: '#eab308', numFg: '#111827', hero: false },
        { num: 5, name: 'スノーミラージュ', data: { coat: 'white',    pattern: 'sakura', blaze: 0, socks: [0,0,0,0], tack: { menko: 'pink' } },     silks: 4, style: 'power', stall: 6, cornerLane: -0.4, straightLane:  4.2, numBg: '#16a34a', numFg: '#ffffff', hero: false }
      ];

      var horses = [];
      for (var hi = 0; hi < HORSE_SPECS.length; hi++) {
        var sp = HORSE_SPECS[hi];
        var rig = Factory.buildHorse({ materialType: 'lambert', dropShadow: false, showRaceTack: true });
        Factory.applyHorseData(rig, sp.data, {
          isFoal: false, allowTack: true, showRaceTack: true,
          saddleNum: sp.num, numBg: sp.numBg, numFg: sp.numFg
        });
        ctx.scene.add(rig.root);
        horses.push({
          spec: sp,
          rig: rig,
          styleDef: JockeySys.RIDER_STYLES[sp.style] || JockeySys.RIDER_STYLES.classic,
          jockey: {
            silksIdx: sp.silks % JockeySys.SILKS_PRESETS.length,
            driveLevel: 0, whipHand: 'R', glanceTimer: 0, glanceDir: 1,
            glanceDoneCorner: false, glanceDoneStraight: false,
            actionLabel: '馬なり', actionHot: false,
            curLatX: 0, curLatLean: 0, curLean: 0.72, curSeatY: 1.72, curSeatZ: 0.02
          },
          s: 0, lane: sp.cornerLane, prevLane: sp.cornerLane, speed: 17.5,
          phase: Math.random(), finished: false, finishTime: 0, finishRank: 0,
          gateReaction: 0.15, gateLaunched: false, jumpY: 0, jumpPitch: 0
        });
      }
      var heroHorse = horses[0];
      var jockeySystem = JockeySys.create(ctx.scene, horses, 18);

      // 4. HUD構築
      var menkoChipsHtml = '';
      for (var mc = 0; mc < Coats.MENKO_PRESETS.length; mc++) {
        var mp = Coats.MENKO_PRESETS[mc];
        menkoChipsHtml += '<button class="rc-mchip ' + (heroData.tack.menko === mp.id ? 'active' : '') + '" data-action="menko" data-id="' + mp.id + '" type="button">' +
          (mp.css ? '<span class="rc-mdot" style="background:' + mp.css + '"></span>' : '') + mp.label + '</button>';
      }
      var silksChipsHtml = '';
      for (var sk = 0; sk < JockeySys.SILKS_PRESETS.length; sk++) {
        var skp = JockeySys.SILKS_PRESETS[sk];
        silksChipsHtml += '<button class="rc-mchip ' + (heroSilks === sk ? 'active' : '') + '" data-action="silks" data-id="' + sk + '" type="button">' +
          '<span class="rc-mdot" style="background:' + skp.dot + '"></span>' + skp.label + '</button>';
      }

      ctx.hudRoot.innerHTML =
        '<div class="rc-root">' +
          '<div class="rc-top">' +
            '<div class="rc-trow">' +
              '<div class="rc-cluster">' +
                '<button id="rc-pause" class="rc-pbtn" data-action="pause" type="button">⏸</button>' +
                '<div class="rc-glass rc-spd">' +
                  '<button class="rc-schip active" data-action="speed" data-id="1.0" type="button">1x</button>' +
                  '<button class="rc-schip" data-action="speed" data-id="0.5" type="button">0.5x</button>' +
                  '<button class="rc-schip" data-action="speed" data-id="0.25" type="button">0.25x</button>' +
                '</div>' +
                '<button id="rc-sound" class="rc-pbtn" data-action="sound" type="button">🔇</button>' +
              '</div>' +
              '<div class="rc-cluster">' +
                '<button class="rc-pbtn" data-action="toggle-panel" type="button">💪 装備</button>' +
                '<button id="rc-season" class="rc-pbtn" data-action="season" type="button">🌸 春</button>' +
              '</div>' +
            '</div>' +
            '<div class="rc-hudrow">' +
              (officialCtx ? '<span class="rc-rbadge">🏆 ' + officialCtx.race.name + ' · 作戦:' + officialCtx.strategy + '</span>' : '') +
              '<div class="rc-glass rc-hud">' +
                '<span id="rc-dist" class="rc-acc">4角 / 残 410m</span>' +
                '<span><span id="rc-spd" class="rc-acc">64.0</span> km/h</span>' +
                '<span>先頭 <span id="rc-lead" class="rc-acc">#7</span></span>' +
                '<span id="rc-jk" class="rc-jtag">馬なり</span>' +
              '</div>' +
            '</div>' +
            '<div id="rc-gbadge" class="rc-gbadge"></div>' +
          '</div>' +
          '<div id="rc-board" class="rc-board">' +
            '<div class="rc-bhead">' +
              '<div class="rc-lamps"><span id="rc-lconf" class="rc-lamp">確定</span><span id="rc-lphoto" class="rc-lamp">写真</span></div>' +
              '<span class="rc-btitle">' + (officialCtx ? officialCtx.race.name : 'G1 着順掲示板') + '</span>' +
            '</div>' +
            '<div id="rc-brows" class="rc-brows"></div>' +
            '<div id="rc-bsub" class="rc-bsub">着順集計中...</div>' +
            '<div class="rc-bbtns">' +
              '<button class="rc-bbtn replay" data-action="replay" type="button">🚁 0.25x</button>' +
              (officialCtx
                ? '<button class="rc-bbtn gold" data-action="return-stable" type="button">🏇 厩舎へ戻る</button>'
                : '<button class="rc-bbtn spurt" data-action="respur" type="button">⚡ もう一回</button>') +
            '</div>' +
          '</div>' +
          '<button id="rc-quick" class="rc-quick ui-interactive" data-action="quick" type="button">⚡ もう一回</button>' +
          '<div class="rc-glass rc-bbar ui-interactive">' +
            '<button class="rc-mbtn active" data-action="mode" data-id="spurt" type="button">🔥 スパート</button>' +
            '<button class="rc-mbtn" data-action="mode" data-id="gate" type="button">🚪 ゲート</button>' +
            '<button class="rc-mbtn" data-action="mode" data-id="hurdle" type="button">🚧 障害</button>' +
            '<button class="rc-mbtn" data-action="mode" data-id="parallel" type="button">🐎 並走</button>' +
            '<button class="rc-mbtn" data-action="mode" data-id="trot" type="button">🐾 速歩</button>' +
            '<button class="rc-mbtn" data-action="mode" data-id="idle" type="button">🧘 待機</button>' +
          '</div>' +
          '<div id="rc-panel" class="rc-glass rc-panel ui-interactive">' +
            '<div class="rc-phead"><span>💪 ' + heroData.name + ' (#7)</span><button class="rc-cx" data-action="toggle-panel" type="button">×</button></div>' +
            '<div class="rc-srow"><div class="rc-slbl"><span>前脚の筋肉</span><span id="rc-fval">' + heroData.foreMuscle.toFixed(2) + 'x</span></div><input id="rc-fsl" type="range" min="0.75" max="1.45" step="0.05" value="' + heroData.foreMuscle + '"/></div>' +
            '<div class="rc-srow"><div class="rc-slbl"><span>後ろ脚の筋肉</span><span id="rc-hval">' + heroData.hindMuscle.toFixed(2) + 'x</span></div><input id="rc-hsl" type="range" min="0.75" max="1.45" step="0.05" value="' + heroData.hindMuscle + '"/></div>' +
            '<div id="rc-diag" class="rc-diag"></div>' +
            '<div class="rc-mtitle">🎭 メンコカラー</div><div class="rc-mrow">' + menkoChipsHtml + '</div>' +
            '<div class="rc-mtitle">👕 ジョッキー勝負服</div><div class="rc-mrow">' + silksChipsHtml + '</div>' +
          '</div>' +
        '</div>';

      // 5. レース状態＆関数群
      var state = {
        mode: 'spurt',
        paused: false,
        timeScale: 1.0,
        raceTime: 0,
        finishedCount: 0,
        hoofTimer: 0,
        gateState: 'closed',
        gateTimer: 0,
        gateDoorAngle: 0,
        gateDoorVel: 0,
        snapCamera: true,
        board: { active: false, finishClock: 0, shown: false, photoNeeded: false, confirmed: false, rows: [] }
      };

      function syncSoundBtn() {
        var b = document.getElementById('rc-sound');
        if (!b) return;
        b.textContent = ctx.audio.enabled ? '🔊' : '🔇';
        b.classList.toggle('active', !!ctx.audio.enabled);
      }

      function applySeason(idx) {
        seasonIdx = ((idx % SEASONS.length) + SEASONS.length) % SEASONS.length;
        meta.seasonIdx = seasonIdx; store.save();
        var s = SEASONS[seasonIdx];
        document.getElementById('rc-season').textContent = s.label;
        skyDomeMat.map = buildSeasonPanorama(THREE, s.key); skyDomeMat.needsUpdate = true;
        ctx.scene.fog.color.setHex(s.fogCol); ctx.scene.fog.density = s.fogDensity; ctx.scene.background.setHex(s.fogCol);
        hemiLight.color.setHex(s.hemiSky); hemiLight.groundColor.setHex(s.hemiGnd); hemiLight.intensity = s.hemiInt;
        sunLight.color.setHex(s.sunCol); sunLight.intensity = s.sunInt; sunLight.position.set(s.sunOff[0], s.sunOff[1], s.sunOff[2]);
        groundMat.color.setHex(s.turfTint);
        pondMat.map = buildPondTexture(THREE, s.key); pondMat.needsUpdate = true;
        pMat.map = buildParticleTexture(THREE, s.key); pMat.size = s.pSize; pMat.opacity = s.pOpacity; pMat.needsUpdate = true;
      }

      function applyHeroVisuals() {
        Factory.applyHorseData(heroHorse.rig, heroData, {
          isFoal: false, allowTack: true, showRaceTack: true,
          saddleNum: 7, numBg: '#dc2626', numFg: '#ffffff'
        });
        var f = heroData.foreMuscle, h = heroData.hindMuscle;
        var diag = document.getElementById('rc-diag');
        if (diag) {
          diag.textContent = (h >= 1.25 && f >= 1.20) ? '超パワー型（ロケットスタート＆豪快な末脚）'
            : (h >= 1.25 ? '追い込み末脚特化型（トモ＆下腿強化で直線突き抜け）'
            : (f >= 1.25 ? '先行スピード型（胸前＆前腕強化で好スタート）'
            : (h <= 0.85 ? '軽量スレンダー型（終盤やや苦戦・接戦向け）' : 'バランス型サラブレッド（末脚標準・接戦仕様）')));
        }
      }

      function hideBoard() {
        state.board = { active: false, finishClock: 0, shown: false, photoNeeded: false, confirmed: false, rows: [] };
        document.getElementById('rc-board').classList.remove('show');
        document.getElementById('rc-lconf').className = 'rc-lamp';
        document.getElementById('rc-lphoto').className = 'rc-lamp';
        draw3DBoard(officialCtx ? officialCtx.race.name : 'G1 着順掲示板', null, false, false);
      }

      function resetMode(newMode) {
        state.mode = newMode;
        state.raceTime = 0;
        state.finishedCount = 0;
        hideBoard();
        document.getElementById('rc-gbadge').classList.remove('show');
        gateGroup.visible = (newMode === 'gate');
        hurdleGroup.visible = (newMode === 'hurdle');

        var mBtns = ctx.hudRoot.querySelectorAll('.rc-mbtn');
        for (var i = 0; i < mBtns.length; i++) mBtns[i].classList.toggle('active', mBtns[i].getAttribute('data-id') === newMode);

        var qBtn = document.getElementById('rc-quick');
        qBtn.style.display = 'inline-block';

        // 作戦による4角スタート位置の微調整（公式戦時）
        var stratOff = 0;
        if (officialCtx) {
          if (officialCtx.strategy === '逃げ') stratOff = 5.5;
          else if (officialCtx.strategy === '先行') stratOff = 2.6;
          else if (officialCtx.strategy === '追込') stratOff = -2.4;
        }

        for (var h = 0; h < horses.length; h++) {
          var hr = horses[h];
          hr.jockey.driveLevel = 0; hr.jockey.whipHand = 'R'; hr.jockey.glanceTimer = 0;
          hr.jockey.glanceDoneCorner = false; hr.jockey.glanceDoneStraight = false;
          hr.jockey.actionLabel = '馬なり'; hr.jockey.actionHot = false;
          hr.finished = false; hr.finishTime = 0; hr.finishRank = 0;
        }

        if (newMode === 'spurt') {
          qBtn.textContent = '⚡ もう一回';
          var cStarts = [SPURT_START_S - 2.8 + stratOff, SPURT_START_S + 3.2, SPURT_START_S + 1.4, SPURT_START_S - 0.6, SPURT_START_S - 4.2];
          for (var h1 = 0; h1 < horses.length; h1++) {
            horses[h1].s = cStarts[h1]; horses[h1].lane = horses[h1].spec.cornerLane; horses[h1].prevLane = horses[h1].lane; horses[h1].speed = 17.5;
          }
        } else if (newMode === 'gate') {
          state.gateState = 'closed'; state.gateTimer = 0; state.gateDoorAngle = 0; state.gateDoorVel = 0;
          qBtn.textContent = '⚡ 今すぐ開門！';
          var gateS = TRACK.halfS + TRACK.gateX;
          for (var h2 = 0; h2 < horses.length; h2++) {
            var hr2 = horses[h2];
            hr2.s = gateS - 0.5; hr2.lane = -GATE_TOTAL_W * 0.5 + (hr2.spec.stall - 0.5) * STALL_W;
            hr2.prevLane = hr2.lane; hr2.speed = 0; hr2.gateLaunched = false;
            hr2.gateReaction = hr2.spec.hero ? clamp(0.18 - (heroData.foreMuscle - 1.0) * 0.25, 0.04, 0.30) : (0.10 + h2 * 0.04);
          }
        } else if (newMode === 'hurdle') {
          qBtn.textContent = '⚡ もう一回';
          var hS = TRACK.halfS + TRACK.hurdleX;
          for (var h3 = 0; h3 < horses.length; h3++) {
            horses[h3].s = hS - 28 + (h3 === 0 ? 1.5 : -h3 * 1.4); horses[h3].lane = horses[h3].spec.straightLane * 0.65;
            horses[h3].prevLane = horses[h3].lane; horses[h3].speed = 14.5;
          }
        } else {
          qBtn.textContent = '⚡ リセット';
          for (var h4 = 0; h4 < horses.length; h4++) {
            horses[h4].s = 40 - h4 * 1.8; horses[h4].lane = horses[h4].spec.straightLane; horses[h4].prevLane = horses[h4].lane;
            horses[h4].speed = (newMode === 'parallel') ? 16.0 : (newMode === 'trot' ? 6.5 : 0);
          }
        }
        state.snapCamera = true;
      }

      function triggerGateOpen() {
        if (state.gateState !== 'closed') return;
        state.gateState = 'opening'; state.gateDoorVel = 12.0;
        if (ctx.audio.playGateOpen) ctx.audio.playGateOpen();
        for (var i = 0; i < gateLamps.length; i++) gateLamps[i].color.setHex(0x22c55e);
        var reactMs = Math.round(heroHorse.gateReaction * 1000);
        var grade = reactMs <= 110 ? '🌟 抜群のロケットスタート！' : (reactMs <= 180 ? '⚡ 好スタート！' : '🐎 まずまずのスタート');
        var gb = document.getElementById('rc-gbadge');
        gb.textContent = '#7 ' + heroData.name + ' 反応 ' + reactMs + 'ms ' + grade;
        gb.classList.add('show');
        document.getElementById('rc-quick').textContent = '⚡ もう一回';
      }

      // 公式戦の結果を統一ストアへ1度だけ反映
      function settleOfficialRace(heroRank) {
        if (!officialCtx || officialCtx.settled) return '';
        officialCtx.settled = true;
        var race = officialCtx.race;
        var prize = heroRank === 1 ? race.prize : (heroRank === 2 ? Math.round(race.prize * 0.4) : (heroRank === 3 ? Math.round(race.prize * 0.2) : 0));
        meta.funds += prize;
        if (heroRank <= 3) heroData.record[heroRank - 1]++; else heroData.record[3]++;
        heroData.fatigue = clamp(heroData.fatigue + 28, 0, 100);
        heroData.stress = clamp(heroData.stress + 16, 0, 100);
        heroData.readiness = Math.max(30, heroData.readiness - 18);
        heroData.targetRaceId = RACES_NEXT_MAP[race.id] || 'r1';
        heroData.weeksLeft = 4;
        meta.week++;
        meta.ap = 2;
        store.state.pendingRace = null;
        store.save();
        var msg = heroData.name + ' ' + heroRank + '着！' + (prize > 0 ? (' 賞金 ' + prize + '万獲得！') : '');
        ctx.toast(msg);
        return msg;
      }

      // 6. HUDイベント委譲
      ctx.onDOM(ctx.hudRoot, 'click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var act = btn.getAttribute('data-action'), id = btn.getAttribute('data-id');
        if (ctx.audio.unlock) ctx.audio.unlock();

        if (act === 'pause') {
          state.paused = !state.paused;
          btn.textContent = state.paused ? '▶' : '⏸';
          if (state.paused && ctx.audio.setCrowdLevel) ctx.audio.setCrowdLevel(0);
          return;
        }
        if (act === 'speed') {
          state.timeScale = parseFloat(id) || 1.0;
          var sbs = ctx.hudRoot.querySelectorAll('.rc-schip');
          for (var i = 0; i < sbs.length; i++) sbs[i].classList.toggle('active', sbs[i].getAttribute('data-id') === id);
          return;
        }
        if (act === 'sound') { if (ctx.audio.toggle) ctx.audio.toggle(); syncSoundBtn(); return; }
        if (act === 'season') { applySeason(seasonIdx + 1); return; }
        if (act === 'mode') { resetMode(id); return; }
        if (act === 'quick') { if (state.mode === 'gate' && state.gateState === 'closed') triggerGateOpen(); else resetMode(state.mode); return; }
        if (act === 'replay') {
          state.timeScale = 0.25;
          var sbs2 = ctx.hudRoot.querySelectorAll('.rc-schip');
          for (var j = 0; j < sbs2.length; j++) sbs2[j].classList.toggle('active', sbs2[j].getAttribute('data-id') === '0.25');
          resetMode('spurt');
          return;
        }
        if (act === 'respur') {
          state.timeScale = 1.0;
          var sbs3 = ctx.hudRoot.querySelectorAll('.rc-schip');
          for (var k = 0; k < sbs3.length; k++) sbs3[k].classList.toggle('active', sbs3[k].getAttribute('data-id') === '1.0');
          resetMode('spurt');
          return;
        }
        if (act === 'return-stable') {
          ctx.switchTo('stable');
          return;
        }
        if (act === 'toggle-panel') {
          document.getElementById('rc-panel').classList.toggle('open');
          return;
        }
        if (act === 'menko') {
          heroData.tack.menko = id; store.save(); applyHeroVisuals();
          var mcs = ctx.hudRoot.querySelectorAll('[data-action="menko"]');
          for (var m = 0; m < mcs.length; m++) mcs[m].classList.toggle('active', mcs[m].getAttribute('data-id') === id);
          return;
        }
        if (act === 'silks') {
          var sIdx = parseInt(id, 10) || 0;
          heroData.silksIdx = sIdx; heroHorse.jockey.silksIdx = sIdx; store.save();
          jockeySystem.setSilksColor(0, JockeySys.SILKS_PRESETS[sIdx]);
          var sks = ctx.hudRoot.querySelectorAll('[data-action="silks"]');
          for (var s = 0; s < sks.length; s++) sks[s].classList.toggle('active', sks[s].getAttribute('data-id') === id);
        }
      });

      ctx.onDOM(ctx.hudRoot, 'input', function (e) {
        if (e.target.id === 'rc-fsl') {
          heroData.foreMuscle = parseFloat(e.target.value);
          document.getElementById('rc-fval').textContent = heroData.foreMuscle.toFixed(2) + 'x';
          store.save(); applyHeroVisuals();
        } else if (e.target.id === 'rc-hsl') {
          heroData.hindMuscle = parseFloat(e.target.value);
          document.getElementById('rc-hval').textContent = heroData.hindMuscle.toFixed(2) + 'x';
          store.save(); applyHeroVisuals();
        }
      });

      rt = {
        state: state, officialCtx: officialCtx, heroData: heroData, heroHorse: heroHorse,
        horses: horses, jockeySystem: jockeySystem,
        gateGroup: gateGroup, hurdleGroup: hurdleGroup, gateDoors: gateDoors, gateLamps: gateLamps,
        standRoofMat: standRoofMat, pGeo: pGeo, pSeeds: pSeeds,
        draw3DBoard: draw3DBoard, triggerGateOpen: triggerGateOpen, settleOfficialRace: settleOfficialRace,
        getSeasonIdx: function () { return seasonIdx; },
        tmpPos: new THREE.Vector3(),
        camTargetPos: new THREE.Vector3(), camTargetLook: new THREE.Vector3(),
        camCurrentLook: new THREE.Vector3(-120, 1.5, 16), focusTarget: new THREE.Vector3(),
        droneCornerPos: new THREE.Vector3(), droneStraightPos: new THREE.Vector3(),
        jockeyParams: {
          seatY: 1.72, seatZ: 0.04, lateralShiftX: 0, lateralLean: 0,
          torsoPitch: 0.72, torsoYaw: 0, headPitch: -0.45, headYaw: 0, headRoll: 0,
          stirrupY: 1.24, stirrupZ: 0.14, handL: new THREE.Vector3(), handR: new THREE.Vector3(),
          whipDir: new THREE.Vector3(0, 0.2, -1), lowerPitch: 0.48
        }
      };

      applyHeroVisuals();
      applySeason(seasonIdx);
      syncSoundBtn();
      resetMode('spurt');
    },

    update: function (rawDt, _simTime, ctx) {
      if (!rt) return;
      var st = rt.state, horses = rt.horses, heroData = rt.heroData, heroHorse = rt.heroHorse;
      var dt = st.paused ? 0 : rawDt * st.timeScale;
      st.raceTime += dt;
      var simTime = st.raceTime;

      rt.gateGroup.visible = (st.mode === 'gate');
      rt.hurdleGroup.visible = (st.mode === 'hurdle');

      // ゲート開門バネ物理
      if (st.mode === 'gate') {
        st.gateTimer += dt;
        if (st.gateState === 'closed') {
          var blink = (st.gateTimer > 1.2) && (Math.floor(st.gateTimer * 8) % 2 === 0);
          for (var gl = 0; gl < rt.gateLamps.length; gl++) rt.gateLamps[gl].color.setHex(blink ? 0xf97316 : 0xfacc15);
          if (st.gateTimer >= 2.4) rt.triggerGateOpen();
        } else if (st.gateState === 'opening') {
          var targetAng = 1.52;
          st.gateDoorVel += (targetAng - st.gateDoorAngle) * 85 * dt;
          st.gateDoorVel *= Math.exp(-7.5 * dt);
          st.gateDoorAngle += st.gateDoorVel * dt;
          if (Math.abs(targetAng - st.gateDoorAngle) < 0.01 && Math.abs(st.gateDoorVel) < 0.05) {
            st.gateDoorAngle = targetAng; st.gateState = 'open';
          }
        }
        for (var d = 0; d < rt.gateDoors.length; d++) {
          rt.gateDoors[d].left.rotation.y = -st.gateDoorAngle;
          rt.gateDoors[d].right.rotation.y = st.gateDoorAngle;
        }
      }

      // 先頭＆2番手馬の検出
      var first = horses[0], second = horses[1];
      if (second.s > first.s) { var tH = first; first = second; second = tH; }
      for (var li = 2; li < horses.length; li++) {
        if (horses[li].s > first.s) { second = first; first = horses[li]; }
        else if (horses[li].s > second.s) { second = horses[li]; }
      }
      var leadHorse = (st.mode === 'idle' || st.mode === 'trot' || st.mode === 'hurdle') ? heroHorse : first;

      // 各馬＆2ボーンIK騎手の更新
      var jp = rt.jockeyParams;
      var heroStatBonus = ((heroData.stats.speed + heroData.stats.power + heroData.stats.guts) / 3 - 72) * 0.045 + (heroData.readiness - 50) * 0.012 - heroData.fatigue * 0.010;

      for (var hIdx = 0; hIdx < horses.length; hIdx++) {
        var hr = horses[hIdx], rig = hr.rig;
        var isHurdle = (st.mode === 'hurdle'), isTrot = (st.mode === 'trot'), isIdle = (st.mode === 'idle');
        var isGateWait = (st.mode === 'gate' && (st.gateState === 'closed' || !hr.gateLaunched));
        hr.prevLane = hr.lane;

        if (st.mode === 'gate') {
          if (st.gateState !== 'closed' && st.gateTimer >= hr.gateReaction) {
            hr.gateLaunched = true;
            var tSpd = hr.spec.hero ? (17.2 + (heroData.foreMuscle - 1.0) * 2.2) : (16.6 + (hr.spec.num % 3) * 0.35);
            hr.speed = lerp(hr.speed, tSpd, clamp(dt * 2.8, 0, 1));
            hr.s += hr.speed * dt;
          }
        } else if (st.mode === 'spurt') {
          hr.lane = lerp(hr.spec.cornerLane, hr.spec.straightLane, smoothstep(-6, 48, hr.s));
          var distToGoal = GOAL_S - hr.s, baseSpd = 18.2;
          if (hr.spec.hero) {
            var stratKick = (rt.officialCtx && rt.officialCtx.strategy === '追込') ? 1.15 : (rt.officialCtx && rt.officialCtx.strategy === '逃げ' ? 0.72 : 1.0);
            var kick = smoothstep(130, 10, distToGoal) * (2.25 + (heroData.hindMuscle - 1.0) * 3.4) * stratKick;
            baseSpd = 17.8 + (heroData.foreMuscle - 1.0) * 1.0 + clamp(heroStatBonus, -0.6, 1.0) + kick;
          } else {
            var rBoost = (hr.spec.num === 2) ? 0.55 : (hr.spec.num === 4 ? 0.62 : (hr.spec.num === 9 ? 0.68 : 0.78));
            var rFade = (hr.spec.num === 2) ? smoothstep(90, 0, distToGoal) * -0.45 : 0;
            baseSpd = 17.9 + rBoost + rFade;
          }
          hr.speed = lerp(hr.speed, baseSpd, clamp(dt * 2.8, 0, 1));
          hr.s += hr.speed * dt;
          if (hr.s > GOAL_S + 34) hr.speed = lerp(hr.speed, 11.0, clamp(dt * 2.0, 0, 1));
          if (!hr.finished && hr.s >= GOAL_S) {
            hr.finished = true; st.finishedCount++; hr.finishRank = st.finishedCount;
            hr.finishTime = simTime - ((hr.s - GOAL_S) / Math.max(hr.speed, 1));
          }
        } else if (isHurdle) {
          hr.speed = 14.5; hr.s += hr.speed * dt;
          var hS = TRACK.halfS + TRACK.hurdleX;
          if (hr.s > hS + 30) hr.s = hS - 28;
        } else if (st.mode === 'parallel') {
          hr.speed = 16.5 + Math.sin(simTime * 0.7 + hr.spec.num) * 0.4; hr.s += hr.speed * dt;
        } else if (isTrot) {
          hr.speed = 6.5; hr.s += hr.speed * dt;
        } else { hr.speed = 0; }

        var laneVel = (dt > 0.0001) ? clamp((hr.lane - hr.prevLane) / dt, -4.0, 4.0) : 0;
        var info = sampleTrack(hr.s, hr.lane, rt.tmpPos);
        rig.root.position.copy(rt.tmpPos);
        rig.root.rotation.y = info.yaw;

        hr.jumpY = 0; hr.jumpPitch = 0;
        var inAir = false;
        if (isHurdle) {
          var dxH = hr.s - (TRACK.halfS + TRACK.hurdleX);
          if (dxH > -3.6 && dxH < 3.8) {
            inAir = true; var u = clamp((dxH + 3.6) / 7.4, 0, 1);
            hr.jumpY = Math.sin(u * Math.PI) * 1.48; hr.jumpPitch = Math.cos(u * Math.PI) * -0.34;
          }
        }

        var strideFreq = (isIdle || isGateWait) ? 0.8 : (isTrot ? 1.85 : (hr.speed / 7.2));
        hr.phase = (hr.phase + dt * strideFreq) % 1.0;
        var p = hr.phase * Math.PI * 2;
        var bodyBob = (isIdle || isGateWait) ? Math.sin(p) * 0.015 : (isTrot ? Math.abs(Math.sin(p)) * 0.08 : Math.sin(p) * 0.11);
        rig.body.position.y = Math.max(0, bodyBob + hr.jumpY);
        rig.body.rotation.x = (isIdle || isGateWait) ? 0 : (isTrot ? Math.sin(p) * 0.03 : Math.sin(p - 0.5) * 0.08 + hr.jumpPitch);
        rig.body.rotation.z = info.curv * 0.16;

        var offsets = isTrot ? { FL: 0, FR: 0.5, HL: 0.5, HR: 0 } : { FL: 0.48, FR: 0.65, HL: 0.0, HR: 0.16 };
        var legKeys = ['FL', 'FR', 'HL', 'HR'];
        for (var lk = 0; lk < 4; lk++) {
          var k = legKeys[lk], leg = rig.legs[k], isHind = (k === 'HL' || k === 'HR');
          if (isIdle) { leg.hip.rotation.x = 0; leg.knee.rotation.x = 0; leg.fetlock.rotation.x = 0; }
          else if (isGateWait) {
            var paw = (k === 'FL') ? Math.max(0, Math.sin(simTime * 3.2 + hr.spec.num)) * 0.35 : 0;
            leg.hip.rotation.x = -paw; leg.knee.rotation.x = paw * 1.4; leg.fetlock.rotation.x = 0;
          } else if (inAir) {
            leg.hip.rotation.x = isHind ? 0.65 : -0.85; leg.knee.rotation.x = isHind ? -0.55 : 1.35; leg.fetlock.rotation.x = isHind ? 0.40 : 0.45;
          } else {
            var lp = ((hr.phase + offsets[k]) % 1.0) * Math.PI * 2, amp = isTrot ? 0.42 : 0.72;
            leg.hip.rotation.x = Math.sin(lp) * amp;
            var bend = Math.max(0, -Math.cos(lp));
            leg.knee.rotation.x = isHind ? -bend * (isTrot ? 0.45 : 0.80) : bend * (isTrot ? 0.65 : 1.10);
            leg.fetlock.rotation.x = isHind ? bend * 0.35 : -bend * 0.25;
          }
        }

        // 3段ネック＆頭部水平安定化
        var lowerPitch = 0.48, upperPitch = 0.08, targetHead = 0.72;
        if (isIdle || isGateWait) {
          var br = Math.sin(simTime * 2.2 + hr.spec.num) * 0.04;
          lowerPitch = 0.44 + br; upperPitch = 0.08 - br * 0.5;
          targetHead = 0.78 + (isGateWait ? Math.sin(simTime * 4.5 + hr.spec.num) * 0.10 : 0);
        } else if (isTrot) {
          var bn = Math.sin(p * 2) * 0.06; lowerPitch = 0.48 + bn; upperPitch = 0.06 - bn * 0.4; targetHead = 0.72;
        } else if (inAir) { lowerPitch = 1.05; upperPitch = 0.14; targetHead = 0.52; }
        else {
          var sAmt = (st.mode === 'spurt') ? 1.0 : 0.75;
          lowerPitch = 0.92 + Math.sin(p) * 0.18 * sAmt;
          upperPitch = 0.10 + Math.sin(p - 0.85) * 0.14 * sAmt;
          targetHead = 0.48 + Math.sin(p - 0.85) * 0.06;
        }
        rig.lowerNeck.rotation.x = lowerPitch;
        rig.upperNeck.rotation.x = upperPitch;
        rig.head.rotation.x = targetHead - (lowerPitch + upperPitch);
        var etw = Math.sin(simTime * 5.0 + hr.spec.num * 2.0) * 0.12;
        rig.ears[0].rotation.x = etw; rig.ears[1].rotation.x = -etw * 0.6;
        rig.tail1.rotation.x = ((isIdle || isGateWait) ? 0.18 : (isTrot ? 0.55 : 0.92)) + Math.sin(p) * 0.14;
        rig.tail2.rotation.x = 0.25 + Math.sin(p - 0.9) * 0.22;

        // 騎手2ボーンIKパラメータ計算
        var jk = hr.jockey, sd = hr.styleDef;
        var targetDrive = 0, targetLean = 0.72 + sd.leanOff, seatHeight = 1.76 + sd.seatOff, seatZ = 0.02;
        var stirrupY = 1.26, stirrupZ = 0.16;
        var handLX = 0.13, handLY = 1.74, handLZ = 0.52, handRX = -0.13, handRY = 1.74, handRZ = 0.52;
        var whipDirX = -0.25, whipDirY = 0.15, whipDirZ = -0.95;
        var lateralLean = clamp(info.curv * 0.14 - laneVel * 0.055, -0.26, 0.26);
        var lateralShiftX = clamp(-info.curv * 0.05 + laneVel * 0.025, -0.10, 0.10);

        var remM = (GOAL_S - hr.s) * DIST_SCALE;
        if (st.mode === 'spurt' && !hr.finished && hr === leadHorse) {
          if (!jk.glanceDoneCorner && remM < 340 && remM > 270) { jk.glanceDoneCorner = true; jk.glanceTimer = 0.95; jk.glanceDir = 1; }
          else if (!jk.glanceDoneStraight && remM < 155 && remM > 70) { jk.glanceDoneStraight = true; jk.glanceTimer = 0.85; jk.glanceDir = -1; }
        } else if (st.mode === 'parallel' && jk.glanceTimer <= 0 && Math.sin(simTime * 0.9 + hr.spec.num * 2.3) > 0.985) {
          jk.glanceTimer = 0.85; jk.glanceDir = (hr.spec.num % 2 === 0) ? 1 : -1;
        }
        var headYaw = 0, headRoll = 0, torsoYaw = 0;
        if (jk.glanceTimer > 0) {
          jk.glanceTimer = Math.max(0, jk.glanceTimer - dt);
          var gW = Math.sin(clamp(jk.glanceTimer / 0.90, 0, 1) * Math.PI);
          headYaw = jk.glanceDir * gW * 1.15; headRoll = -jk.glanceDir * gW * 0.18; torsoYaw = jk.glanceDir * gW * 0.22;
        }

        jk.actionLabel = '馬なり'; jk.actionHot = false;
        if (isIdle) {
          targetLean = 0.14 + Math.sin(simTime * 2.0 + hr.spec.num) * 0.02; seatHeight = 1.66; seatZ = 0.04; stirrupY = 1.06; stirrupZ = 0.10;
          handLY = 1.72; handLZ = 0.42; handRY = 1.72; handRZ = 0.42; lateralLean = 0; lateralShiftX = 0;
          var pc = (simTime + hr.spec.num * 1.7) % 5.5;
          if (pc < 1.3) { handRX = -0.05; handRY = 1.74 + Math.sin(pc * 10) * 0.05; handRZ = 0.54; jk.actionLabel = '首筋なだめ'; } else jk.actionLabel = '待機';
        } else if (isTrot) {
          var rs = Math.max(0, Math.sin(p * 2)); targetLean = 0.28 + rs * 0.05; seatHeight = 1.67 + rs * 0.09; stirrupY = 1.12; stirrupZ = 0.12;
          handLY = 1.73 + rs * 0.02; handLZ = 0.46; handRY = handLY; handRZ = 0.46; jk.actionLabel = '軽速歩';
        } else if (isGateWait) {
          lateralLean = 0; lateralShiftX = 0;
          if (st.gateTimer < 1.3) {
            targetLean = 0.22; seatHeight = 1.68; stirrupY = 1.14; stirrupZ = 0.12; handLY = 1.72; handLZ = 0.45;
            handRX = -0.04; handRY = 1.74 + Math.sin(simTime * 9.5 + hr.spec.num) * 0.05; handRZ = 0.56; jk.actionLabel = 'ゲートなだめ';
          } else {
            var rT = smoothstep(1.3, 1.8, st.gateTimer);
            targetLean = lerp(0.22, 0.82, rT); seatHeight = lerp(1.68, 1.76, rT); stirrupY = lerp(1.14, 1.28, rT);
            handLY = 1.72; handLZ = lerp(0.45, 0.56, rT); handRY = 1.72; handRZ = handLZ; jk.actionLabel = '発走スタンバイ'; jk.actionHot = true;
          }
        } else if (st.mode === 'gate') {
          var sL = Math.max(0, st.gateTimer - hr.gateReaction); stirrupY = 1.28;
          if (sL < 0.22) {
            var gS = Math.sin((sL / 0.22) * Math.PI); targetLean = 0.82 - gS * 0.36; seatHeight = 1.76 + gS * 0.04;
            handLY = 1.74; handLZ = 0.50; handRY = 1.74; handRZ = 0.50; jk.actionLabel = '発走G反動'; jk.actionHot = true;
          } else {
            var dT = 1.0 - smoothstep(0.6, 2.6, sL); targetDrive = dT * 0.72; targetLean = lerp(0.76 + sd.leanOff, 1.04, dT);
            seatHeight = lerp(1.78 + sd.seatOff, 1.74, dT); var dp = Math.sin(p) * 0.10 * targetDrive * sd.armAmp;
            handLY = 1.70; handLZ = 0.56 + dp; handRY = 1.70; handRZ = 0.56 + dp; jk.actionLabel = dT > 0.25 ? 'スタートダッシュ' : '馬なり'; jk.actionHot = dT > 0.25;
          }
        } else if (isHurdle) {
          var dxH2 = hr.s - (TRACK.halfS + TRACK.hurdleX); stirrupY = 1.28;
          if (dxH2 > -3.6 && dxH2 < 3.4) {
            var cr = Math.sin(clamp((dxH2 + 3.6) / 7.0, 0, 1) * Math.PI);
            targetLean = lerp(0.76, 1.18, cr); seatHeight = 1.78 - cr * 0.05; handLY = 1.72; handLZ = 0.56 + cr * 0.12; handRY = 1.72; handRZ = handLZ;
            jk.actionLabel = '障害飛越'; jk.actionHot = true;
          } else if (dxH2 >= 3.4 && dxH2 < 7.2) {
            var lT = 1.0 - smoothstep(3.4, 7.2, dxH2); targetLean = lerp(0.76, 0.26, lT); seatHeight = 1.74; handLY = 1.74; handLZ = 0.48; handRY = 1.74; handRZ = 0.48;
            jk.actionLabel = '着地バランス';
          } else { targetLean = 0.76 + sd.leanOff; seatHeight = 1.78 + sd.seatOff - bodyBob * sd.bobScale; handLY = 1.72; handLZ = 0.54; handRY = 1.72; handRZ = 0.54; }
        } else if (st.mode === 'parallel') {
          targetLean = 0.76 + sd.leanOff; seatHeight = 1.78 + sd.seatOff - bodyBob * sd.bobScale; stirrupY = 1.28;
          handLY = 1.72; handLZ = 0.54; handRY = 1.72; handRZ = 0.54; jk.actionLabel = jk.glanceTimer > 0.1 ? 'ライバルチラ見' : '馬なり';
        } else {
          if (hr.finished) {
            var postT = Math.max(0, simTime - hr.finishTime); lateralLean = 0; lateralShiftX = 0;
            if (hr.finishRank === 1 && postT < 1.85) {
              var pmT = smoothstep(0, 0.25, postT) * (1 - smoothstep(1.55, 1.85, postT));
              targetLean = lerp(0.70, 0.22, pmT); seatHeight = lerp(1.74, 1.78, pmT); stirrupY = lerp(1.26, 1.14, pmT);
              handLY = 1.74; handLZ = 0.48; handRX = lerp(-0.14, -0.32, pmT); handRY = lerp(1.74, 2.38, pmT) + Math.sin(postT * 11) * 0.05 * pmT; handRZ = lerp(0.48, 0.24, pmT);
              whipDirX = -0.25; whipDirY = 0.95; whipDirZ = 0.15; jk.actionLabel = '🏆 ガッツポーズ！'; jk.actionHot = true;
            } else {
              var cT = smoothstep(0, 0.6, postT); targetLean = lerp(0.65, 0.28, cT); seatHeight = lerp(1.74, 1.67, cT); stirrupY = lerp(1.26, 1.10, cT);
              handLY = 1.72; handLZ = 0.46; handRX = -0.05; handRY = 1.72 + Math.sin(simTime * 8.5 + hr.spec.num) * 0.05; handRZ = 0.56; jk.actionLabel = '首筋を労う';
            }
          } else if (remM > 260) {
            targetLean = 0.76 + sd.leanOff; seatHeight = 1.78 + sd.seatOff - bodyBob * sd.bobScale; stirrupY = 1.28;
            handLY = 1.72; handLZ = 0.54; handRY = 1.72; handRZ = 0.54; jk.actionLabel = jk.glanceTimer > 0.1 ? '後方チラ見' : '馬なり';
          } else if (remM > 185) {
            var s2 = smoothstep(260, 185, remM), pw2 = calcDrivePush(hr.phase);
            targetDrive = 0.32 + s2 * 0.28; targetLean = lerp(0.82, 1.12, s2) + sd.leanOff + Math.max(0, pw2) * 0.06 * targetDrive;
            seatHeight = lerp(1.77, 1.72, s2) + sd.seatOff - bodyBob * sd.bobScale * 0.7; seatZ = lerp(0.02, 0.07, s2) + Math.max(0, pw2) * 0.04 * targetDrive;
            stirrupY = 1.28; var p2 = pw2 * 0.14 * targetDrive * sd.armAmp;
            handLY = 1.70 - Math.max(0, pw2) * 0.03 * targetDrive; handLZ = 0.58 + p2;
            if (remM < 240 && remM > 205) { handRX = -0.18; handRY = 1.76; handRZ = 0.64; whipDirX = 0.12; whipDirY = 0.22; whipDirZ = 0.95; jk.actionLabel = '見せムチ'; jk.actionHot = true; }
            else { handRY = handLY; handRZ = 0.58 + p2; jk.actionLabel = '押す'; }
          } else if (remM > 100) {
            var s3 = smoothstep(185, 110, remM), pw3 = calcDrivePush(hr.phase), fd3 = Math.max(0, pw3);
            targetDrive = 0.75 + s3 * 0.20; targetLean = lerp(1.22, 1.35, s3) + sd.leanOff * 0.7 + fd3 * 0.09 * targetDrive;
            seatHeight = lerp(1.71, 1.67, s3) + sd.seatOff * 0.6 + Math.sin(p - 0.3) * sd.hipPump * targetDrive;
            seatZ = lerp(0.08, 0.13, s3) + fd3 * 0.065 * targetDrive; stirrupY = 1.29; stirrupZ = 0.17;
            var p3 = pw3 * 0.20 * targetDrive * sd.armAmp, wsR = Math.sin(simTime * 14.5 + hr.spec.num);
            handLX = 0.14; handLY = 1.68 - fd3 * 0.05; handLZ = 0.62 + p3;
            handRX = -0.16; handRY = 1.70 + wsR * 0.06; handRZ = 0.56 + p3 * 0.45;
            whipDirX = -0.25; whipDirY = 0.30 + wsR * 0.65; whipDirZ = -0.75;
            jk.actionLabel = jk.glanceTimer > 0.1 ? 'ライバルチラ見' : '本気追い'; jk.actionHot = true;
          } else {
            var pw4 = calcDrivePush(hr.phase), fd4 = Math.max(0, pw4);
            targetDrive = 1.0; targetLean = 1.36 + sd.leanOff * 0.6 + fd4 * 0.11;
            seatHeight = 1.66 + sd.seatOff * 0.5 + Math.sin(p - 0.35) * (sd.hipPump * 1.25); seatZ = 0.14 + fd4 * 0.085;
            stirrupY = 1.30; stirrupZ = 0.18; var p4 = pw4 * 0.24 * sd.armAmp;
            if (remM > 88) {
              var sw = smoothstep(100, 94, remM), crx = Math.sin(clamp((100 - remM) / 12, 0, 1) * Math.PI);
              handLX = lerp(0.14, 0.02, crx); handLY = 1.69; handLZ = 0.60; handRX = lerp(-0.14, -0.02, crx); handRY = 1.69; handRZ = 0.60;
              if (sw >= 0.5 && jk.whipHand === 'R') jk.whipHand = 'L';
              whipDirX = 0; whipDirY = 0.6; whipDirZ = 0.6; jk.actionLabel = 'ムチ持ち替え'; jk.actionHot = true;
            } else {
              if (jk.whipHand === 'R') jk.whipHand = 'L';
              var wsL = Math.sin(simTime * 16.0 + hr.spec.num);
              handRX = -0.14; handRY = 1.67 - fd4 * 0.06; handRZ = 0.64 + p4;
              handLX = 0.16; handLY = 1.69 + wsL * 0.06; handLZ = 0.58 + p4 * 0.45;
              whipDirX = 0.25; whipDirY = 0.32 + wsL * 0.68; whipDirZ = -0.75; jk.actionLabel = '🔥 ハード追い'; jk.actionHot = true;
            }
          }
        }

        if (Math.abs(laneVel) > 0.15 && !hr.finished) { handLZ -= laneVel * 0.02; handRZ += laneVel * 0.02; }
        jk.driveLevel = lerp(jk.driveLevel, targetDrive, clamp(dt * 6.5, 0, 1));
        jk.curLatX = lerp(jk.curLatX, lateralShiftX, clamp(dt * 7.0, 0, 1));
        jk.curLatLean = lerp(jk.curLatLean, lateralLean, clamp(dt * 7.0, 0, 1));
        jk.curLean = lerp(jk.curLean, targetLean, clamp(dt * 10.0, 0, 1));
        jk.curSeatY = lerp(jk.curSeatY, seatHeight, clamp(dt * 10.0, 0, 1));
        jk.curSeatZ = lerp(jk.curSeatZ, seatZ, clamp(dt * 10.0, 0, 1));

        jp.seatY = jk.curSeatY; jp.seatZ = jk.curSeatZ; jp.lateralShiftX = jk.curLatX; jp.lateralLean = jk.curLatLean;
        jp.torsoPitch = jk.curLean; jp.torsoYaw = torsoYaw;
        jp.headPitch = -jk.curLean * lerp(0.68, 0.88, smoothstep(0.85, 1.40, jk.curLean));
        jp.headYaw = headYaw; jp.headRoll = headRoll; jp.stirrupY = stirrupY; jp.stirrupZ = stirrupZ;
        jp.handL.set(handLX + jk.curLatX, handLY, handLZ); jp.handR.set(handRX + jk.curLatX, handRY, handRZ);
        jp.whipDir.set(whipDirX, whipDirY, whipDirZ); jp.lowerPitch = lowerPitch;
        rt.jockeySystem.updateJockey(hIdx, hr, jp);
      }
      rt.jockeySystem.commit();

      // 蹄音
      if (!st.paused && heroHorse.speed > 4.0) {
        st.hoofTimer += dt * (heroHorse.speed / 12.0);
        if (st.hoofTimer >= 0.24) { st.hoofTimer = 0; if (ctx.audio.playHoof) ctx.audio.playHoof('race', 1.0); }
      }

      // JRA式 電光掲示板（着順確定＆公式戦結果反映）
      if (st.mode === 'spurt') {
        var anyFin = horses.some(function (x) { return x.finished; });
        if (anyFin) {
          var bd = st.board;
          if (!bd.active) { bd.active = true; bd.finishClock = 0; bd.shown = false; bd.confirmed = false; }
          bd.finishClock += dt;

          function renderRowsHTML(rows, isPhoto) {
            var h = '';
            for (var i = 0; i < rows.length; i++) {
              var r = rows[i];
              var gTxt = (i === 0) ? '1着' : (isPhoto && i === 1 ? '写真判定中' : r.gap);
              var gCls = (i === 1 && isPhoto) ? 'rc-bgap photo-blink' : (r.isClose && i === 1 ? 'rc-bgap close-lit' : 'rc-bgap');
              h += '<div class="rc-brow' + (r.hero ? ' hero' : '') + '"><span class="rc-brank">' + (i + 1) + '着</span><span class="rc-bnum" style="background:' + r.numBg + ';color:' + r.numFg + '">' + r.num + '</span><span class="rc-bname">' + r.name + '</span><span class="' + gCls + '">' + gTxt + '</span></div>';
            }
            document.getElementById('rc-brows').innerHTML = h;
          }

          if (!bd.shown && bd.finishClock >= 1.2) {
            bd.shown = true;
            document.getElementById('rc-quick').style.display = 'none';
            var sorted = horses.slice().sort(function (a, b) {
              var ta = a.finished ? a.finishTime : (simTime + (GOAL_S - a.s) / Math.max(a.speed, 1));
              var tb = b.finished ? b.finishTime : (simTime + (GOAL_S - b.s) / Math.max(b.speed, 1));
              return ta - tb;
            });
            var t0 = sorted[0].finished ? sorted[0].finishTime : simTime, rows = [], firstClose = false, heroRank = 5;
            for (var k = 0; k < sorted.length; k++) {
              var hh = sorted[k], th = hh.finished ? hh.finishTime : (simTime + (GOAL_S - hh.s) / Math.max(hh.speed, 1));
              var mg = (k === 0) ? { text: '1着', close: false } : formatMargin(Math.max(0, th - t0));
              if (k === 1 && mg.close) firstClose = true;
              if (hh.spec.hero) heroRank = k + 1;
              rows.push({ num: hh.spec.num, name: hh.spec.name, numBg: hh.spec.numBg, numFg: hh.spec.numFg, gap: mg.text, isClose: mg.close, hero: hh.spec.hero });
            }
            bd.rows = rows; bd.photoNeeded = firstClose; bd.heroRank = heroRank;
            document.getElementById('rc-board').classList.add('show');
            if (firstClose) {
              document.getElementById('rc-lphoto').className = 'rc-lamp lit-orange';
              document.getElementById('rc-lconf').className = 'rc-lamp';
              document.getElementById('rc-bsub').textContent = '写真判定中...（1-2着 接戦）';
              renderRowsHTML(rows, true); rt.draw3DBoard('写真判定中', rows, false, true);
            } else {
              bd.confirmed = true;
              document.getElementById('rc-lphoto').className = 'rc-lamp';
              document.getElementById('rc-lconf').className = 'rc-lamp lit-red';
              var settleMsg = rt.settleOfficialRace(heroRank);
              document.getElementById('rc-bsub').textContent = settleMsg || ('【確定】 1着 #' + rows[0].num + ' ' + rows[0].name);
              renderRowsHTML(rows, false); rt.draw3DBoard('確定', rows, true, false);
              if (ctx.audio.playConfirmChime) ctx.audio.playConfirmChime();
            }
          }
          if (bd.shown && bd.photoNeeded && !bd.confirmed && bd.finishClock >= 2.6) {
            bd.confirmed = true;
            document.getElementById('rc-lphoto').className = 'rc-lamp';
            document.getElementById('rc-lconf').className = 'rc-lamp lit-red';
            var settleMsg2 = rt.settleOfficialRace(bd.heroRank);
            document.getElementById('rc-bsub').textContent = settleMsg2 || ('【確定】 1-2着 ' + bd.rows[1].gap + '差の激戦！');
            renderRowsHTML(bd.rows, false); rt.draw3DBoard('確定', bd.rows, true, false);
            if (ctx.audio.playConfirmChime) ctx.audio.playConfirmChime();
          }
        }
      }

      // ドローンカメラ更新（常時先頭馬フォーカス）
      var minS = 1e9, maxS = -1e9;
      for (var mi = 0; mi < horses.length; mi++) { if (horses[mi].s < minS) minS = horses[mi].s; if (horses[mi].s > maxS) maxS = horses[mi].s; }
      var packSpread = clamp(maxS - minS, 0, 24);
      var closeF = (st.mode === 'spurt' || st.mode === 'parallel') ? (1 - smoothstep(0.5, 6.0, leadHorse.s - second.s)) * 0.22 : 0;
      rt.focusTarget.set(lerp(leadHorse.rig.root.position.x, second.rig.root.position.x, closeF), 1.42, lerp(leadHorse.rig.root.position.z, second.rig.root.position.z, closeF));

      var targetFov = 41, smoothRate = 3.4;
      if (st.mode === 'gate') {
        var lB = (st.gateState === 'closed') ? 0 : smoothstep(0.2, 2.2, st.gateTimer);
        rt.droneCornerPos.set(TRACK.gateX + 16.5, 10.2, TRACK.radius + 15.5);
        rt.droneStraightPos.set(rt.focusTarget.x + 12.0, 10.5, TRACK.radius + 20.0 + packSpread * 0.45);
        rt.camTargetPos.lerpVectors(rt.droneCornerPos, rt.droneStraightPos, lB);
        rt.camTargetLook.set(lerp(TRACK.gateX + 0.5, rt.focusTarget.x + 2.2, lB), lerp(1.8, 1.42, lB), lerp(TRACK.radius, rt.focusTarget.z, lB));
        targetFov = lerp(40, 42, lB); smoothRate = 3.0;
      } else if (st.mode === 'spurt' || st.mode === 'parallel') {
        var lInfo = sampleTrack(leadHorse.s, 0, null);
        var sB = smoothstep(-32, 24, leadHorse.s), gB = (st.mode === 'spurt') ? smoothstep(10, GOAL_S, leadHorse.s) : 0.35;
        var cIn = 20.5 + packSpread * 0.38;
        rt.droneCornerPos.set(rt.focusTarget.x + lInfo.tx * 12.5 - lInfo.nx * cIn, lerp(14.5, 12.2, smoothstep(SPURT_START_S, 0, leadHorse.s)), rt.focusTarget.z + lInfo.tz * 12.5 - lInfo.nz * cIn);
        var sOut = lerp(21.5, 27.5, gB) + packSpread * 0.65, sFwd = lerp(12.0, 8.5, gB);
        var sCamX = (st.mode === 'spurt') ? clamp(rt.focusTarget.x + sFwd, -92, TRACK.goalX + 16.0) : (rt.focusTarget.x + lInfo.tx * sFwd);
        rt.droneStraightPos.set(sCamX, lerp(12.2, 9.8, gB), (st.mode === 'spurt') ? (TRACK.radius + sOut) : (rt.focusTarget.z + lInfo.nz * sOut));
        rt.camTargetPos.lerpVectors(rt.droneCornerPos, rt.droneStraightPos, sB);
        rt.camTargetLook.set(rt.focusTarget.x + lInfo.tx * lerp(2.8, 1.8, sB), 1.45, rt.focusTarget.z + lInfo.tz * lerp(2.8, 1.8, sB));
        targetFov = lerp(40, 44, gB); smoothRate = 3.2;
      } else if (st.mode === 'hurdle') {
        rt.camTargetPos.set(rt.focusTarget.x + 10.5, 8.2, TRACK.radius + 16.5);
        rt.camTargetLook.set(rt.focusTarget.x + 1.8, 1.55, rt.focusTarget.z); targetFov = 40;
      } else {
        var iS = sampleTrack(leadHorse.s, 0, null);
        rt.camTargetPos.set(rt.focusTarget.x + iS.tx * 6.5 + iS.nx * 9.2, 5.0, rt.focusTarget.z + iS.tz * 6.5 + iS.nz * 9.2);
        rt.camTargetLook.set(rt.focusTarget.x + iS.tx * 0.6, 1.50, rt.focusTarget.z + iS.tz * 0.6); targetFov = 38;
      }

      if (st.snapCamera) {
        ctx.camera.position.copy(rt.camTargetPos); rt.camCurrentLook.copy(rt.camTargetLook);
        ctx.camera.fov = targetFov; ctx.camera.updateProjectionMatrix(); st.snapCamera = false;
      } else {
        var sm = 1 - Math.exp(-smoothRate * rawDt);
        ctx.camera.position.lerp(rt.camTargetPos, sm); rt.camCurrentLook.lerp(rt.camTargetLook, sm);
        ctx.camera.fov = lerp(ctx.camera.fov, targetFov, sm); ctx.camera.updateProjectionMatrix();
      }
      ctx.camera.lookAt(rt.camCurrentLook);
      rt.standRoofMat.opacity = (ctx.camera.position.z > 72.0) ? 0.14 : 1.0;

      // 季節パーティクル
      var sDef = SEASONS[rt.getSeasonIdx()], pArr = rt.pGeo.attributes.position.array;
      for (var pi3 = 0; pi3 < rt.pSeeds.length; pi3++) {
        var ix = pi3 * 3;
        pArr[ix] += Math.sin(simTime * 1.4 + rt.pSeeds[pi3]) * sDef.pDrift * dt;
        pArr[ix + 1] -= sDef.pFall * dt;
        pArr[ix + 2] += Math.cos(simTime * 1.1 + rt.pSeeds[pi3]) * sDef.pDrift * 0.6 * dt;
        if (pArr[ix + 1] < 0.2) {
          pArr[ix] = rt.focusTarget.x + (Math.random() - 0.5) * 48;
          pArr[ix + 1] = 13 + Math.random() * 5;
          pArr[ix + 2] = rt.focusTarget.z + (Math.random() - 0.5) * 48;
        }
      }
      rt.pGeo.attributes.position.needsUpdate = true;

      // HUD＆歓声更新
      var dEl = document.getElementById('rc-dist');
      if (st.mode === 'spurt') {
        var rm = Math.max(0, Math.round((GOAL_S - leadHorse.s) * DIST_SCALE));
        dEl.textContent = rm <= 0 ? 'GOAL' : ((leadHorse.s < -4 ? '4角 / 残 ' : '直線 / 残 ') + rm + 'm');
        var cLvl = (leadHorse.s > -10 && leadHorse.s < GOAL_S + 20) ? smoothstep(-10, GOAL_S - 10, leadHorse.s) * (1 - smoothstep(GOAL_S + 5, GOAL_S + 25, leadHorse.s)) : 0;
        if (ctx.audio.setCrowdLevel) ctx.audio.setCrowdLevel(st.paused ? 0 : cLvl);
      } else {
        dEl.textContent = '残 ---';
        if (ctx.audio.setCrowdLevel) ctx.audio.setCrowdLevel(0);
      }
      document.getElementById('rc-spd').textContent = (leadHorse.speed * 3.6).toFixed(1);
      document.getElementById('rc-lead').textContent = '#' + leadHorse.spec.num;
      var jkEl = document.getElementById('rc-jk');
      jkEl.textContent = leadHorse.jockey.actionLabel;
      jkEl.className = leadHorse.jockey.actionHot ? 'rc-jtag hot' : 'rc-jtag';
    },

    unmount: function (ctx) {
      if (ctx.audio && ctx.audio.setCrowdLevel) ctx.audio.setCrowdLevel(0);
      rt = null;
    }
  };

  if (global.EquineKernel) {
    global.EquineKernel.registerPlugin(RacePlugin);
  }
})(window);
