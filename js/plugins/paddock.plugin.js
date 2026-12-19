(function (global) {
  'use strict';

  function clamp(v, mn, mx) { return v < mn ? mn : (v > mx ? mx : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpAngle(a, b, t) {
    var d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * t;
  }

  var PADDOCK_R = 24.0;
  var TROUGH_POS = { x: -11.0, z: -9.0 };
  var HAY_POS = { x: 6.5, z: -14.5 };
  var DOG_ID = 99;
  var CAT_ID = 100;

  function getTerrainY(x, z) {
    return Math.sin(x * 0.07) * 0.22 + Math.cos(z * 0.08) * 0.20;
  }

  var SEASONS = [
    { key: 'spring', label: '🌸 春', grass: 0x6cb852, leaf: 0xf9a8d4, mtn: 0x7a96c2, pCol: 0xffc0da, pFall: 0.75, pDrift: 1.4 },
    { key: 'summer', label: '🌻 夏', grass: 0x3fa34d, leaf: 0x228b22, mtn: 0x46797a, pCol: 0xfef08a, pFall: 0.10, pDrift: 0.9 },
    { key: 'autumn', label: '🍁 秋', grass: 0xa68a3e, leaf: 0xea580c, mtn: 0x7c5460, pCol: 0xf97316, pFall: 0.95, pDrift: 1.7 },
    { key: 'winter', label: '❄️ 冬', grass: 0xdbe7ec, leaf: 0xe2e8f0, mtn: 0x8ea7c4, pCol: 0xffffff, pFall: 1.15, pDrift: 0.7 }
  ];

  var TIMES = [
    { key: 'morning', label: '🌅 朝', skyTop: '#3b82f6', skyBot: '#fde68a', fog: 0xf5dfc4, hemi: 0xffedd5, sun: 0xfde68a, sInt: 0.95, hInt: 0.85, sPos: [30, 14, -18], night: false },
    { key: 'day',     label: '☀️ 昼', skyTop: '#1d6fd1', skyBot: '#cce9ff', fog: 0xc2e2fc, hemi: 0xf0f9ff, sun: 0xffffff, sInt: 1.18, hInt: 0.96, sPos: [20, 36, 18],  night: false },
    { key: 'evening', label: '🌇 夕', skyTop: '#3b2d66', skyBot: '#fb923c', fog: 0xe89968, hemi: 0xfdba74, sun: 0xff8a3d, sInt: 1.10, hInt: 0.78, sPos: [-32, 11, -16], night: false },
    { key: 'night',   label: '🌙 夜', skyTop: '#070b1a', skyBot: '#1c2b4a', fog: 0x131d33, hemi: 0x475569, sun: 0x93c5fd, sInt: 0.36, hInt: 0.45, sPos: [-18, 28, -22], night: true }
  ];

  var TREAT_COLORS = { carrot: 0xf97316, apple: 0xdc2626, sugar: 0xf8fafc, grass: 0x22c55e };
  var TREAT_NAMES = { carrot: 'ニンジン', apple: 'リンゴ', sugar: '角砂糖', grass: '青草' };

  var H_LABELS = {
    GRAZE: '🌿 のんびり草食み中', WALK: '🐾 気ままにお散歩', LAP: '💨 気持ちよく駆け回り中！',
    NAP: '💤 芝生でうたた寝中', WATCH_FOAL: '💕 子馬をやさしく見守り中',
    PAW_APPEAL: '🐾 前掻きしてかまってアピール！', SPLASH: '💧 水飲み桶でパシャパシャ遊び！',
    PEEK_FENCE: '👀 柵の外をじっと覗き見中', SNIFF: '🌱 地面をクンクン嗅いでる',
    LOOKOUT: '🔭 遠くの景色を見張り中', TREAT: '🥕 おやつへ駆け寄り中！',
    APPROACH: '💨 呼ばれて歩み寄り中！', HAPPY: '♥ ご機嫌で喜んでる！'
  };
  var D_LABELS = {
    CHASE_FOAL: '🐾 子馬と追いかけっこ！', LIE_BY: '💤 馬のそばで伏せ中',
    BALL: '⚽ ボールを追いかけてる！', SIT: '🐶 おすわり＆首かしげ',
    APPROACH: '💨 全力で駆け寄り中！', HAPPY: '♥ 尻尾ブンブン大喜び！'
  };
  var C_LABELS = {
    HAY_PERCH: '🌾 干し草の上で見張り中', LOAF: '☀️ 香箱座りで日向ぼっこ',
    GROOM: '🐾 ペロペロ毛づくろい中', STRETCH: '🐱 ぐ〜っと猫のびストレッチ',
    STROLL: '🐈 気ままなお散歩中', BALL_BAT: '⚽ ボールへ猫パンチ！',
    SIT: '🐱 おすわり＆じっと観察', APPROACH: '🐾 とことこ歩み寄り中',
    IGNORE: '🐱 マイペース無視（気まぐれ）', HAPPY: '♥ ゴロゴロご機嫌！'
  };

  // パドックに登場させる4頭をストアから編成（所有馬＆産駒を優先）
  function buildPaddockRoster(store) {
    var st = store.state;
    var slots = [
      { role: 'mother', x: -3.5, z: -2.0, fav: 'apple',  badge: '厩舎1号・やさしく見守る甘えん坊', isFoal: false, scale: 1.02 },
      { role: 'foal',   x: -1.4, z: -0.8, fav: 'sugar',  badge: '牧場の仔馬・やんちゃ好奇心旺盛', isFoal: true,  scale: 0.78 },
      { role: 'chill',  x:  5.2, z:  2.8, fav: 'grass',  badge: 'マイペースのんびり屋',             isFoal: false, scale: 1.00 },
      { role: 'cool',   x: -7.0, z:  6.2, fav: 'carrot', badge: 'クールな見張り番',                 isFoal: false, scale: 1.03 }
    ];

    var defaults = [
      store.normalizeHorse({ id: 'pd_def_0', name: 'サクラミライ', coat: 'chestnut', pattern: 'sakura', blaze: 2, socks: [1,1,2,0] }),
      store.normalizeHorse({ id: 'pd_def_1', name: 'ミライノコ', coat: 'palomino', pattern: 'pinto', blaze: 2, socks: [2,2,1,1] }),
      store.normalizeHorse({ id: 'pd_def_2', name: 'シルバースター', coat: 'gray', pattern: 'dapple', blaze: 1, socks: [0,1,0,1] }),
      store.normalizeHorse({ id: 'pd_def_3', name: 'ミッドナイト', coat: 'dark_bay', pattern: 'kintsugi', blaze: 1, socks: [0,0,0,0] })
    ];

    var result = [];
    // Slot 0: 厩舎1号馬
    var h0 = st.stable.horses[0] || defaults[0];
    result.push({ storeRef: st.stable.horses[0] || null, data: h0, slot: slots[0] });

    // Slot 1: 最新産駒（いれば仔馬枠で登場）
    var foals = (st.breeding && st.breeding.foals) || [];
    var latestFoal = foals.length ? foals[foals.length - 1] : null;
    if (latestFoal && latestFoal.id !== h0.id) {
      slots[1].badge = '自家生産の仔馬・やんちゃ好奇心旺盛';
      result.push({ storeRef: latestFoal, data: latestFoal, slot: slots[1] });
    } else {
      result.push({ storeRef: null, data: defaults[1], slot: slots[1] });
    }

    // Slot 2: 2頭目の産駒 or デフォルト芦毛
    var secondFoal = foals.length >= 2 ? foals[foals.length - 2] : null;
    if (secondFoal && secondFoal.id !== h0.id) {
      slots[2].badge = '自家生産馬・マイペースのんびり屋';
      result.push({ storeRef: secondFoal, data: secondFoal, slot: slots[2] });
    } else {
      result.push({ storeRef: null, data: defaults[2], slot: slots[2] });
    }

    // Slot 3: 厩舎2号馬
    var h1 = st.stable.horses[1] || defaults[3];
    if (h1.id !== h0.id) {
      slots[3].badge = (st.stable.unlockedSecond ? '厩舎2号・' : '') + 'クールな見張り番';
      result.push({ storeRef: st.stable.horses[1] || null, data: h1, slot: slots[3] });
    } else {
      result.push({ storeRef: null, data: defaults[3], slot: slots[3] });
    }

    // 大好物を性格likes.foodに合わせる
    for (var i = 0; i < result.length; i++) {
      var pref = result[i].data.personality && result[i].data.personality.likes && result[i].data.personality.likes.food;
      if (pref && TREAT_COLORS[pref]) result[i].slot.fav = pref;
    }
    return result;
  }

  // 性格手がかりの発見（ふれあい連携）
  function maybeDiscoverFromPaddock(horseData) {
    if (!horseData || !horseData.personality) return null;
    var p = horseData.personality;
    var disc = p.discovered || (p.discovered = { axes: [], likes: [], dislikes: [], tags: [] });
    var br = global.EquineBreeding;
    var axesList = (br && br.PERSONALITY_AXES) || ['courage', 'calm', 'curiosity', 'affection', 'spirit', 'docility'];
    var labels = (br && br.AXIS_LABELS) || { courage: '気の強さ', calm: '落ち着き', curiosity: '好奇心', affection: '人懐っこさ', spirit: '闘争心', docility: '素直さ' };
    var hiddenAxes = axesList.filter(function (a) { return disc.axes.indexOf(a) === -1; });
    if (hiddenAxes.length > 0 && Math.random() < 0.45) {
      var ax = hiddenAxes[Math.floor(Math.random() * hiddenAxes.length)];
      disc.axes.push(ax);
      return '性格「' + labels[ax] + ': ' + p.axes[ax] + '」が判明！';
    }
    return null;
  }

  // スコープ済みCSS注入
  function ensureStyles() {
    if (document.getElementById('style-paddock-plugin')) return;
    var css = [
      '.pd-root{position:relative;width:100%;height:100%;color:#f8fafc;}',
      '.pd-glass{background:rgba(15,23,42,0.74);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.16);box-shadow:0 4px 14px rgba(0,0,0,0.32);}',
      '.pd-top{position:absolute;top:max(8px,env(safe-area-inset-top));left:8px;right:8px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;pointer-events:none;}',
      '.pd-tgrp{display:flex;flex-wrap:wrap;align-items:center;gap:5px;pointer-events:auto;}',
      '.pd-brand{padding:5px 10px;border-radius:999px;font-size:11.5px;font-weight:900;color:#fde68a;white-space:nowrap;}',
      '.pd-pbtn{border:1px solid rgba(255,255,255,0.20);background:rgba(15,23,42,0.82);color:#f8fafc;border-radius:999px;padding:5px 10px;font-size:11px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:3px;white-space:nowrap;}',
      '.pd-pbtn.active{background:#0284c7;border-color:#38bdf8;color:#fff;}',
      '.pd-sc{position:absolute;top:calc(max(8px,env(safe-area-inset-top)) + 44px);left:8px;width:min(84vw,264px);border-radius:14px;padding:9px 11px;opacity:0;transform:translateY(-8px);pointer-events:none;transition:all 0.2s ease;}',
      '.pd-sc.show{opacity:1;transform:translateY(0);pointer-events:auto;}',
      '.pd-sc-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;}',
      '.pd-sc-name{font-size:13px;font-weight:900;color:#fef08a;}',
      '.pd-sc-close{border:none;background:rgba(255,255,255,0.16);color:#fff;width:20px;height:20px;border-radius:50%;font-size:12px;font-weight:900;cursor:pointer;}',
      '.pd-sc-badge{font-size:10px;font-weight:700;color:#bae6fd;margin-bottom:4px;}',
      '.pd-sc-act{font-size:11px;font-weight:800;color:#f8fafc;margin-bottom:6px;}',
      '.pd-brow{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800;margin-top:3px;}',
      '.pd-blbl{width:46px;color:#cbd5e1;}',
      '.pd-bbg{flex:1;height:7px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden;}',
      '.pd-bfill{height:100%;border-radius:999px;transition:width 0.2s ease;}',
      '.pd-bbond{background:linear-gradient(90deg,#f472b6,#fb7185);}',
      '.pd-bgloss{background:linear-gradient(90deg,#38bdf8,#fde047);}',
      '.pd-treats{position:absolute;bottom:58px;left:50%;transform:translateX(-50%);display:none;gap:5px;padding:5px 8px;border-radius:999px;}',
      '.pd-treats.show{display:flex;}',
      '.pd-tchip{border:1px solid rgba(255,255,255,0.22);background:rgba(30,41,59,0.90);color:#f8fafc;border-radius:999px;padding:4px 9px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;}',
      '.pd-tchip.active{background:#ea580c;border-color:#fdba74;color:#fff;}',
      '.pd-dock{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:4px;padding:5px 6px;border-radius:999px;max-width:calc(100vw - 14px);overflow-x:auto;scrollbar-width:none;}',
      '.pd-dock::-webkit-scrollbar{display:none;}',
      '.pd-dbtn{border:none;background:transparent;color:#e2e8f0;border-radius:999px;padding:7px 10px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;flex-shrink:0;}',
      '.pd-dbtn.tool-pet{background:linear-gradient(135deg,#ec4899,#db2777);color:#fff;}',
      '.pd-dbtn.tool-brush{background:linear-gradient(135deg,#0ea5e9,#2563eb);color:#fff;}',
      '.pd-dbtn.tool-treat{background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;}',
      '.pd-dbtn.ball-on{background:linear-gradient(135deg,#10b981,#059669);color:#fff;}',
      '.pd-sep{width:1px;height:18px;background:rgba(255,255,255,0.22);flex-shrink:0;margin:0 2px;}',
      '.pd-pbar{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);display:none;gap:8px;}',
      '.pd-root.photo-mode .pd-normal{display:none!important;}',
      '.pd-root.photo-mode .pd-pbar{display:flex;}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'style-paddock-plugin';
    st.textContent = css;
    document.head.appendChild(st);
  }

  var fxTexCache = {};
  function getFxTex(THREE, type) {
    if (fxTexCache[type]) return fxTexCache[type];
    var c = document.createElement('canvas'); c.width = 64; c.height = 64;
    var g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (type === 'heart') { g.font = 'bold 44px sans-serif'; g.fillStyle = '#fb7185'; g.fillText('♥', 32, 34); }
    else if (type === 'gold') { g.font = 'bold 46px sans-serif'; g.fillStyle = '#fde047'; g.fillText('♥', 32, 34); }
    else if (type === 'sparkle') { g.font = 'bold 42px sans-serif'; g.fillStyle = '#fef08a'; g.fillText('✦', 32, 34); }
    else if (type === 'zzz') { g.font = 'bold 34px sans-serif'; g.fillStyle = '#bae6fd'; g.fillText('Zzz', 32, 34); }
    else if (type === 'water') { g.fillStyle = 'rgba(125,211,252,0.85)'; g.beginPath(); g.arc(32, 32, 16, 0, 6.28); g.fill(); }
    else { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(32, 32, 22, 0, 6.28); g.fill(); }
    var tex = new THREE.CanvasTexture(c);
    tex.userData = { cached: true };
    fxTexCache[type] = tex;
    return tex;
  }

  var rt = null;

  var PaddockPlugin = {
    id: 'paddock',
    name: 'パドック',
    icon: '🌿',
    theme: 'dark',
    defaultFov: 45,
    cameraFar: 320,
    useShadows: false,

    mount: function (ctx) {
      ensureStyles();
      var THREE = ctx.THREE;
      var Factory = global.EquineHorseFactory;
      var Mascots = global.EquineMascots;
      var meta = ctx.store.state.meta;

      var seasonIdx = meta.seasonIdx || 0;
      var timeIdx = (meta.timeIdx !== undefined) ? meta.timeIdx : 1;

      // 1. ライティング・空ドーム
      ctx.scene.background = new THREE.Color(0xbce0fd);
      ctx.scene.fog = new THREE.FogExp2(0xbce0fd, 0.0075);

      var hemiLight = new THREE.HemisphereLight(0xfff7ed, 0x3f6212, 0.95);
      ctx.scene.add(hemiLight);
      var sunLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
      sunLight.position.set(22, 34, 18);
      ctx.scene.add(sunLight);
      var lanternLight = new THREE.PointLight(0xffb347, 0, 24);
      lanternLight.position.set(0, 3.8, -19.2);
      ctx.scene.add(lanternLight);

      var skyCanvas = document.createElement('canvas');
      skyCanvas.width = 256; skyCanvas.height = 256;
      var skyCtx = skyCanvas.getContext('2d');
      var skyTex = new THREE.CanvasTexture(skyCanvas);
      ctx.scene.add(new THREE.Mesh(
        new THREE.SphereGeometry(170, 24, 16),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
      ));

      function redrawSky() {
        var tm = TIMES[timeIdx];
        var g = skyCtx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0.0, tm.skyTop);
        g.addColorStop(0.55, tm.skyBot);
        g.addColorStop(1.0, tm.skyBot);
        skyCtx.fillStyle = g;
        skyCtx.fillRect(0, 0, 256, 256);
        if (tm.night) {
          skyCtx.fillStyle = '#ffffff';
          for (var i = 0; i < 90; i++) {
            skyCtx.globalAlpha = 0.4 + (i % 5) * 0.14;
            skyCtx.fillRect((i * 73) % 256, (i * 37) % 120, 1.5, 1.5);
          }
          skyCtx.globalAlpha = 1.0;
        }
        skyTex.needsUpdate = true;
      }

      // 2. 牧場フィールド（地形・山並み・牧柵・厩舎・水桶・干し草・木々）
      var groundGeo = new THREE.PlaneGeometry(180, 180, 36, 36);
      groundGeo.rotateX(-Math.PI / 2);
      var gPos = groundGeo.attributes.position;
      for (var gi = 0; gi < gPos.count; gi++) {
        gPos.setY(gi, getTerrainY(gPos.getX(gi), gPos.getZ(gi)));
      }
      groundGeo.computeVertexNormals();
      var groundMat = new THREE.MeshLambertMaterial({ color: 0x6cb852 });
      var groundMesh = new THREE.Mesh(groundGeo, groundMat);
      ctx.scene.add(groundMesh);

      var mtnMat = new THREE.MeshLambertMaterial({ color: 0x7a96c2 });
      for (var mi = 0; mi < 12; mi++) {
        var ma = (mi / 12) * Math.PI * 2, mr = 82 + (mi % 3) * 10, mh = 18 + (mi % 4) * 7;
        var mCone = new THREE.Mesh(new THREE.ConeGeometry(22 + (mi % 3) * 6, mh, 7), mtnMat);
        mCone.position.set(Math.cos(ma) * mr, mh * 0.42, Math.sin(ma) * mr);
        ctx.scene.add(mCone);
      }

      var fenceMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      var FENCE_N = 32;
      var postGeo = new THREE.BoxGeometry(0.16, 1.35, 0.16);
      var railLen = (2 * Math.PI * PADDOCK_R) / FENCE_N + 0.15;
      var railGeo = new THREE.BoxGeometry(0.08, 0.12, railLen);
      for (var fi = 0; fi < FENCE_N; fi++) {
        var a0 = (fi / FENCE_N) * Math.PI * 2, a1 = ((fi + 1) / FENCE_N) * Math.PI * 2;
        var px = Math.cos(a0) * PADDOCK_R, pz = Math.sin(a0) * PADDOCK_R, py = getTerrainY(px, pz);
        var post = new THREE.Mesh(postGeo, fenceMat); post.position.set(px, py + 0.65, pz); ctx.scene.add(post);
        var mx = (px + Math.cos(a1) * PADDOCK_R) * 0.5, mz = (pz + Math.sin(a1) * PADDOCK_R) * 0.5, my = getTerrainY(mx, mz);
        var ry = Math.atan2(Math.cos(a1) * PADDOCK_R - px, Math.sin(a1) * PADDOCK_R - pz);
        var rTop = new THREE.Mesh(railGeo, fenceMat); rTop.position.set(mx, my + 1.05, mz); rTop.rotation.y = ry; ctx.scene.add(rTop);
        var rMid = new THREE.Mesh(railGeo, fenceMat); rMid.position.set(mx, my + 0.62, mz); rMid.rotation.y = ry; ctx.scene.add(rMid);
      }

      // 木造の厩舎
      var barn = new THREE.Group();
      barn.position.set(0, getTerrainY(0, -24.5), -24.5);
      var barnWinMat = new THREE.MeshBasicMaterial({ color: 0x334155, polygonOffset: true, polygonOffsetFactor: -1 });
      var lanternMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
      var bWall = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.4, 6.2), new THREE.MeshLambertMaterial({ color: 0x9a3412 })); bWall.position.y = 2.2; barn.add(bWall);
      var bRoof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.2, 4), new THREE.MeshLambertMaterial({ color: 0x334155 }));
      bRoof.rotation.y = Math.PI / 4; bRoof.scale.set(1.08, 1.0, 0.72); bRoof.position.y = 5.8; barn.add(bRoof);
      var bDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 0.14), new THREE.MeshLambertMaterial({ color: 0x5c240c })); bDoor.position.set(0, 1.4, 3.12); barn.add(bDoor);
      var bWinL = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), barnWinMat); bWinL.position.set(-3.4, 2.4, 3.14); barn.add(bWinL);
      var bWinR = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), barnWinMat); bWinR.position.set(3.4, 2.4, 3.14); barn.add(bWinR);
      var bLantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lanternMat); bLantern.position.set(0, 3.5, 3.35); barn.add(bLantern);
      ctx.scene.add(barn);

      // 水飲み桶
      var troughGroup = new THREE.Group();
      var trY = getTerrainY(TROUGH_POS.x, TROUGH_POS.z);
      troughGroup.position.set(TROUGH_POS.x, trY, TROUGH_POS.z);
      var tBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 1.4), new THREE.MeshLambertMaterial({ color: 0x6b4423 })); tBase.position.y = 0.36; troughGroup.add(tBase);
      var tWater = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.15), new THREE.MeshPhongMaterial({ color: 0x38bdf8, shininess: 90, polygonOffset: true, polygonOffsetFactor: -1 }));
      tWater.rotation.x = -Math.PI / 2; tWater.position.y = 0.74; troughGroup.add(tWater);
      ctx.scene.add(troughGroup);

      // 干し草ベール
      var hayGroup = new THREE.Group();
      var hayBaseY = getTerrainY(HAY_POS.x, HAY_POS.z);
      hayGroup.position.set(HAY_POS.x, hayBaseY, HAY_POS.z);
      var hayMat = new THREE.MeshLambertMaterial({ color: 0xd9a03b });
      var hayMain = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 1.35, 16), hayMat); hayMain.position.y = 0.68; hayGroup.add(hayMain);
      var hayBand = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.03, 6, 20), new THREE.MeshLambertMaterial({ color: 0x92400e }));
      hayBand.rotation.x = Math.PI / 2; hayBand.position.y = 0.68; hayGroup.add(hayBand);
      var haySide = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.15, 14), hayMat);
      haySide.rotation.z = Math.PI / 2; haySide.position.set(1.42, 0.68, 0.32); hayGroup.add(haySide);
      ctx.scene.add(hayGroup);
      var HAY_TOP_Y = hayBaseY + 1.36;

      // 周囲の木々
      var trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
      var foliageMat = new THREE.MeshLambertMaterial({ color: 0xf9a8d4 });
      var treeCoords = [[-26,-15,1.25],[26,-14,1.2],[-27,12,1.15],[27,13,1.2],[15,-28,1.3],[-16,-27,1.2]];
      for (var ti = 0; ti < treeCoords.length; ti++) {
        var tc = treeCoords[ti];
        var tg = new THREE.Group(); tg.position.set(tc[0], getTerrainY(tc[0], tc[1]), tc[1]);
        var tk = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * tc[2], 0.42 * tc[2], 3.0 * tc[2], 8), trunkMat); tk.position.y = 1.5 * tc[2]; tg.add(tk);
        var cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * tc[2], 1), foliageMat); cr.position.y = 3.8 * tc[2]; tg.add(cr);
        ctx.scene.add(tg);
      }

      // 季節パーティクル
      var P_N = 120;
      var pArr = new Float32Array(P_N * 3);
      var pSeed = new Float32Array(P_N);
      for (var pi = 0; pi < P_N; pi++) {
        pArr[pi * 3] = (Math.random() - 0.5) * 48;
        pArr[pi * 3 + 1] = Math.random() * 14 + 0.5;
        pArr[pi * 3 + 2] = (Math.random() - 0.5) * 48;
        pSeed[pi] = Math.random() * 6.28;
      }
      var pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
      var pMat = new THREE.PointsMaterial({ color: 0xffc0da, size: 0.28, transparent: true, opacity: 0.88, depthWrite: false });
      var seasonPts = new THREE.Points(pGeo, pMat);
      ctx.scene.add(seasonPts);

      // 3. 動物構築（統一3D馬4頭・犬コロン・黒猫クロ・バランスボール）
      var pickables = [];
      var roster = buildPaddockRoster(ctx.store);
      var horses = [];
      for (var hi = 0; hi < roster.length; hi++) {
        var entry = roster[hi];
        var sl = entry.slot;
        var rig = Factory.buildHorse({ dropShadow: true, dropShadowOpacity: 0.28, pickData: { horseId: hi } });
        Factory.applyHorseData(rig, entry.data, { isFoal: sl.isFoal, scale: sl.scale, allowTack: false, showRaceTack: false });
        rig.root.position.set(sl.x, getTerrainY(sl.x, sl.z), sl.z);
        ctx.scene.add(rig.root);
        for (var pt = 0; pt < rig.pickTargets.length; pt++) pickables.push(rig.pickTargets[pt]);

        horses.push({
          id: hi,
          storeRef: entry.storeRef,
          data: entry.data,
          name: entry.data.name,
          badge: sl.badge,
          fav: sl.fav,
          personality: sl.role,
          scale: sl.isFoal ? 0.64 : sl.scale,
          rig: rig,
          x: sl.x, z: sl.z, yaw: Math.random() * 6.28, speed: 0, phase: Math.random(),
          bond: entry.data.bond || 50,
          gloss: Math.round((entry.data.gloss !== undefined ? entry.data.gloss : 0.40) * 100),
          state: 'GRAZE', stateTimer: 4 + Math.random() * 4,
          targetX: sl.x, targetZ: sl.z, soloAng: Math.atan2(sl.z, sl.x),
          targetTreat: null, brushTimer: 0, lookTimer: 0, shakeTimer: 0,
          hopTimer: 0, zzzTimer: 0, breathTimer: 1.5 + Math.random() * 2,
          curBodyY: 0, curN1: 0.45, curN2: 0.10, curHP: 0.25
        });
      }

      // 牧場犬コロン
      var dogRig = Mascots.buildDog({ pickData: { isDog: true } });
      dogRig.root.position.set(2.0, getTerrainY(2.0, 1.5), 1.5);
      ctx.scene.add(dogRig.root);
      for (var dp = 0; dp < dogRig.pickTargets.length; dp++) pickables.push(dogRig.pickTargets[dp]);
      var dog = {
        name: 'コロン', badge: '牧場犬・元気なゴールデン仲間',
        rig: dogRig, x: 2.0, z: 1.5, yaw: 0, speed: 0, phase: 0, bond: 65, gloss: 45,
        state: 'CHASE_FOAL', stateTimer: 6.0, targetX: 0, targetZ: 0,
        brushTimer: 0, lookTimer: 0, hopTimer: 0, curY: 0, curP: 0, curHR: 0
      };

      // 黒猫クロ
      var catRig = Mascots.buildCat({ pickData: { isCat: true } });
      catRig.root.position.set(HAY_POS.x, HAY_TOP_Y, HAY_POS.z);
      ctx.scene.add(catRig.root);
      for (var cp = 0; cp < catRig.pickTargets.length; cp++) pickables.push(catRig.pickTargets[cp]);
      var cat = {
        name: 'クロ', badge: '気まぐれ・日向ぼっこ好きの黒猫',
        rig: catRig, x: HAY_POS.x, z: HAY_POS.z, yaw: 0.4, speed: 0, phase: 0, bond: 45, gloss: 40,
        state: 'HAY_PERCH', stateTimer: 8.0, targetX: HAY_POS.x, targetZ: HAY_POS.z,
        brushTimer: 0, lookTimer: 0, zzzTimer: 0, blinkTimer: 3.0,
        onHay: true, curY: 0, curP: 0, curHR: 0, curWorldY: HAY_TOP_Y
      };

      // バランスボール
      var ball = { active: false, x: 0, y: 0.8, z: 3, vx: 0, vy: 0, vz: 0 };
      var ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 16, 12),
        new THREE.MeshPhongMaterial({ color: 0xf43f5e, shininess: 90 })
      );
      ballMesh.visible = false;
      ballMesh.userData.isBall = true;
      ctx.scene.add(ballMesh);
      pickables.push(ballMesh);

      var treats = [];
      var fxList = [];

      // 4. HUD構築
      ctx.hudRoot.innerHTML =
        '<div id="pd-root" class="pd-root">' +
          '<div class="pd-top pd-normal">' +
            '<div class="pd-tgrp"><div class="pd-glass pd-brand">🐎 牧場パドック</div></div>' +
            '<div class="pd-tgrp">' +
              '<button id="pd-season" class="pd-pbtn" type="button" data-action="season">🌸 春</button>' +
              '<button id="pd-time" class="pd-pbtn" type="button" data-action="time">☀️ 昼</button>' +
              '<button id="pd-sound" class="pd-pbtn" type="button" data-action="sound">🔇</button>' +
              '<button class="pd-pbtn" type="button" data-action="photo">📷</button>' +
            '</div>' +
          '</div>' +
          '<div id="pd-sc" class="pd-glass pd-sc pd-normal">' +
            '<div class="pd-sc-head"><span id="pd-sc-name" class="pd-sc-name"></span><button class="pd-sc-close" type="button" data-action="sc-close">×</button></div>' +
            '<div id="pd-sc-badge" class="pd-sc-badge"></div>' +
            '<div id="pd-sc-act" class="pd-sc-act"></div>' +
            '<div class="pd-brow"><span class="pd-blbl">♥ なつき</span><div class="pd-bbg"><div id="pd-bond" class="pd-bfill pd-bbond" style="width:50%"></div></div></div>' +
            '<div class="pd-brow"><span class="pd-blbl">✨ ツヤ</span><div class="pd-bbg"><div id="pd-gloss" class="pd-bfill pd-bgloss" style="width:40%"></div></div></div>' +
          '</div>' +
          '<div id="pd-treats" class="pd-glass pd-treats pd-normal ui-interactive">' +
            '<button class="pd-tchip active" data-action="treat-type" data-id="carrot" type="button">🥕 ニンジン</button>' +
            '<button class="pd-tchip" data-action="treat-type" data-id="apple" type="button">🍎 リンゴ</button>' +
            '<button class="pd-tchip" data-action="treat-type" data-id="sugar" type="button">🧊 角砂糖</button>' +
            '<button class="pd-tchip" data-action="treat-type" data-id="grass" type="button">🌿 青草</button>' +
          '</div>' +
          '<div class="pd-glass pd-dock pd-normal ui-interactive">' +
            '<button id="pd-tool-pet" class="pd-dbtn tool-pet" data-action="tool" data-id="pet" type="button">🖐 なでる</button>' +
            '<button id="pd-tool-brush" class="pd-dbtn" data-action="tool" data-id="brush" type="button">🪥 ブラシ</button>' +
            '<button id="pd-tool-treat" class="pd-dbtn" data-action="tool" data-id="treat" type="button">🥕 おやつ</button>' +
            '<div class="pd-sep"></div>' +
            '<button id="pd-ball" class="pd-dbtn" data-action="ball" type="button">⚽ ボール</button>' +
            '<button class="pd-dbtn" data-action="call" type="button">👋 よぶ</button>' +
            '<button class="pd-dbtn" data-action="gallop" type="button">🐎 駆ける</button>' +
            '<button class="pd-dbtn" data-action="relax" type="button">🌿 のんびり</button>' +
          '</div>' +
          '<div class="pd-pbar ui-interactive">' +
            '<button class="pd-pbtn active" data-action="look-me" type="button">👀 こっち向いて</button>' +
            '<button class="pd-pbtn" data-action="photo-exit" type="button">✖ 戻る</button>' +
          '</div>' +
        '</div>';

      function syncSoundBtn() {
        var b = document.getElementById('pd-sound');
        if (!b) return;
        b.textContent = ctx.audio.enabled ? '🔊' : '🔇';
        b.classList.toggle('active', !!ctx.audio.enabled);
      }

      function applyEnvironment() {
        var s = SEASONS[seasonIdx], tm = TIMES[timeIdx];
        document.getElementById('pd-season').textContent = s.label;
        document.getElementById('pd-time').textContent = tm.label;
        redrawSky();
        ctx.scene.background.setHex(tm.fog);
        ctx.scene.fog.color.setHex(tm.fog);
        hemiLight.color.setHex(tm.hemi); hemiLight.intensity = tm.hInt;
        sunLight.color.setHex(tm.sun); sunLight.intensity = tm.sInt;
        sunLight.position.set(tm.sPos[0], tm.sPos[1], tm.sPos[2]);
        groundMat.color.setHex(s.grass);
        foliageMat.color.setHex(s.leaf);
        mtnMat.color.setHex(s.mtn);
        barnWinMat.color.setHex(tm.night ? 0xfde047 : 0x334155);
        lanternMat.color.setHex(tm.night ? 0xffd166 : 0x475569);
        lanternLight.intensity = tm.night ? 2.2 : 0;
        seasonPts.visible = (s.key !== 'summer') || tm.night;
        pMat.color.setHex(s.pCol);
        pMat.size = (s.key === 'summer' && tm.night) ? 0.34 : 0.26;
      }

      function spawnFX(type, x, y, z, count) {
        for (var i = 0; i < (count || 1); i++) {
          var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getFxTex(THREE, type), transparent: true, depthWrite: false }));
          sp.position.set(x + (Math.random() - 0.5) * 0.5, y + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.5);
          var sc = type === 'breath' ? 0.45 : (type === 'water' ? 0.28 : 0.52);
          sp.scale.set(sc, sc, 1);
          ctx.scene.add(sp);
          fxList.push({
            sp: sp, life: 1.0,
            vx: (Math.random() - 0.5) * 0.6,
            vy: type === 'water' ? 2.2 : (type === 'breath' ? 0.55 : 1.1),
            vz: (Math.random() - 0.5) * 0.6,
            grav: type === 'water' ? 5.5 : 0
          });
        }
      }

      function syncHorseToStore(hr, stressDrop) {
        if (!hr.storeRef) return;
        hr.storeRef.bond = Math.round(hr.bond);
        hr.storeRef.gloss = clamp(hr.gloss / 100, 0, 1);
        if (stressDrop) hr.storeRef.stress = clamp((hr.storeRef.stress || 0) - stressDrop, 0, 100);
        ctx.store.save();
      }

      // 状態とランタイム参照
      var camState = { yaw: 0.35, pitch: 0.36, dist: 17.5, target: new THREE.Vector3(0, 1.2, 0), curTarget: new THREE.Vector3(0, 1.2, 0) };
      var selectedId = null;
      var currentTool = 'pet';
      var activeTreatType = 'carrot';

      var raycaster = new THREE.Raycaster();
      var pointerNDC = new THREE.Vector2();
      function rayHit(cx, cy, list) {
        pointerNDC.x = (cx / window.innerWidth) * 2 - 1;
        pointerNDC.y = -(cy / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, ctx.camera);
        var hits = raycaster.intersectObjects(list || pickables, false);
        return hits.length ? { obj: hits[0].object, pt: hits[0].point } : null;
      }

      function spawnTreat(x, z, type) {
        var m = new THREE.Mesh(
          type === 'sugar' ? new THREE.BoxGeometry(0.24, 0.24, 0.24) : new THREE.SphereGeometry(0.20, 10, 8),
          new THREE.MeshLambertMaterial({ color: TREAT_COLORS[type] || 0xf97316 })
        );
        if (type === 'carrot') m.scale.set(0.7, 0.7, 1.8);
        m.position.set(x, getTerrainY(x, z) + 0.16, z);
        ctx.scene.add(m);
        var tr = { mesh: m, x: x, z: z, type: type, eaten: false };
        treats.push(tr);
        for (var i = 0; i < horses.length; i++) {
          if (!horses[i].targetTreat) {
            horses[i].targetTreat = tr;
            horses[i].state = 'TREAT';
            horses[i].stateTimer = 10.0;
          }
        }
        ctx.toast('🎁 ' + TREAT_NAMES[type] + ' を置いたよ！');
      }

      function doBrush(cx, cy) {
        var h = rayHit(cx, cy, pickables);
        if (!h) return false;
        if (h.obj.userData.isCat) {
          cat.brushTimer = 1.8; cat.gloss = clamp(cat.gloss + 2.5, 0, 100); cat.bond = clamp(cat.bond + 1.5, 0, 100);
          cat.rig.furMat.roughness = lerp(0.54, 0.25, cat.gloss / 100);
          spawnFX('sparkle', h.pt.x, h.pt.y + 0.1, h.pt.z, 2);
          if (ctx.audio.playBrush) ctx.audio.playBrush();
          return true;
        }
        if (h.obj.userData.isDog) {
          dog.brushTimer = 1.8; dog.gloss = clamp(dog.gloss + 2.5, 0, 100); dog.bond = clamp(dog.bond + 1.5, 0, 100);
          dog.rig.furMat.roughness = lerp(0.74, 0.35, dog.gloss / 100);
          spawnFX('sparkle', h.pt.x, h.pt.y + 0.1, h.pt.z, 2);
          if (ctx.audio.playBrush) ctx.audio.playBrush();
          return true;
        }
        if (h.obj.userData.horseId !== undefined) {
          var hr = horses[h.obj.userData.horseId];
          hr.brushTimer = 1.8; hr.gloss = clamp(hr.gloss + 2.5, 0, 100); hr.bond = clamp(hr.bond + 1.5, 0, 100);
          if (hr.rig.coatMat.roughness !== undefined) hr.rig.coatMat.roughness = lerp(0.72, 0.40, hr.gloss / 100);
          syncHorseToStore(hr, 0.6);
          spawnFX('sparkle', h.pt.x, h.pt.y + 0.15, h.pt.z, 2);
          if (ctx.audio.playBrush) ctx.audio.playBrush();
          return true;
        }
        return false;
      }

      function handleTap(cx, cy) {
        if (ctx.audio.unlock) ctx.audio.unlock();
        var h = rayHit(cx, cy, pickables);
        if (h) {
          if (h.obj.userData.isBall) {
            ball.vy = 5.0; ball.vx = (Math.random() - 0.5) * 6; ball.vz = (Math.random() - 0.5) * 6;
            if (ctx.audio.playBoing) ctx.audio.playBoing();
            return;
          }
          if (h.obj.userData.isCat) {
            selectedId = CAT_ID; camState.dist = 5.2;
            if (currentTool === 'brush') doBrush(cx, cy);
            else {
              cat.state = 'HAPPY'; cat.stateTimer = 3.2; cat.bond = clamp(cat.bond + 8, 0, 100);
              spawnFX('heart', cat.x, cat.rig.root.position.y + 0.65, cat.z, 4);
              if (ctx.audio.playMeow) ctx.audio.playMeow();
              ctx.toast('🐈‍⬛ クロをなでたよ！ゴロゴロご機嫌 ♥');
            }
            return;
          }
          if (h.obj.userData.isDog) {
            selectedId = DOG_ID; camState.dist = 6.2;
            if (currentTool === 'brush') doBrush(cx, cy);
            else {
              dog.state = 'HAPPY'; dog.stateTimer = 3.2; dog.hopTimer = 0.8; dog.bond = clamp(dog.bond + 8, 0, 100);
              spawnFX('heart', dog.x, dog.rig.root.position.y + 0.9, dog.z, 4);
              if (ctx.audio.playBark) ctx.audio.playBark();
              ctx.toast('🐶 コロンをなでたよ！尻尾ブンブン ♥');
            }
            return;
          }
          if (h.obj.userData.horseId !== undefined) {
            var hr = horses[h.obj.userData.horseId];
            selectedId = hr.id; camState.dist = 8.2;
            if (currentTool === 'brush') doBrush(cx, cy);
            else {
              hr.state = 'HAPPY'; hr.stateTimer = 3.2; hr.bond = clamp(hr.bond + 8, 0, 100);
              var clue = hr.storeRef ? maybeDiscoverFromPaddock(hr.storeRef) : null;
              syncHorseToStore(hr, 4);
              spawnFX('heart', hr.x, hr.rig.root.position.y + 1.8 * hr.scale, hr.z, 4);
              if (ctx.audio.playChime) ctx.audio.playChime(587, 880);
              ctx.toast(clue ? ('🐎 ' + hr.name + ' ♥ ' + clue) : ('🐎 ' + hr.name + ' をなでたよ ♥'));
            }
            return;
          }
        }
        if (currentTool === 'treat') {
          var gh = rayHit(cx, cy, [groundMesh]);
          if (gh && Math.hypot(gh.pt.x, gh.pt.z) < PADDOCK_R - 1.5) {
            spawnTreat(gh.pt.x, gh.pt.z, activeTreatType);
          }
        }
      }

      // 5. ポインター＆ピンチ操作（自動クリーンアップ）
      var isDrag = false, dragMoved = false, lastX = 0, lastY = 0, pinchDist = 0;
      ctx.onDOM(ctx.canvas, 'pointerdown', function (e) { isDrag = true; dragMoved = false; lastX = e.clientX; lastY = e.clientY; });
      ctx.onDOM(window, 'pointermove', function (e) {
        if (!isDrag) return;
        var dx = e.clientX - lastX, dy = e.clientY - lastY;
        if (Math.hypot(dx, dy) > 4) dragMoved = true;
        if (currentTool === 'brush' && doBrush(e.clientX, e.clientY)) { lastX = e.clientX; lastY = e.clientY; return; }
        camState.yaw -= dx * 0.007;
        camState.pitch = clamp(camState.pitch + dy * 0.005, 0.12, 1.25);
        lastX = e.clientX; lastY = e.clientY;
      });
      ctx.onDOM(window, 'pointerup', function (e) {
        if (isDrag && !dragMoved) handleTap(e.clientX, e.clientY);
        isDrag = false;
      });
      ctx.onDOM(ctx.canvas, 'wheel', function (e) { camState.dist = clamp(camState.dist + e.deltaY * 0.012, 4.0, 34.0); }, { passive: true });
      ctx.onDOM(ctx.canvas, 'touchstart', function (e) {
        if (e.touches.length === 2) { isDrag = false; pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
      }, { passive: true });
      ctx.onDOM(ctx.canvas, 'touchmove', function (e) {
        if (e.touches.length === 2) {
          var nd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          camState.dist = clamp(camState.dist - (nd - pinchDist) * 0.04, 4.0, 34.0);
          pinchDist = nd;
        }
      }, { passive: true });

      // 6. HUDクリック委譲
      ctx.onDOM(ctx.hudRoot, 'click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var act = btn.getAttribute('data-action'), id = btn.getAttribute('data-id');
        if (ctx.audio.unlock) ctx.audio.unlock();

        if (act === 'season') {
          seasonIdx = (seasonIdx + 1) % SEASONS.length;
          meta.seasonIdx = seasonIdx; ctx.store.save();
          applyEnvironment();
          return;
        }
        if (act === 'time') {
          timeIdx = (timeIdx + 1) % TIMES.length;
          meta.timeIdx = timeIdx; ctx.store.save();
          applyEnvironment();
          return;
        }
        if (act === 'sound') {
          if (ctx.audio.toggle) ctx.audio.toggle();
          syncSoundBtn();
          return;
        }
        if (act === 'photo') {
          document.getElementById('pd-root').classList.add('photo-mode');
          ctx.kernel.setGlobalNavVisible(false);
          return;
        }
        if (act === 'photo-exit') {
          document.getElementById('pd-root').classList.remove('photo-mode');
          ctx.kernel.setGlobalNavVisible(true);
          return;
        }
        if (act === 'look-me') {
          if (ctx.audio.playWhistle) ctx.audio.playWhistle();
          for (var i = 0; i < horses.length; i++) { horses[i].lookTimer = 5.0; if (horses[i].state === 'NAP') horses[i].state = 'WALK'; }
          dog.state = 'SIT'; dog.lookTimer = 5.0; if (ctx.audio.playBark) ctx.audio.playBark();
          cat.state = 'SIT'; cat.lookTimer = 5.0; if (ctx.audio.playMeow) ctx.audio.playMeow();
          return;
        }
        if (act === 'sc-close') {
          selectedId = null; camState.dist = 17.5;
          document.getElementById('pd-sc').classList.remove('show');
          return;
        }
        if (act === 'tool') {
          currentTool = id;
          document.getElementById('pd-tool-pet').className = 'pd-dbtn' + (id === 'pet' ? ' tool-pet' : '');
          document.getElementById('pd-tool-brush').className = 'pd-dbtn' + (id === 'brush' ? ' tool-brush' : '');
          document.getElementById('pd-tool-treat').className = 'pd-dbtn' + (id === 'treat' ? ' tool-treat' : '');
          document.getElementById('pd-treats').classList.toggle('show', id === 'treat');
          if (id === 'brush') ctx.toast('🪥 動物をなぞってブラッシングしよう！');
          if (id === 'treat') ctx.toast('🥕 牧草地をタップしておやつを置こう！');
          return;
        }
        if (act === 'treat-type') {
          activeTreatType = id;
          var chips = ctx.hudRoot.querySelectorAll('.pd-tchip');
          for (var j = 0; j < chips.length; j++) chips[j].classList.toggle('active', chips[j].getAttribute('data-id') === id);
          return;
        }
        if (act === 'ball') {
          ball.active = !ball.active;
          ballMesh.visible = ball.active;
          btn.classList.toggle('ball-on', ball.active);
          if (ball.active) {
            ball.x = 0; ball.y = 3.2; ball.z = 2.0; ball.vx = 1.5; ball.vy = 2.0; ball.vz = -1.2;
            if (ctx.audio.playBoing) ctx.audio.playBoing();
            dog.state = 'BALL'; dog.stateTimer = 8.0;
            cat.state = 'BALL_BAT'; cat.onHay = false; cat.stateTimer = 8.0;
            ctx.toast('⚽ バランスボール投入！みんな遊びだしたよ');
          }
          return;
        }
        if (act === 'call') {
          if (ctx.audio.playWhistle) ctx.audio.playWhistle();
          var fx = clamp(ctx.camera.position.x * 0.45, -14, 14);
          var fz = clamp(ctx.camera.position.z * 0.45, -14, 14);
          for (var k = 0; k < horses.length; k++) {
            horses[k].targetTreat = null; horses[k].state = 'APPROACH';
            horses[k].targetX = fx + (k - 1.5) * 2.4; horses[k].targetZ = fz + (k % 2) * 1.6;
            horses[k].stateTimer = 8.0;
          }
          dog.state = 'APPROACH'; dog.targetX = fx + 1.2; dog.targetZ = fz + 1.5; dog.stateTimer = 7.0;
          if (Math.random() < 0.70) {
            cat.state = 'APPROACH'; cat.onHay = false; cat.targetX = fx - 1.2; cat.targetZ = fz + 1.5; cat.stateTimer = 7.0;
            ctx.toast('👋 口笛で呼んだよ！コロンとクロもやってくるよ🐾');
          } else {
            cat.state = 'IGNORE'; cat.stateTimer = 5.0;
            ctx.toast('👋 みんな駆けてきたよ！（クロは気まぐれ無視中🐱）');
          }
          return;
        }
        if (act === 'gallop') {
          for (var g = 0; g < horses.length; g++) {
            horses[g].state = 'LAP'; horses[g].soloAng = Math.atan2(horses[g].z, horses[g].x); horses[g].stateTimer = 9.0;
          }
          dog.state = 'CHASE_FOAL'; dog.stateTimer = 9.0;
          ctx.toast('🐎 みんなで元気に駆け出したよ！');
          return;
        }
        if (act === 'relax') {
          for (var rx = 0; rx < horses.length; rx++) {
            horses[rx].state = (rx === 2) ? 'NAP' : 'GRAZE'; horses[rx].stateTimer = 9.0;
          }
          dog.state = 'LIE_BY'; dog.stateTimer = 9.0;
          cat.state = 'LOAF'; cat.onHay = false; cat.stateTimer = 10.0;
          ctx.toast('🌿 牧場全体がのんびりモードになったよ');
        }
      });

      rt = {
        horses: horses, dog: dog, cat: cat, ball: ball, ballMesh: ballMesh,
        treats: treats, fxList: fxList, seasonPts: seasonPts, pGeo: pGeo, pSeed: pSeed,
        trY: trY, HAY_TOP_Y: HAY_TOP_Y, camState: camState,
        getSeasonIdx: function () { return seasonIdx; },
        getTimeIdx: function () { return timeIdx; },
        getSelectedId: function () { return selectedId; },
        spawnFX: spawnFX,
        syncHorseToStore: syncHorseToStore
      };

      applyEnvironment();
      syncSoundBtn();
    },

    update: function (dt, simTime, ctx) {
      if (!rt) return;
      if (ctx.audio.tick) ctx.audio.tick(dt);

      var horses = rt.horses, dog = rt.dog, cat = rt.cat, ball = rt.ball;
      var seasonIdx = rt.getSeasonIdx(), timeIdx = rt.getTimeIdx();

      // 1. 馬4頭の自律AI更新
      function pickHorseState(h) {
        var p = h.personality, r = Math.random();
        if (p === 'mother') {
          var foal = horses[1];
          if (Math.hypot(foal.x - h.x, foal.z - h.z) > 7.5 && r < 0.55) { h.state = 'WATCH_FOAL'; h.stateTimer = 7.0; return; }
          if (r < 0.25) { h.state = 'PAW_APPEAL'; h.stateTimer = 5.5; return; }
        } else if (p === 'foal') {
          if (r < 0.26) { h.state = 'SPLASH'; h.targetX = TROUGH_POS.x + 1.6; h.targetZ = TROUGH_POS.z + 1.2; h.stateTimer = 7.5; return; }
          if (r < 0.48) { var fa = Math.random() * 6.28; h.state = 'PEEK_FENCE'; h.targetX = Math.cos(fa) * (PADDOCK_R - 2.6); h.targetZ = Math.sin(fa) * (PADDOCK_R - 2.6); h.stateTimer = 7.0; return; }
          if (r < 0.72) { h.state = 'LAP'; h.soloAng = Math.atan2(h.z, h.x); h.hopTimer = 1.6; h.stateTimer = 6.5; return; }
        } else if (p === 'chill') {
          if (r < 0.40) { h.state = 'GRAZE'; h.stateTimer = 8.0; return; }
          if (r < 0.72) { h.state = 'NAP'; h.stateTimer = 10.0; return; }
          if (r < 0.88) { h.state = 'SNIFF'; h.stateTimer = 5.5; return; }
        } else if (p === 'cool') {
          if (r < 0.38) { h.state = 'LOOKOUT'; h.stateTimer = 6.5; return; }
          if (r < 0.65) { h.state = 'LAP'; h.soloAng = Math.atan2(h.z, h.x); h.stateTimer = 7.5; return; }
        }
        if (r < 0.55) {
          var a = Math.random() * 6.28, d = 3.5 + Math.random() * 13;
          h.state = 'WALK'; h.targetX = Math.cos(a) * d; h.targetZ = Math.sin(a) * d; h.stateTimer = 7.0;
        } else { h.state = 'GRAZE'; h.stateTimer = 6.5; }
      }

      for (var hi = 0; hi < horses.length; hi++) {
        var h = horses[hi], rig = h.rig;
        h.brushTimer = Math.max(0, h.brushTimer - dt);
        h.lookTimer = Math.max(0, h.lookTimer - dt);
        h.shakeTimer = Math.max(0, h.shakeTimer - dt);
        h.hopTimer = Math.max(0, h.hopTimer - dt);

        if (h.brushTimer <= 0 && h.lookTimer <= 0) {
          h.stateTimer -= dt;
          if (h.stateTimer <= 0) { h.targetTreat = null; pickHorseState(h); }
        }
        if (Math.random() < dt * 0.05 && h.state !== 'NAP') h.shakeTimer = 0.7;

        var tSpd = 0, move = false, arrived = false;
        if (h.state === 'WATCH_FOAL') { h.targetX = horses[1].x + 2.2; h.targetZ = horses[1].z + 1.4; }
        else if (h.state === 'TREAT' && h.targetTreat) {
          if (h.targetTreat.eaten) { h.targetTreat = null; pickHorseState(h); }
          else { h.targetX = h.targetTreat.x; h.targetZ = h.targetTreat.z; }
        }

        var dx = h.targetX - h.x, dz = h.targetZ - h.z, dist = Math.hypot(dx, dz);
        if (h.brushTimer > 0 || h.lookTimer > 0) {
          if (h.lookTimer > 0) h.yaw = lerpAngle(h.yaw, Math.atan2(ctx.camera.position.x - h.x, ctx.camera.position.z - h.z), clamp(dt * 4, 0, 1));
        } else if (h.state === 'LAP') {
          h.soloAng += dt * 0.42;
          var rLap = h.personality === 'cool' ? 17.5 : 13.5;
          dx = Math.cos(h.soloAng) * rLap - h.x; dz = Math.sin(h.soloAng) * rLap - h.z;
          dist = Math.hypot(dx, dz); move = true; tSpd = 6.6;
        } else if (h.state === 'TREAT' && h.targetTreat) {
          if (dist > 1.25) { move = true; tSpd = 4.6; }
          else {
            h.targetTreat.eaten = true; ctx.scene.remove(h.targetTreat.mesh);
            var isFav = (h.targetTreat.type === h.fav);
            h.bond = clamp(h.bond + (isFav ? 18 : 9), 0, 100);
            var clueT = h.storeRef ? maybeDiscoverFromPaddock(h.storeRef) : null;
            rt.syncHorseToStore(h, isFav ? 8 : 4);
            rt.spawnFX(isFav ? 'gold' : 'heart', h.x, rig.root.position.y + 1.8 * h.scale, h.z, isFav ? 6 : 3);
            if (ctx.audio.playCrunch) ctx.audio.playCrunch();
            if (isFav) {
              if (ctx.audio.playWhinny) ctx.audio.playWhinny();
              if (h.personality === 'foal') h.hopTimer = 1.1;
              ctx.toast(clueT ? ('✨ ' + h.name + ' 大喜び！' + clueT) : ('✨ ' + h.name + ' の大好物！大喜び ♥'));
            }
            h.targetTreat = null; h.state = 'HAPPY'; h.stateTimer = 3.0;
          }
        } else if (h.state === 'WALK' || h.state === 'WATCH_FOAL' || h.state === 'SPLASH' || h.state === 'PEEK_FENCE' || h.state === 'APPROACH') {
          if (dist > 1.1) { move = true; tSpd = (h.state === 'APPROACH') ? 4.2 : 2.5; }
          else {
            arrived = true;
            if (h.state === 'APPROACH') { h.lookTimer = 4.5; h.state = 'HAPPY'; h.stateTimer = 4.5; }
            else if (h.state === 'SPLASH') {
              h.yaw = lerpAngle(h.yaw, Math.atan2(TROUGH_POS.x - h.x, TROUGH_POS.z - h.z), clamp(dt * 5, 0, 1));
              if (Math.random() < dt * 3.5) rt.spawnFX('water', TROUGH_POS.x, rt.trY + 0.85, TROUGH_POS.z, 2);
            }
          }
        }

        h.speed = lerp(h.speed, tSpd, clamp(dt * 4.5, 0, 1));
        if (move && dist > 0.05) h.yaw = lerpAngle(h.yaw, Math.atan2(dx, dz), clamp(dt * 3.8, 0, 1));
        h.x += Math.sin(h.yaw) * h.speed * dt;
        h.z += Math.cos(h.yaw) * h.speed * dt;
        var rH = Math.hypot(h.x, h.z);
        if (rH > PADDOCK_R - 2.0) { h.x *= (PADDOCK_R - 2.0) / rH; h.z *= (PADDOCK_R - 2.0) / rH; }

        var hopY = h.hopTimer > 0 ? Math.abs(Math.sin(simTime * 9.0)) * 0.42 : 0;
        rig.root.position.set(h.x, getTerrainY(h.x, h.z) + hopY, h.z);
        rig.root.rotation.y = h.yaw;

        var isNap = (h.state === 'NAP' && h.speed < 0.2 && h.brushTimer <= 0 && h.lookTimer <= 0);
        var isGraze = ((h.state === 'GRAZE' || h.state === 'SNIFF' || (h.state === 'SPLASH' && arrived)) && h.speed < 0.2 && h.brushTimer <= 0 && h.lookTimer <= 0);
        var isPaw = (h.state === 'PAW_APPEAL' && h.speed < 0.2);
        var isMov = h.speed > 0.25;

        h.phase = (h.phase + dt * (isMov ? h.speed * 0.42 : 0.7)) % 1.0;
        var p = h.phase * Math.PI * 2;
        h.curBodyY = lerp(h.curBodyY, isNap ? -0.66 : (isMov ? Math.abs(Math.sin(p)) * 0.08 : 0), clamp(dt * 4.5, 0, 1));
        rig.body.position.y = h.curBodyY;

        var tN1 = isGraze ? 1.48 : (isNap ? 1.06 : (h.state === 'LOOKOUT' ? 0.20 : (h.brushTimer > 0 ? 0.62 : 0.46)));
        var tN2 = isGraze ? 0.28 : (h.brushTimer > 0 ? -0.05 : 0.08);
        var tHP = isGraze ? -0.15 + Math.sin(simTime * 4.0) * 0.08 : 0.24;
        h.curN1 = lerp(h.curN1, tN1, clamp(dt * 4.5, 0, 1));
        h.curN2 = lerp(h.curN2, tN2, clamp(dt * 4.5, 0, 1));
        h.curHP = lerp(h.curHP, tHP, clamp(dt * 4.5, 0, 1));

        var shake = h.shakeTimer > 0 ? Math.sin(simTime * 36) * 0.25 : 0;
        rig.lowerNeck.rotation.set(h.curN1, 0, shake);
        rig.upperNeck.rotation.set(h.curN2, 0, shake * 0.8);
        rig.head.rotation.set(h.curHP, 0, 0);

        rig.ears[0].rotation.x = Math.sin(simTime * 2.1 + h.id) * 0.16;
        rig.ears[1].rotation.x = Math.cos(simTime * 2.5 + h.id) * 0.16;
        rig.tail1.rotation.set(isMov ? 0.65 : 0.18, 0, Math.sin(simTime * (isMov ? 6.0 : 2.2) + h.id) * (isMov ? 0.22 : 0.12));
        rig.tail2.rotation.set(0.22, 0, Math.sin(simTime * (isMov ? 6.0 : 2.2) + h.id - 0.5) * 0.16);

        var ks = ['FL', 'FR', 'HL', 'HR'], of = { FL: 0, FR: 0.5, HL: 0.25, HR: 0.75 };
        for (var li = 0; li < 4; li++) {
          var k = ks[li], lg = rig.legs[k], isH = (k === 'HL' || k === 'HR');
          if (isNap) {
            lg.hip.rotation.x = isH ? -1.25 : 1.15; lg.knee.rotation.x = isH ? -1.05 : -1.25; lg.fetlock.rotation.x = 0;
          } else if (isPaw && k === 'FL') {
            lg.hip.rotation.x = -0.55 + Math.sin(simTime * 6.5) * 0.35; lg.knee.rotation.x = 0.65; lg.fetlock.rotation.x = 0;
          } else if (isMov) {
            var lp = ((h.phase + of[k]) % 1) * Math.PI * 2;
            var amp = h.speed > 4.2 ? 0.62 : 0.38;
            lg.hip.rotation.x = Math.sin(lp) * amp;
            var bend = Math.max(0, -Math.cos(lp));
            lg.knee.rotation.x = isH ? -bend * 0.58 : bend * 0.74;
            lg.fetlock.rotation.x = isH ? bend * 0.25 : -bend * 0.20;
          } else {
            lg.hip.rotation.x = 0; lg.knee.rotation.x = 0; lg.fetlock.rotation.x = 0;
          }
        }

        if (isNap) {
          h.zzzTimer -= dt;
          if (h.zzzTimer <= 0) { h.zzzTimer = 2.8; rt.spawnFX('zzz', h.x, rig.root.position.y + 1.1, h.z, 1); }
        }
        if (TIMES[timeIdx].key === 'morning' || SEASONS[seasonIdx].key === 'winter') {
          h.breathTimer -= dt;
          if (h.breathTimer <= 0) {
            h.breathTimer = 2.6 + Math.random() * 1.8;
            rt.spawnFX('breath', h.x + Math.sin(h.yaw) * 1.1 * h.scale, rig.root.position.y + 1.55 * h.scale, h.z + Math.cos(h.yaw) * 1.1 * h.scale, 1);
          }
        }
      }

      // 2. 牧場犬コロンのAI更新
      dog.brushTimer = Math.max(0, dog.brushTimer - dt);
      dog.lookTimer = Math.max(0, dog.lookTimer - dt);
      dog.hopTimer = Math.max(0, dog.hopTimer - dt);
      if (dog.brushTimer <= 0 && dog.lookTimer <= 0) {
        dog.stateTimer -= dt;
        if (dog.stateTimer <= 0) {
          var rd0 = Math.random();
          if (ball.active && rd0 < 0.45) { dog.state = 'BALL'; dog.stateTimer = 7.5; }
          else if (rd0 < 0.45) { dog.state = 'CHASE_FOAL'; dog.stateTimer = 7.0; }
          else if (rd0 < 0.75) { dog.state = 'LIE_BY'; dog.stateTimer = 8.0; }
          else { dog.state = 'SIT'; dog.stateTimer = 5.5; }
        }
      }
      if (dog.state === 'CHASE_FOAL') { dog.targetX = horses[1].x + 1.8; dog.targetZ = horses[1].z + 1.6; }
      else if (dog.state === 'LIE_BY') { dog.targetX = horses[2].x + 2.0; dog.targetZ = horses[2].z + 1.4; }
      else if (dog.state === 'BALL' && ball.active) { dog.targetX = ball.x; dog.targetZ = ball.z; }

      var ddx = dog.targetX - dog.x, ddz = dog.targetZ - dog.z, dDist = Math.hypot(ddx, ddz);
      var dSpd = 0, dMove = false;
      if (dog.brushTimer > 0 || dog.lookTimer > 0) {
        if (dog.lookTimer > 0) dog.yaw = lerpAngle(dog.yaw, Math.atan2(ctx.camera.position.x - dog.x, ctx.camera.position.z - dog.z), clamp(dt * 6, 0, 1));
      } else if (dog.state === 'CHASE_FOAL' || dog.state === 'BALL' || dog.state === 'APPROACH') {
        if (dDist > 1.3) { dMove = true; dSpd = 5.0; }
        else if (dog.state === 'APPROACH') { dog.state = 'SIT'; dog.lookTimer = 4.5; dog.stateTimer = 5.0; if (ctx.audio.playBark) ctx.audio.playBark(); }
      } else if (dog.state === 'LIE_BY') {
        if (dDist > 1.2) { dMove = true; dSpd = 3.2; }
      }
      dog.speed = lerp(dog.speed, dSpd, clamp(dt * 6, 0, 1));
      if (dMove && dDist > 0.05) dog.yaw = lerpAngle(dog.yaw, Math.atan2(ddx, ddz), clamp(dt * 5.5, 0, 1));
      dog.x += Math.sin(dog.yaw) * dog.speed * dt;
      dog.z += Math.cos(dog.yaw) * dog.speed * dt;
      var drd = Math.hypot(dog.x, dog.z);
      if (drd > PADDOCK_R - 1.8) { dog.x *= (PADDOCK_R - 1.8) / drd; dog.z *= (PADDOCK_R - 1.8) / drd; }

      dog.rig.root.position.set(dog.x, getTerrainY(dog.x, dog.z) + (dog.hopTimer > 0 ? Math.abs(Math.sin(simTime * 14)) * 0.28 : 0), dog.z);
      dog.rig.root.rotation.y = dog.yaw;

      var dLie = (dog.state === 'LIE_BY' && dog.speed < 0.3);
      var dSit = (dog.state === 'SIT' || dog.lookTimer > 0) && dog.speed < 0.3;
      var dMov = dog.speed > 0.3;
      dog.phase = (dog.phase + dt * (dMov ? dog.speed * 1.1 : 1.0)) % 1.0;
      dog.curY = lerp(dog.curY, dLie ? -0.20 : (dSit ? -0.07 : 0), clamp(dt * 6, 0, 1));
      dog.curP = lerp(dog.curP, dSit ? -0.38 : 0, clamp(dt * 6, 0, 1));
      dog.rig.body.position.y = dog.curY; dog.rig.body.rotation.x = dog.curP;

      var dks = ['FL', 'FR', 'HL', 'HR'], dof = { FL: 0, FR: 0.5, HL: 0.25, HR: 0.75 };
      for (var dli = 0; dli < 4; dli++) {
        var dk = dks[dli], dlg = dog.rig.legs[dk], disH = (dk === 'HL' || dk === 'HR');
        if (dLie) { dlg.hip.rotation.x = disH ? -1.2 : 1.1; dlg.knee.rotation.x = -0.8; }
        else if (dSit) { dlg.hip.rotation.x = disH ? -1.1 : 0.3; dlg.knee.rotation.x = disH ? -1.0 : 0; }
        else if (dMov) {
          var dlp = ((dog.phase + dof[dk]) % 1) * Math.PI * 2;
          dlg.hip.rotation.x = Math.sin(dlp) * 0.62; dlg.knee.rotation.x = Math.max(0, -Math.cos(dlp)) * (disH ? -0.6 : 0.7);
        } else { dlg.hip.rotation.x = 0; dlg.knee.rotation.x = 0; }
      }
      dog.curHR = lerp(dog.curHR, (dSit || dog.lookTimer > 0) ? Math.sin(simTime * 1.6) * 0.26 : 0, clamp(dt * 5, 0, 1));
      dog.rig.head.rotation.set(dSit ? 0.35 : 0.05, 0, dog.curHR);
      dog.rig.tail.rotation.z = Math.sin(simTime * (dLie ? 2.5 : 14.0)) * (dLie ? 0.14 : 0.48);

      // 3. 黒猫クロのAI更新
      cat.brushTimer = Math.max(0, cat.brushTimer - dt);
      cat.lookTimer = Math.max(0, cat.lookTimer - dt);
      cat.blinkTimer -= dt;
      if (cat.blinkTimer <= -0.18) cat.blinkTimer = 2.8 + Math.random() * 3.5;
      cat.rig.eyeGoldMat.emissiveIntensity = TIMES[timeIdx].night ? 0.95 : 0.25;

      if (cat.brushTimer <= 0 && cat.lookTimer <= 0) {
        cat.stateTimer -= dt;
        if (cat.stateTimer <= 0) {
          var rc0 = Math.random();
          if (ball.active && rc0 < 0.32) { cat.state = 'BALL_BAT'; cat.onHay = false; cat.stateTimer = 7.0; }
          else if (rc0 < 0.28) { cat.state = 'HAY_PERCH'; cat.targetX = HAY_POS.x; cat.targetZ = HAY_POS.z; cat.stateTimer = 10.0; }
          else if (rc0 < 0.52) { cat.state = 'LOAF'; cat.onHay = false; cat.stateTimer = 9.0; }
          else if (rc0 < 0.68) { cat.state = 'GROOM'; cat.stateTimer = 5.5; }
          else if (rc0 < 0.80) { cat.state = 'STRETCH'; cat.stateTimer = 3.8; }
          else {
            var ca = Math.random() * 6.28, cd = 3.5 + Math.random() * 13;
            cat.state = 'STROLL'; cat.onHay = false; cat.targetX = Math.cos(ca) * cd; cat.targetZ = Math.sin(ca) * cd; cat.stateTimer = 7.5;
          }
        }
      }
      if (cat.state === 'BALL_BAT' && ball.active) { cat.targetX = ball.x; cat.targetZ = ball.z; }

      var cdx = cat.targetX - cat.x, cdz = cat.targetZ - cat.z, cDist = Math.hypot(cdx, cdz);
      var cSpd = 0, cMove = false, cArr = false;
      if (cat.brushTimer > 0 || cat.lookTimer > 0) {
        if (cat.lookTimer > 0) cat.yaw = lerpAngle(cat.yaw, Math.atan2(ctx.camera.position.x - cat.x, ctx.camera.position.z - cat.z), clamp(dt * 5.5, 0, 1));
      } else if (cat.state === 'HAY_PERCH') {
        if (cDist > 0.35) { cMove = true; cSpd = 2.4; } else { cArr = true; cat.onHay = true; }
      } else if (cat.state === 'STROLL') {
        if (cDist > 0.5) { cMove = true; cSpd = 1.9; } else { cat.state = 'LOAF'; cat.stateTimer = 8.0; }
      } else if (cat.state === 'APPROACH') {
        if (cDist > 1.3) { cMove = true; cSpd = 3.2; cat.onHay = false; }
        else { cat.state = 'SIT'; cat.lookTimer = 4.5; cat.stateTimer = 5.5; if (ctx.audio.playMeow) ctx.audio.playMeow(); }
      } else if (cat.state === 'BALL_BAT') {
        if (!ball.active) { cat.state = 'LOAF'; cat.stateTimer = 6.0; }
        else if (cDist > 1.15) { cMove = true; cSpd = 3.4; cat.onHay = false; }
        else { cArr = true; cat.yaw = lerpAngle(cat.yaw, Math.atan2(cdx, cdz), clamp(dt * 7, 0, 1)); }
      }
      cat.speed = lerp(cat.speed, cSpd, clamp(dt * 5.5, 0, 1));
      if (cMove && cDist > 0.05) cat.yaw = lerpAngle(cat.yaw, Math.atan2(cdx, cdz), clamp(dt * 5.0, 0, 1));
      cat.x += Math.sin(cat.yaw) * cat.speed * dt;
      cat.z += Math.cos(cat.yaw) * cat.speed * dt;
      var crc = Math.hypot(cat.x, cat.z);
      if (crc > PADDOCK_R - 2.0) { cat.x *= (PADDOCK_R - 2.0) / crc; cat.z *= (PADDOCK_R - 2.0) / crc; }

      cat.curWorldY = lerp(cat.curWorldY, cat.onHay ? rt.HAY_TOP_Y : getTerrainY(cat.x, cat.z), clamp(dt * 6.5, 0, 1));
      cat.rig.root.position.set(cat.x, cat.curWorldY, cat.z);
      cat.rig.root.rotation.y = cat.yaw;

      var cLoaf = (cat.state === 'LOAF' || (cat.state === 'HAY_PERCH' && cArr)) && cat.brushTimer <= 0 && cat.lookTimer <= 0;
      var cGroom = (cat.state === 'GROOM' || cat.state === 'IGNORE') && cat.brushTimer <= 0 && cat.lookTimer <= 0;
      var cStretch = (cat.state === 'STRETCH') && cat.brushTimer <= 0 && cat.lookTimer <= 0;
      var cSit = (cat.state === 'SIT' || cat.lookTimer > 0 || cGroom) && cat.speed < 0.3;
      var cBat = (cat.state === 'BALL_BAT' && cArr);
      var cMov = cat.speed > 0.25;

      cat.phase = (cat.phase + dt * (cMov ? cat.speed * 1.15 : 1.0)) % 1.0;
      cat.curY = lerp(cat.curY, cLoaf ? -0.14 : (cStretch ? -0.05 : (cSit ? -0.04 : 0)), clamp(dt * 6, 0, 1));
      cat.curP = lerp(cat.curP, cStretch ? 0.42 : (cSit ? -0.36 : (cat.brushTimer > 0 ? -0.12 : 0)), clamp(dt * 6, 0, 1));
      cat.rig.body.position.y = cat.curY; cat.rig.body.rotation.x = cat.curP;

      for (var cli = 0; cli < 4; cli++) {
        var ck = dks[cli], clg = cat.rig.legs[ck], cisH = (ck === 'HL' || ck === 'HR');
        if (cLoaf) { clg.hip.rotation.x = cisH ? -1.35 : 1.25; clg.knee.rotation.x = -1.15; }
        else if (cStretch) { clg.hip.rotation.x = cisH ? -0.25 : 1.05; clg.knee.rotation.x = cisH ? 0.1 : -0.2; }
        else if (cGroom && ck === 'FL') { clg.hip.rotation.x = -1.15 + Math.sin(simTime * 7.5) * 0.28; clg.knee.rotation.x = -0.9; }
        else if (cBat && ck === 'FL') { clg.hip.rotation.x = -0.95 + Math.sin(simTime * 14.0) * 0.55; clg.knee.rotation.x = -0.3; }
        else if (cSit) { clg.hip.rotation.x = cisH ? -1.05 : 0.28; clg.knee.rotation.x = cisH ? -1.0 : 0; }
        else if (cMov) {
          var clp = ((cat.phase + dof[ck]) % 1) * Math.PI * 2;
          clg.hip.rotation.x = Math.sin(clp) * 0.52; clg.knee.rotation.x = Math.max(0, -Math.cos(clp)) * (cisH ? -0.55 : 0.6);
        } else { clg.hip.rotation.x = 0; clg.knee.rotation.x = 0; }
      }
      cat.curHR = lerp(cat.curHR, (cSit || cat.lookTimer > 0) ? Math.sin(simTime * 1.4) * 0.22 : (cGroom ? 0.25 : 0), clamp(dt * 5, 0, 1));
      cat.rig.head.rotation.set(cSit ? 0.34 : (cStretch ? -0.45 : (cGroom ? 0.42 : 0.04)), 0, cat.curHR);
      var blinkSc = (cat.blinkTimer < 0 || cat.brushTimer > 0 || (cLoaf && Math.sin(simTime * 0.7) > 0.6)) ? 0.15 : 1.0;
      cat.rig.eyes[0].scale.y = blinkSc; cat.rig.eyes[1].scale.y = blinkSc;

      var happyT = (cat.brushTimer > 0 || cat.state === 'HAPPY' || cat.state === 'APPROACH' || cStretch);
      var tSway = Math.sin(simTime * (cLoaf ? 1.8 : 4.2)) * (cLoaf ? 0.28 : 0.18);
      cat.rig.tail1.rotation.set(happyT ? -0.15 : -0.75, 0, tSway);
      cat.rig.tail2.rotation.set(happyT ? 0.25 : -0.25, 0, tSway * 1.3);
      cat.rig.tail3.rotation.set(happyT ? 0.55 : 0.10, 0, tSway * 1.6);
      if (cLoaf) {
        cat.zzzTimer -= dt;
        if (cat.zzzTimer <= 0) { cat.zzzTimer = 3.2; rt.spawnFX('zzz', cat.x, cat.rig.root.position.y + 0.55, cat.z, 1); }
      }

      // 4. バランスボール物理＆動物衝突
      if (ball.active) {
        ball.vy -= 12.0 * dt;
        ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
        var gy = getTerrainY(ball.x, ball.z) + 0.68;
        if (ball.y < gy) { ball.y = gy; ball.vy = Math.abs(ball.vy) * 0.62; if (ball.vy < 0.4) ball.vy = 0; }
        ball.vx *= Math.exp(-1.1 * dt); ball.vz *= Math.exp(-1.1 * dt);
        var rb = Math.hypot(ball.x, ball.z);
        if (rb > PADDOCK_R - 1.5) {
          var nx = ball.x / rb, nz = ball.z / rb;
          ball.x = nx * (PADDOCK_R - 1.5); ball.z = nz * (PADDOCK_R - 1.5);
          ball.vx = -ball.vx * 0.7; ball.vz = -ball.vz * 0.7;
        }
        var fd = Math.hypot(ball.x - horses[1].x, ball.z - horses[1].z);
        if (fd < 1.5 && fd > 0.01) {
          ball.vx = ((ball.x - horses[1].x) / fd) * 6.5; ball.vz = ((ball.z - horses[1].z) / fd) * 6.5; ball.vy = 3.2;
          horses[1].hopTimer = 0.7; if (ctx.audio.playBoing) ctx.audio.playBoing();
        }
        var dd = Math.hypot(ball.x - dog.x, ball.z - dog.z);
        if (dd < 1.3 && dd > 0.01) {
          ball.vx = ((ball.x - dog.x) / dd) * 5.8; ball.vz = ((ball.z - dog.z) / dd) * 5.8; ball.vy = 2.6;
          dog.hopTimer = 0.6; if (ctx.audio.playBoing) ctx.audio.playBoing(); if (ctx.audio.playBark) ctx.audio.playBark();
        }
        var cbd = Math.hypot(ball.x - cat.x, ball.z - cat.z);
        if (cbd < 1.25 && cbd > 0.01) {
          ball.vx = ((ball.x - cat.x) / cbd) * 4.2; ball.vz = ((ball.z - cat.z) / cbd) * 4.2; ball.vy = 1.8;
          if (ctx.audio.playBoing) ctx.audio.playBoing(); if (ctx.audio.playMeow) ctx.audio.playMeow();
          rt.spawnFX('sparkle', cat.x, cat.rig.root.position.y + 0.5, cat.z, 2);
        }
        rt.ballMesh.position.set(ball.x, ball.y, ball.z);
        rt.ballMesh.rotation.x += ball.vz * dt; rt.ballMesh.rotation.z -= ball.vx * dt;
      }

      // 5. 季節パーティクル＆FX更新
      if (rt.seasonPts.visible) {
        var s = SEASONS[seasonIdx], pa = rt.pGeo.attributes.position.array;
        for (var pi2 = 0; pi2 < rt.pSeed.length; pi2++) {
          var idx3 = pi2 * 3;
          pa[idx3] += Math.sin(simTime * 1.2 + rt.pSeed[pi2]) * s.pDrift * dt;
          pa[idx3 + 1] -= s.pFall * dt;
          if (pa[idx3 + 1] < 0.3) {
            pa[idx3] = (Math.random() - 0.5) * 48; pa[idx3 + 1] = 13 + Math.random() * 4; pa[idx3 + 2] = (Math.random() - 0.5) * 48;
          }
        }
        rt.pGeo.attributes.position.needsUpdate = true;
      }

      for (var fi2 = rt.fxList.length - 1; fi2 >= 0; fi2--) {
        var fx = rt.fxList[fi2];
        fx.life -= dt * 0.9; fx.vy -= fx.grav * dt;
        fx.sp.position.x += fx.vx * dt; fx.sp.position.y += fx.vy * dt; fx.sp.position.z += fx.vz * dt;
        fx.sp.material.opacity = clamp(fx.life, 0, 1);
        if (fx.life <= 0) { ctx.scene.remove(fx.sp); rt.fxList.splice(fi2, 1); }
      }

      // 6. 選択ステータスカード＆カメラ更新
      var selId = rt.getSelectedId();
      var scEl = document.getElementById('pd-sc');
      var cs = rt.camState;
      if (selId === CAT_ID) {
        cs.target.set(cat.x, cat.rig.root.position.y + 0.36, cat.z);
        scEl.classList.add('show');
        document.getElementById('pd-sc-name').textContent = '🐈‍⬛ ' + cat.name;
        document.getElementById('pd-sc-badge').textContent = cat.badge;
        document.getElementById('pd-sc-act').textContent = cat.brushTimer > 0 ? '🪥 ゴロゴロうっとり中 ✨' : (C_LABELS[cat.state] || '気ままに過ごしてるよ');
        document.getElementById('pd-bond').style.width = Math.round(cat.bond) + '%';
        document.getElementById('pd-gloss').style.width = Math.round(cat.gloss) + '%';
      } else if (selId === DOG_ID) {
        cs.target.set(dog.x, dog.rig.root.position.y + 0.55, dog.z);
        scEl.classList.add('show');
        document.getElementById('pd-sc-name').textContent = '🐶 ' + dog.name;
        document.getElementById('pd-sc-badge').textContent = dog.badge;
        document.getElementById('pd-sc-act').textContent = dog.brushTimer > 0 ? '🪥 気持ちよさそうにうっとり ✨' : (D_LABELS[dog.state] || '元気に過ごしてるよ');
        document.getElementById('pd-bond').style.width = Math.round(dog.bond) + '%';
        document.getElementById('pd-gloss').style.width = Math.round(dog.gloss) + '%';
      } else if (selId !== null && horses[selId]) {
        var sh = horses[selId];
        cs.target.set(sh.x, sh.rig.root.position.y + 1.3 * sh.scale, sh.z);
        scEl.classList.add('show');
        document.getElementById('pd-sc-name').textContent = '🐎 ' + sh.name;
        document.getElementById('pd-sc-badge').textContent = sh.badge;
        document.getElementById('pd-sc-act').textContent = sh.brushTimer > 0 ? '🪥 ブラッシングでうっとり ✨' : (H_LABELS[sh.state] || 'のんびり過ごしてるよ');
        document.getElementById('pd-bond').style.width = Math.round(sh.bond) + '%';
        document.getElementById('pd-gloss').style.width = Math.round(sh.gloss) + '%';
      } else {
        cs.target.set(0, 1.2, -1.5);
      }

      cs.curTarget.lerp(cs.target, 1 - Math.exp(-5.0 * dt));
      var cx = cs.curTarget.x + Math.sin(cs.yaw) * Math.cos(cs.pitch) * cs.dist;
      var cy = cs.curTarget.y + Math.sin(cs.pitch) * cs.dist;
      var cz = cs.curTarget.z + Math.cos(cs.yaw) * Math.cos(cs.pitch) * cs.dist;
      ctx.camera.position.set(cx, Math.max(getTerrainY(cx, cz) + 0.8, cy), cz);
      ctx.camera.lookAt(cs.curTarget);
    },

    unmount: function (ctx) {
      ctx.kernel.setGlobalNavVisible(true);
      rt = null;
    }
  };

  if (global.EquineKernel) {
    global.EquineKernel.registerPlugin(PaddockPlugin);
  }
})(window);
