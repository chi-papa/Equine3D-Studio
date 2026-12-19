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

  // 牧場に登場させる4頭をストアから編成（所有馬＆産駒を優先）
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
    var h0 = st.stable.horses[0] || defaults[0];
    result.push({ storeRef: st.stable.horses[0] || null, data: h0, slot: slots[0] });

    var foals = (st.breeding && st.breeding.foals) || [];
    var latestFoal = foals.length ? foals[foals.length - 1] : null;
    if (latestFoal && latestFoal.id !== h0.id) {
      slots[1].badge = '自家生産の仔馬・やんちゃ好奇心旺盛';
      result.push({ storeRef: latestFoal, data: latestFoal, slot: slots[1] });
    } else {
      result.push({ storeRef: null, data: defaults[1], slot: slots[1] });
    }

    var secondFoal = foals.length >= 2 ? foals[foals.length - 2] : null;
    if (secondFoal && secondFoal.id !== h0.id) {
      slots[2].badge = '自家生産馬・マイペースのんびり屋';
      result.push({ storeRef: secondFoal, data: secondFoal, slot: slots[2] });
    } else {
      result.push({ storeRef: null, data: defaults[2], slot: slots[2] });
    }

    var h1 = st.stable.horses[1] || defaults[3];
    if (h1.id !== h0.id) {
      slots[3].badge = (st.stable.unlockedSecond ? '厩舎2号・' : '') + 'クールな見張り番';
      result.push({ storeRef: st.stable.horses[1] || null, data: h1, slot: slots[3] });
    } else {
      result.push({ storeRef: null, data: defaults[3], slot: slots[3] });
    }

    for (var i = 0; i < result.length; i++) {
      var pref = result[i].data.personality && result[i].data.personality.likes && result[i].data.personality.likes.food;
      if (pref && TREAT_COLORS[pref]) result[i].slot.fav = pref;
    }
    return result;
  }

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
    name: '牧場',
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

      var troughGroup = new THREE.Group();
      var trY = getTerrainY(TROUGH_POS.x, TROUGH_POS.z);
      troughGroup.position.set(TROUGH_POS.x, trY, TROUGH_POS.z);
      var tBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 1.4), new THREE.MeshLambertMaterial({ color: 0x6b4423 })); tBase.position.y = 0.36; troughGroup.add(tBase);
      var tWater = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.15), new THREE.MeshPhongMaterial({ color: 0x38bdf8, shininess: 90, polygonOffset: true, polygonOffsetFactor: -1 }));
      tWater.rotation.x = -Math.PI / 2; tWater.position.y = 0.74; troughGroup.add(tWater);
      ctx.scene.add(troughGroup);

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

      ctx.hudRoot.innerHTML =
        '<div id="pd-root" class="pd-root">' +
          '<div class="pd-top pd-normal">' +
            '<div class="pd-tgrp"><div class="pd-glass pd-brand">🐎 牧場</div></div>' +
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
              cat.state = 'HAPPY
