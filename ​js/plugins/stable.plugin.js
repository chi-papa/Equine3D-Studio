(function (global) {
  'use strict';

  function clamp(v, mn, mx) { return v < mn ? mn : (v > mx ? mx : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ============================================================
  // 1. マスタデータ（調教・強度・調教師10名・目標レース）
  // ============================================================
  var TRAIN_MENUS = [
    { id: 'turf', name: '芝追い', sub: 'スピード・瞬発', stat: 'speed',   subStat: 'accel',   statLabel: 'スピード', ready: 14, fat: 11, str: 8,  surface: 'turf' },
    { id: 'hill', name: '坂路',   sub: 'パワー・登坂力', stat: 'power',   subStat: 'stamina', statLabel: 'パワー',   ready: 13, fat: 12, str: 9,  surface: 'hill' },
    { id: 'wood', name: 'ウッド', sub: 'スタミナ・持続', stat: 'stamina', subStat: 'guts',    statLabel: 'スタミナ', ready: 12, fat: 9,  str: 6,  surface: 'wood' },
    { id: 'pool', name: 'プール', sub: '心肺・疲労軽減', stat: 'stamina', subStat: 'speed',   statLabel: '心肺',     ready: 8,  fat: 3,  str: 2,  surface: 'pool' },
    { id: 'spar', name: '併せ馬', sub: '勝負根性・2頭',  stat: 'guts',    subStat: 'accel',   statLabel: '勝負根性', ready: 16, fat: 13, str: 10, surface: 'turf', needTwo: true }
  ];

  var INTENSITIES = [
    { id: 'light',  label: '軽め',   mult: 0.72 },
    { id: 'normal', label: '馬なり', mult: 1.00 },
    { id: 'hard',   label: '強め',   mult: 1.32 }
  ];

  var TRAINERS = [
    { id: 't1',  name: '黒田 誠一',   spec: '坂路スパルタ', tags: ['パワー', 'スタミナ'],     growth: 1.15, stressMod: 1.10, fee: 0 },
    { id: 't2',  name: '白石 玲子',   spec: '芝瞬発',       tags: ['芝', 'スピード', 'バランス'], growth: 1.11, stressMod: 0.88, fee: 0 },
    { id: 't3',  name: '橘 健太郎',   spec: 'スピード特化', tags: ['スピード', '芝'],         growth: 1.14, stressMod: 1.02, fee: 80 },
    { id: 't4',  name: '綾瀬 沙織',   spec: 'メンタルケア', tags: ['バランス', 'スピード'],   growth: 1.05, stressMod: 0.70, fee: 60 },
    { id: 't5',  name: '結城 栞',     spec: '調整名人',     tags: ['バランス', '芝'],         growth: 1.09, stressMod: 0.78, fee: 100 },
    { id: 't6',  name: '神谷 宗一郎', spec: 'G1勝負師',     tags: ['芝', 'パワー', 'バランス'], growth: 1.19, stressMod: 1.08, fee: 180 },
    { id: 't7',  name: '藤堂 雅人',   spec: '大器晩成',     tags: ['スタミナ', 'バランス'],   growth: 1.16, stressMod: 0.92, fee: 140 },
    { id: 't8',  name: '鬼塚 剛',     spec: '併せ馬鬼',     tags: ['パワー', 'スタミナ'],     growth: 1.16, stressMod: 1.08, fee: 120 },
    { id: 't9',  name: '南雲 徹',     spec: 'スタミナ重視', tags: ['スタミナ', 'パワー'],     growth: 1.12, stressMod: 0.98, fee: 90 },
    { id: 't10', name: '早川 涼',     spec: 'データ理論',   tags: ['スピード', 'バランス'],   growth: 1.10, stressMod: 0.86, fee: 110 }
  ];

  var RACES = [
    { id: 'r1', name: 'G3 弥生賞',       dist: '芝2000m', prize: 420,  diff: 72 },
    { id: 'r2', name: 'G2 スプリングS',   dist: '芝1800m', prize: 560,  diff: 76 },
    { id: 'r3', name: 'G1 皐月賞',       dist: '芝2000m', prize: 1200, diff: 84 },
    { id: 'r4', name: 'G1 日本ダービー', dist: '芝2400m', prize: 2000, diff: 88 }
  ];

  var FALLBACK_AXIS_LABELS = {
    courage: '気の強さ', calm: '落ち着き', curiosity: '好奇心',
    affection: '人懐っこさ', spirit: '闘争心', docility: '素直さ'
  };

  // ============================================================
  // 2. スコープ済みCSS注入
  // ============================================================
  function ensureStyles() {
    if (document.getElementById('style-stable-plugin')) return;
    var css = [
      '.st-root{position:relative;width:100%;height:100%;--st-panel:rgba(13,18,28,0.80);--st-panel-s:rgba(11,15,23,0.95);--st-border:rgba(255,255,255,0.10);--st-gold:#d4b483;--st-gold-b:rgba(212,180,131,0.48);--st-gold-s:rgba(212,180,131,0.15);--st-text:#f1f5f9;--st-sub:#94a3b8;--st-dim:#64748b;--st-em:#34d399;--st-sky:#60a5fa;--st-amb:#f59e0b;--st-cor:#f87171;color:var(--st-text);}',
      '.st-glass{background:var(--st-panel);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid var(--st-border);}',
      '.st-top{position:absolute;top:max(10px,env(safe-area-inset-top));left:10px;right:10px;display:flex;flex-direction:column;gap:4px;}',
      '.st-row1{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;}',
      '.st-left{display:flex;align-items:center;gap:5px;min-width:0;flex:1 1 auto;}',
      '.st-right{display:flex;align-items:center;gap:4px;flex-shrink:0;}',
      '.st-hpill{display:inline-flex;align-items:center;gap:4px;padding:5px 9px;border-radius:999px;background:var(--st-panel);border:1px solid var(--st-border);color:var(--st-text);font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:142px;backdrop-filter:blur(16px);}',
      '.st-slot{padding:4px 8px;border-radius:999px;background:var(--st-gold-s);border:1px solid var(--st-gold-b);color:var(--st-gold);font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;}',
      '.st-wk{display:flex;flex-direction:column;align-items:center;gap:2px;padding:0 4px;}',
      '.st-wkt{font-size:10.5px;font-weight:700;line-height:1.1;}',
      '.st-aps{display:flex;gap:3px;}',
      '.st-apd{width:4.5px;height:4.5px;border-radius:50%;background:rgba(255,255,255,0.18);}',
      '.st-apd.on{background:var(--st-gold);}',
      '.st-cta{padding:5px 9px;border-radius:999px;border:1px solid var(--st-border);background:var(--st-panel);color:var(--st-text);font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;backdrop-filter:blur(16px);}',
      '.st-cta.ready{background:var(--st-gold);border-color:var(--st-gold);color:#0b0e14;}',
      '.st-icon{width:28px;height:28px;border-radius:50%;border:1px solid var(--st-border);background:var(--st-panel);color:var(--st-sub);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;backdrop-filter:blur(16px);}',
      '.st-icon.active{color:var(--st-gold);border-color:var(--st-gold-b);}',
      '.st-row2{display:flex;align-items:center;gap:6px;padding-left:6px;font-size:10.5px;color:var(--st-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 4px rgba(0,0,0,0.85);}',
      '.st-dot{width:6px;height:6px;border-radius:50%;background:var(--st-em);flex-shrink:0;}',
      '.st-scard{position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 52px);left:10px;width:min(88vw,300px);max-height:58vh;overflow-y:auto;border-radius:14px;padding:12px 14px;display:none;}',
      '.st-scard.open{display:block;}',
      '.st-scgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px 10px;margin-bottom:9px;padding-bottom:8px;border-bottom:1px solid var(--st-border);}',
      '.st-kv{display:flex;flex-direction:column;gap:1px;}',
      '.st-k{font-size:10px;color:var(--st-dim);}.st-v{font-size:11.5px;font-weight:600;}',
      '.st-brow{display:flex;align-items:center;gap:8px;margin-bottom:5px;font-size:10.5px;}',
      '.st-blbl{width:54px;color:var(--st-sub);flex-shrink:0;}',
      '.st-btrk{flex:1;height:4px;border-radius:999px;background:rgba(255,255,255,0.09);overflow:hidden;}',
      '.st-bfill{height:100%;border-radius:999px;background:var(--st-gold);transition:width 0.25s ease;}',
      '.st-ptags{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;}',
      '.st-ptag{padding:2px 7px;border-radius:999px;font-size:10px;font-weight:600;border:1px solid var(--st-gold-b);background:var(--st-gold-s);color:var(--st-gold);}',
      '.st-ptag.dim{border-color:var(--st-border);background:rgba(255,255,255,0.04);color:var(--st-dim);}',
      '.st-tele{position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 54px);left:50%;transform:translateX(-50%);display:none;flex-direction:column;gap:6px;padding:8px 14px;border-radius:14px;min-width:min(90vw,310px);max-width:calc(100vw - 24px);}',
      '.st-tele.show{display:flex;}',
      '.st-tele-top{display:flex;align-items:center;justify-content:space-between;gap:10px;}',
      '.st-tele-l{display:flex;align-items:center;gap:8px;min-width:0;}',
      '.st-tphase{font-size:10.5px;font-weight:700;letter-spacing:0.10em;color:var(--st-gold);white-space:nowrap;}',
      '.st-tmeta{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.st-tbtn{padding:4px 10px;border-radius:999px;border:1px solid var(--st-gold-b);background:var(--st-gold-s);color:var(--st-gold);font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '.st-tbg{width:100%;height:3px;border-radius:999px;background:rgba(255,255,255,0.09);overflow:hidden;}',
      '.st-tfill{height:100%;width:0%;background:linear-gradient(90deg,var(--st-gold),var(--st-em));transition:width 0.08s linear;}',
      '.st-sheet{position:absolute;left:10px;right:10px;bottom:66px;max-width:520px;margin:0 auto;max-height:42vh;border-radius:16px;display:none;flex-direction:column;overflow:hidden;}',
      '.st-sheet.open{display:flex;}',
      '.st-shead{display:flex;align-items:center;justify-content:space-between;padding:9px 13px;border-bottom:1px solid var(--st-border);flex-shrink:0;}',
      '.st-stitle{font-size:12px;font-weight:700;letter-spacing:0.06em;}',
      '.st-shr{display:flex;align-items:center;gap:6px;}',
      '.st-sclose{width:24px;height:24px;border-radius:50%;border:1px solid var(--st-border);background:rgba(255,255,255,0.05);color:var(--st-sub);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;}',
      '.st-sbody{padding:11px 13px;overflow-y:auto;scrollbar-width:thin;}',
      '.st-lbl{font-size:10px;font-weight:600;letter-spacing:0.08em;color:var(--st-dim);margin:0 0 6px;text-transform:uppercase;}',
      '.st-adv{padding:8px 10px;border-radius:10px;background:rgba(212,180,131,0.09);border:1px solid rgba(212,180,131,0.24);font-size:11px;margin-bottom:10px;}',
      '.st-prow{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}',
      '.st-pill{padding:5px 10px;border-radius:999px;border:1px solid var(--st-border);background:rgba(255,255,255,0.03);color:var(--st-sub);font-size:11px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;}',
      '.st-pill.active{border-color:var(--st-gold-b);background:var(--st-gold-s);color:var(--st-gold);}',
      '.st-pill.disabled{opacity:0.36;pointer-events:none;}',
      '.st-sw{width:8px;height:8px;border-radius:50%;border:1px solid rgba(255,255,255,0.4);}',
      '.st-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:3px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid var(--st-border);margin-bottom:10px;}',
      '.st-sbtn{padding:5px 6px;border-radius:7px;border:none;background:transparent;color:var(--st-sub);font-size:11px;font-weight:600;cursor:pointer;}',
      '.st-sbtn.active{background:var(--st-gold-s);color:var(--st-gold);}',
      '.st-drow{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}',
      '.st-dchip{padding:3px 8px;border-radius:6px;background:rgba(255,255,255,0.04);border:1px solid var(--st-border);font-size:10.5px;color:var(--st-sub);}',
      '.st-dchip.pos{color:var(--st-em);border-color:rgba(52,211,153,0.28);}',
      '.st-dchip.warn{color:var(--st-amb);border-color:rgba(245,158,11,0.28);}',
      '.st-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px;}',
      '.st-cbtn{text-align:left;padding:8px 10px;border-radius:10px;border:1px solid var(--st-border);background:rgba(255,255,255,0.025);color:var(--st-text);cursor:pointer;display:flex;flex-direction:column;gap:2px;}',
      '.st-cbtn.active{border-color:var(--st-gold-b);background:var(--st-gold-s);}',
      '.st-ct{font-size:11.5px;font-weight:600;}.st-cs{font-size:10px;color:var(--st-sub);}',
      '.st-pbtn{width:100%;padding:9px 14px;border-radius:10px;border:none;background:var(--st-gold);color:#0b0e14;font-size:12px;font-weight:700;letter-spacing:0.05em;cursor:pointer;}',
      '.st-pbtn:disabled{opacity:0.38;cursor:default;}',
      '.st-secbtn{width:100%;padding:8px 12px;border-radius:10px;border:1px solid var(--st-border);background:rgba(255,255,255,0.06);color:var(--st-text);font-size:11.5px;font-weight:600;cursor:pointer;margin-top:6px;}',
      '.st-trow{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--st-border);background:rgba(255,255,255,0.025);margin-bottom:6px;}',
      '.st-trow.active{border-color:var(--st-gold-b);background:var(--st-gold-s);}',
      '.st-comp{font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid var(--st-gold-b);color:var(--st-gold);margin-left:4px;}',
      '.st-dock{position:absolute;left:10px;right:10px;bottom:8px;max-width:440px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:16px;}',
      '.st-tab{position:relative;border:none;background:transparent;color:var(--st-sub);padding:6px 4px;border-radius:11px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10.5px;font-weight:600;cursor:pointer;}',
      '.st-tab.active{background:var(--st-gold-s);color:var(--st-gold);}',
      '.st-tab.active::before{content:"";position:absolute;top:0;left:26%;right:26%;height:2px;border-radius:999px;background:var(--st-gold);}',
      '.st-root.showcase .st-left,.st-root.showcase .st-row2,.st-root.showcase .st-wk,.st-root.showcase .st-cta,.st-root.showcase [data-action="toggle-sound"],.st-root.showcase .st-scard,.st-root.showcase .st-sheet,.st-root.showcase .st-dock{display:none!important;}',
      '.st-rmodal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(6,9,14,0.82);backdrop-filter:blur(10px);pointer-events:auto;}',
      '.st-rmodal.open{display:flex;}',
      '.st-rcard{width:min(92vw,380px);border-radius:16px;padding:18px;background:rgba(11,15,23,0.96);border:1px solid rgba(255,255,255,0.12);color:#f1f5f9;}',
      '.st-rtitle{font-size:14.5px;font-weight:700;color:#d4b483;margin-bottom:4px;}',
      '.st-rsub{font-size:11.5px;color:#94a3b8;margin-bottom:12px;}',
      '.st-ticker{padding:11px 13px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.10);font-size:12px;margin-bottom:14px;min-height:58px;}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'style-stable-plugin';
    st.textContent = css;
    document.head.appendChild(st);
  }

  var ICONS = {
    train: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
    care: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    trainer: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    tack: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    soundOff: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    soundOn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    eye: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    close: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    chev: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polyline points="6 9 12 15 18 9"/></svg>'
  };

  // ============================================================
  // 3. 調教用ダーク×シャンパンゴールド 2ボーン腕ジョッキー生成ヘルパー
  // ============================================================
  function attachTrainingJockey(THREE, rig, horsesGroup) {
    var jGroup = new THREE.Group();
    jGroup.visible = false;
    rig.body.add(jGroup);

    var jSuitMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.65 });
    var jGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4b483, roughness: 0.42, metalness: 0.28 });
    var jHelmetMat = new THREE.MeshStandardMaterial({ color: 0x0f141e, roughness: 0.25, metalness: 0.25 });
    var jSkinMat = new THREE.MeshStandardMaterial({ color: 0xdcb494, roughness: 0.72 });
    var leatherMat = new THREE.MeshStandardMaterial({ color: 0x1e1815, roughness: 0.58 });
    var whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });

    var saddleCloth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.54), jGoldMat);
    saddleCloth.position.set(0, 1.59, 0.04);
    jGroup.add(saddleCloth);

    var saddle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.10, 0.40), leatherMat);
    saddle.position.set(0, 1.63, 0.03);
    jGroup.add(saddle);

    var jRoot = new THREE.Group();
    jRoot.position.set(0, 1.66, 0.03);
    jGroup.add(jRoot);

    var sides = [1, -1];
    for (var jl = 0; jl < 2; jl++) {
      var js = sides[jl];
      var jThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.34, 10), whiteMat);
      jThigh.position.set(js * 0.29, -0.06, 0.10);
      jThigh.rotation.x = 0.78;
      jRoot.add(jThigh);

      var jBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.34, 10), leatherMat);
      jBoot.position.set(js * 0.30, -0.26, 0.06);
      jBoot.rotation.x = -0.45;
      jRoot.add(jBoot);
    }

    var jTorso = new THREE.Group();
    jTorso.position.set(0, 0.02, 0);
    jRoot.add(jTorso);

    var jChest = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.44, 14), jSuitMat);
    jChest.scale.set(1.12, 1.0, 0.78);
    jChest.position.y = 0.22;
    jTorso.add(jChest);

    var jStripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.22), jGoldMat);
    jStripe.position.y = 0.26;
    jTorso.add(jStripe);

    var jHead = new THREE.Group();
    jHead.position.set(0, 0.48, 0.02);
    jTorso.add(jHead);
    jHead.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), jSkinMat));
    var jHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), jHelmetMat);
    jHelmet.position.y = 0.015;
    jHead.add(jHelmet);
    var jBrim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.09), jGoldMat);
    jBrim.position.set(0, 0.035, 0.10);
    jHead.add(jBrim);

    function makeArm(side) {
      var sh = new THREE.Group();
      sh.position.set(side * 0.165, 0.38, 0.02);
      jTorso.add(sh);
      var ua = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.034, 0.27, 10), jSuitMat);
      ua.position.y = -0.135; sh.add(ua);
      var el = new THREE.Group();
      el.position.y = -0.27; sh.add(el);
      var fa = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.026, 0.25, 10), jSuitMat);
      fa.position.y = -0.125; el.add(fa);
      var hd = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), jGoldMat);
      hd.position.y = -0.26; el.add(hd);
      return { shoulder: sh, elbow: el, hand: hd };
    }

    var reinGeo = new THREE.CylinderGeometry(0.007, 0.007, 1, 6);
    var reinL = new THREE.Mesh(reinGeo, leatherMat);
    var reinR = new THREE.Mesh(reinGeo, leatherMat);
    reinL.visible = false; reinR.visible = false;
    horsesGroup.add(reinL, reinR);

    return {
      group: jGroup,
      root: jRoot,
      torso: jTorso,
      head: jHead,
      armL: makeArm(1),
      armR: makeArm(-1),
      reinL: reinL,
      reinR: reinR
    };
  }

  // 性格観察（未発見の軸またはタグを1つ開示）
  function discoverPersonalityClue(horse) {
    if (!horse || !horse.personality) return null;
    var p = horse.personality;
    var disc = p.discovered || (p.discovered = { axes: [], likes: [], dislikes: [], tags: [] });
    var allAxes = (global.EquineBreeding && global.EquineBreeding.PERSONALITY_AXES) || Object.keys(FALLBACK_AXIS_LABELS);
    var axisLabels = (global.EquineBreeding && global.EquineBreeding.AXIS_LABELS) || FALLBACK_AXIS_LABELS;

    var hiddenAxes = allAxes.filter(function (a) { return disc.axes.indexOf(a) === -1; });
    var hiddenTags = (p.tags || []).filter(function (t) { return disc.tags.indexOf(t) === -1; });

    if (hiddenTags.length > 0 && (hiddenAxes.length === 0 || Math.random() < 0.35)) {
      var tId = hiddenTags[Math.floor(Math.random() * hiddenTags.length)];
      disc.tags.push(tId);
      var def = global.EquineBreeding && global.EquineBreeding.REGISTRY.ptags.get(tId);
      return '個性タグ「' + (def ? def.name : tId) + '」を発見！';
    }
    if (hiddenAxes.length > 0) {
      var ax = hiddenAxes[Math.floor(Math.random() * hiddenAxes.length)];
      disc.axes.push(ax);
      return '性格「' + (axisLabels[ax] || ax) + ': ' + p.axes[ax] + '」が判明！';
    }
    return null;
  }

  // ============================================================
  // 4. 厩舎プラグイン本体
  // ============================================================
  var ui = {
    activeTab: null,
    statusOpen: false,
    tackView: 'full',
    careView: 'full',
    selectedMenu: 'turf',
    selectedIntensity: 'normal',
    showcase: false,
    careAnimTimer: 0,
    mascotHappyTimer: 0,
    trainSeq: {
      mode: 'studio', // studio | preview | running | postStep
      phase: 'STEP',
      t: 0,
      totalDur: 11.2,
      menuId: 'turf',
      intensityId: 'normal',
      lastSummary: '',
      strideAcc: 0
    },
    raceModal: {
      open: false,
      stage: 'strategy',
      strategy: '差し',
      ticker: '',
      resultText: ''
    }
  };

  var rt = null;

  var StablePlugin = {
    id: 'stable',
    name: '厩舎',
    icon: '🏇',
    theme: 'dark',
    defaultFov: 40,
    cameraFar: 120,
    useShadows: false,

    mount: function (ctx) {
      ensureStyles();
      var THREE = ctx.THREE;
      var Coats = global.EquineCoats;
      var Factory = global.EquineHorseFactory;
      var Mascots = global.EquineMascots;

      // 1. シーン・照明・グループ構築
      ctx.scene.background = new THREE.Color(0x0b0e14);
      ctx.scene.fog = new THREE.FogExp2(0x0b0e14, 0.036);

      var studioGroup = new THREE.Group();
      var trackGroup = new THREE.Group();
      var horsesGroup = new THREE.Group();
      var mascotGroup = new THREE.Group();
      var particlesGroup = new THREE.Group();
      ctx.scene.add(studioGroup, trackGroup, horsesGroup, mascotGroup, particlesGroup);

      ctx.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0b0e14, 0.65));
      var keyLight = new THREE.DirectionalLight(0xf8fafc, 1.05); keyLight.position.set(5.5, 8.5, 6.0); ctx.scene.add(keyLight);
      var fillLight = new THREE.DirectionalLight(0x64748b, 0.45); fillLight.position.set(-6.0, 4.0, 4.5); ctx.scene.add(fillLight);
      var rimLight = new THREE.DirectionalLight(0xd4b483, 1.15); rimLight.position.set(-4.5, 5.2, -6.5); ctx.scene.add(rimLight);

      // シック建築グリッドスタジオ
      var gridC = document.createElement('canvas');
      gridC.width = 512; gridC.height = 512;
      var gg = gridC.getContext('2d');
      gg.fillStyle = '#0d111a'; gg.fillRect(0, 0, 512, 512);
      gg.strokeStyle = 'rgba(148,163,184,0.08)'; gg.lineWidth = 1;
      for (var s = 1; s < 4; s++) {
        var p = s * 128;
        gg.beginPath(); gg.moveTo(p, 0); gg.lineTo(p, 512); gg.stroke();
        gg.beginPath(); gg.moveTo(0, p); gg.lineTo(512, p); gg.stroke();
      }
      gg.strokeStyle = 'rgba(212,180,131,0.22)'; gg.lineWidth = 1.5; gg.strokeRect(0.5, 0.5, 511, 511);
      gg.strokeStyle = 'rgba(212,180,131,0.58)'; gg.lineWidth = 2;
      gg.beginPath();
      gg.moveTo(0, 12); gg.lineTo(0, 0); gg.lineTo(12, 0);
      gg.moveTo(500, 0); gg.lineTo(512, 0); gg.lineTo(512, 12);
      gg.moveTo(0, 500); gg.lineTo(0, 512); gg.lineTo(12, 512);
      gg.moveTo(500, 512); gg.lineTo(512, 512); gg.lineTo(512, 500);
      gg.stroke();
      var gridTex = new THREE.CanvasTexture(gridC);
      gridTex.wrapS = THREE.RepeatWrapping; gridTex.wrapT = THREE.RepeatWrapping; gridTex.repeat.set(22, 22);

      var gridFloor = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.88, metalness: 0.08 }));
      gridFloor.rotation.x = -Math.PI / 2;
      studioGroup.add(gridFloor);

      var ringGold = new THREE.Mesh(new THREE.RingGeometry(1.78, 1.815, 64), new THREE.MeshBasicMaterial({ color: 0xd4b483, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
      ringGold.rotation.x = -Math.PI / 2; ringGold.position.y = 0.005; studioGroup.add(ringGold);
      var ringSlate = new THREE.Mesh(new THREE.RingGeometry(2.65, 2.68, 64), new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
      ringSlate.rotation.x = -Math.PI / 2; ringSlate.position.y = 0.004; studioGroup.add(ringSlate);

      var finMat = new THREE.MeshStandardMaterial({ color: 0x151c29, roughness: 0.72, metalness: 0.18 });
      var finAccMat = new THREE.MeshBasicMaterial({ color: 0xd4b483, transparent: true, opacity: 0.22 });
      for (var fi = -2; fi <= 2; fi++) {
        var fx = fi * 2.6, fz = -6.8 - Math.abs(fi) * 0.45, fh = 5.4 - Math.abs(fi) * 0.4;
        var fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, fh, 0.72), finMat); fin.position.set(fx, fh * 0.5, fz); studioGroup.add(fin);
        var edg = new THREE.Mesh(new THREE.BoxGeometry(0.03, fh, 0.03), finAccMat); edg.position.set(fx, fh * 0.5, fz + 0.37); studioGroup.add(edg);
      }

      // 調教トラック（芝・坂路・ウッド・プール）
      var turfC = document.createElement('canvas');
      turfC.width = 256; turfC.height = 256;
      var tg = turfC.getContext('2d');
      tg.fillStyle = '#193c2a'; tg.fillRect(0, 0, 256, 256);
      tg.fillStyle = '#1f4934'; for (var y = 0; y < 256; y += 32) tg.fillRect(0, y, 256, 16);
      tg.fillStyle = 'rgba(255,255,255,0.03)'; for (var tn = 0; tn < 400; tn++) tg.fillRect(Math.random() * 256, Math.random() * 256, 2, 5);
      var turfTex = new THREE.CanvasTexture(turfC);
      turfTex.wrapS = THREE.RepeatWrapping; turfTex.wrapT = THREE.RepeatWrapping; turfTex.repeat.set(4, 18);

      var trackMat = new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.90, metalness: 0.02 });
      var trackFloor = new THREE.Mesh(new THREE.PlaneGeometry(24, 90), trackMat);
      trackFloor.rotation.x = -Math.PI / 2; trackGroup.add(trackFloor);

      var railGroup = new THREE.Group(); trackGroup.add(railGroup);
      var railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 });
      var rTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 84), railMat); rTop.position.set(-2.45, 0.95, 0); railGroup.add(rTop);
      var rMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 84), railMat); rMid.position.set(-2.45, 0.56, 0); railGroup.add(rMid);
      var railPosts = [];
      for (var rp = 0; rp < 16; rp++) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.02, 0.10), railMat);
        post.position.set(-2.45, 0.51, -32 + rp * 4.2); railGroup.add(post); railPosts.push(post);
      }
      var furlongPoles = [];
      var poleGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4b483, roughness: 0.35, metalness: 0.4 });
      for (var fp = 0; fp < 5; fp++) {
        var pole = new THREE.Group();
        var pc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 10), railMat); pc.position.y = 1.1; pole.add(pc);
        var pt = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), poleGoldMat); pt.position.y = 2.22; pole.add(pt);
        pole.position.set(-2.85, 0, -28 + fp * 14); railGroup.add(pole); furlongPoles.push(pole);
      }

      var poolGroup = new THREE.Group();
      var poolWater = new THREE.Mesh(new THREE.PlaneGeometry(14, 46), new THREE.MeshStandardMaterial({ color: 0x0e4f63, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.72 }));
      poolWater.rotation.x = -Math.PI / 2; poolWater.position.y = 0.88; poolGroup.add(poolWater);
      var ripples = [];
      for (var ri = 0; ri < 3; ri++) {
        var rMesh = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.50, 32), new THREE.MeshBasicMaterial({ color: 0x99f6e4, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
        rMesh.rotation.x = -Math.PI / 2; rMesh.position.y = 0.89; poolGroup.add(rMesh);
        ripples.push({ mesh: rMesh, phase: ri * 0.33 });
      }
      poolGroup.visible = false; trackGroup.add(poolGroup); trackGroup.visible = false;

      // 芝・砂・水しぶきパーティクル
      var PART_N = 48;
      var partPos = new Float32Array(PART_N * 3);
      var partVel = [];
      for (var pi = 0; pi < PART_N; pi++) { partPos[pi * 3 + 1] = -10; partVel.push({ x: 0, y: 0, z: 0, life: 0 }); }
      var partGeo = new THREE.BufferGeometry();
      partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
      var partMat = new THREE.PointsMaterial({ color: 0x6ee7b7, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false });
      particlesGroup.add(new THREE.Points(partGeo, partMat));

      // 統一3D馬（メイン＋併せ馬パートナー）＆調教ジョッキー
      var mainRig = Factory.buildHorse({ dropShadow: true, dropShadowOpacity: 0.44 });
      var partnerRig = Factory.buildHorse({ dropShadow: true, dropShadowOpacity: 0.44 });
      partnerRig.root.position.set(1.45, 0, -0.35);
      partnerRig.root.visible = false;
      horsesGroup.add(mainRig.root, partnerRig.root);
      var mainJockey = attachTrainingJockey(THREE, mainRig, horsesGroup);
      var partnerJockey = attachTrainingJockey(THREE, partnerRig, horsesGroup);

      // 共通マスコット（コロン＆クロ）
      var dogMascot = Mascots.buildDog();
      dogMascot.root.position.set(1.12, 0, 0.62); dogMascot.root.rotation.y = -0.45; dogMascot.root.visible = false;
      var catMascot = Mascots.buildCat();
      catMascot.root.position.set(-1.05, 0, 0.68); catMascot.root.rotation.y = 0.55; catMascot.root.visible = false;
      mascotGroup.add(dogMascot.root, catMascot.root);

      var camState = {
        yaw: 0.74, pitch: 0.20, dist: 4.85,
        targetYaw: 0.74, targetPitch: 0.20, targetDist: 4.85,
        look: new THREE.Vector3(0, 1.15, 0),
        targetLook: new THREE.Vector3(0, 1.15, 0),
        userDragging: false
      };

      rt = {
        ctx: ctx,
        studioGroup: studioGroup, trackGroup: trackGroup, horsesGroup: horsesGroup,
        mascotGroup: mascotGroup, particlesGroup: particlesGroup,
        trackMat: trackMat, turfTex: turfTex, railGroup: railGroup, poolGroup: poolGroup,
        railPosts: railPosts, furlongPoles: furlongPoles, ripples: ripples,
        partGeo: partGeo, partMat: partMat, partPos: partPos, partVel: partVel,
        mainRig: mainRig, partnerRig: partnerRig, mainJockey: mainJockey, partnerJockey: partnerJockey,
        dogMascot: dogMascot, catMascot: catMascot,
        camState: camState,
        tmpHand: new THREE.Vector3(), tmpBit: new THREE.Vector3(), tmpMid: new THREE.Vector3(), tmpDir: new THREE.Vector3(),
        upVec: new THREE.Vector3(0, 1, 0)
      };

      // 2. HUD & モーダルDOM構築
      ctx.hudRoot.innerHTML =
        '<div id="st-root" class="st-root">' +
          '<div class="st-top">' +
            '<div class="st-row1 ui-interactive">' +
              '<div class="st-left">' +
                '<button class="st-hpill" type="button" data-action="toggle-status"><span id="st-hname"></span>' + ICONS.chev + '</button>' +
                '<button id="st-slot" class="st-slot" type="button" data-action="slot-action"></button>' +
              '</div>' +
              '<div class="st-right">' +
                '<div class="st-wk"><span id="st-wk" class="st-wkt num">W1</span><div class="st-aps"><span id="st-ap0" class="st-apd on"></span><span id="st-ap1" class="st-apd on"></span></div></div>' +
                '<button id="st-next" class="st-cta" type="button" data-action="next-week">次週 →</button>' +
                '<button id="st-sound" class="st-icon" type="button" data-action="toggle-sound" aria-label="Sound"></button>' +
                '<button id="st-show" class="st-icon" type="button" data-action="toggle-showcase" aria-label="鑑賞">' + ICONS.eye + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="st-row2"><span id="st-cdot" class="st-dot"></span><span id="st-sub" class="num"></span></div>' +
          '</div>' +
          '<div id="st-scard" class="st-scard st-glass ui-interactive"></div>' +
          '<div id="st-tele" class="st-tele st-glass ui-interactive">' +
            '<div class="st-tele-top">' +
              '<div class="st-tele-l"><span id="st-tphase" class="st-tphase"></span><span id="st-tmeta" class="st-tmeta num"></span></div>' +
              '<button id="st-tbtn" class="st-tbtn" type="button" data-action="tele-action"></button>' +
            '</div>' +
            '<div id="st-tbg" class="st-tbg"><div id="st-tfill" class="st-tfill"></div></div>' +
          '</div>' +
          '<div id="st-sheet" class="st-sheet st-glass ui-interactive">' +
            '<div class="st-shead">' +
              '<span id="st-stitle" class="st-stitle">調教</span>' +
              '<div class="st-shr">' +
                '<div id="st-sextra" class="st-prow" style="margin:0;"></div>' +
                '<button class="st-sclose" type="button" data-action="close-sheet">' + ICONS.close + '</button>' +
              '</div>' +
            '</div>' +
            '<div id="st-sbody" class="st-sbody"></div>' +
          '</div>' +
          '<div class="st-dock st-glass ui-interactive">' +
            '<button class="st-tab" type="button" data-action="open-tab" data-id="train">' + ICONS.train + '<span>調教</span></button>' +
            '<button class="st-tab" type="button" data-action="open-tab" data-id="care">' + ICONS.care + '<span>ケア</span></button>' +
            '<button class="st-tab" type="button" data-action="open-tab" data-id="trainer">' + ICONS.trainer + '<span>調教師</span></button>' +
            '<button class="st-tab" type="button" data-action="open-tab" data-id="tack">' + ICONS.tack + '<span>馬具</span></button>' +
          '</div>' +
        '</div>';

      ctx.modalRoot.innerHTML = '<div id="st-rmodal" class="st-rmodal"><div id="st-rcard" class="st-rcard"></div></div>';

      // 3. ストア＆ロジックヘルパー
      var stState = ctx.store.state.stable;
      var meta = ctx.store.state.meta;

      function curHorse() { return ctx.store.getActiveStableHorse(); }
      function curTrainer() {
        for (var i = 0; i < TRAINERS.length; i++) if (TRAINERS[i].id === stState.trainerId) return TRAINERS[i];
        return TRAINERS[0];
      }
      function getRace(id) {
        for (var i = 0; i < RACES.length; i++) if (RACES[i].id === id) return RACES[i];
        return RACES[0];
      }
      function getMenu(id) {
        for (var i = 0; i < TRAIN_MENUS.length; i++) if (TRAIN_MENUS[i].id === id) return TRAIN_MENUS[i];
        return TRAIN_MENUS[0];
      }
      function getIntensity(id) {
        for (var i = 0; i < INTENSITIES.length; i++) if (INTENSITIES[i].id === id) return INTENSITIES[i];
        return INTENSITIES[1];
      }
      function getCompat(h, tr) {
        var m = 0, tags = h.tags || [];
        for (var i = 0; i < tags.length; i++) if (tr.tags.indexOf(tags[i]) !== -1) m++;
        if (m >= 2) return { label: '◎ 抜群', mult: 1.18, stress: 0.84 };
        if (m === 1) return { label: '○ 良好', mult: 1.07, stress: 0.94 };
        return { label: '△ 普通', mult: 1.00, stress: 1.04 };
      }
      function getCondMeta(h) {
        if (h.fatigue >= 68 || h.stress >= 68) return { label: '疲労注意', color: '#f87171' };
        if (h.condition >= 82) return { label: '絶好調', color: '#34d399' };
        if (h.condition >= 65) return { label: '好調', color: '#d4b483' };
        return { label: '普通', color: '#94a3b8' };
      }
      function getAdvice(h, tr) {
        if (h.fatigue >= 60) return tr.name + '「少し疲れが見えます。今週はケアかプールで抜いておきましょう。」';
        if (h.stress >= 60) return tr.name + '「気合が入りすぎています。ブラッシングやマスコットで落ち着かせたいですね。」';
        if (h.weeksLeft <= 1) return tr.name + '「いよいよ本番間近。芝追いで鋭い反応を確認して仕上げましょう。」';
        return tr.name + '「毛艶も動きも良好です。' + tr.spec + 'の方針で順調に伸ばしていけます。」';
      }
      function getPortraitFactor() {
        var aspect = Math.max(window.innerWidth, 1) / Math.max(window.innerHeight, 1);
        return aspect < 1 ? clamp(0.74 / Math.max(aspect, 0.50), 1.0, 1.52) : 1.0;
      }
      function getActiveSurface() {
        var seq = ui.trainSeq;
        if (seq.mode === 'postStep' || (seq.mode === 'running' && seq.phase === 'COOLDOWN')) return 'turf';
        return getMenu(seq.menuId).surface;
      }
      rt.getActiveSurface = getActiveSurface;

      function syncHorseVisuals(rig, h) {
        Factory.applyHorseData(rig, h, { isFoal: false, allowTack: true, showRaceTack: false });
      }

      function syncEnvironment() {
        var seq = ui.trainSeq;
        var onCourse = (seq.mode !== 'studio');
        studioGroup.visible = !onCourse;
        trackGroup.visible = onCourse;
        particlesGroup.visible = onCourse;
        mascotGroup.visible = !onCourse;

        var surface = getActiveSurface();
        if (surface === 'turf') {
          trackMat.map = turfTex; trackMat.color.setHex(0xffffff); trackMat.needsUpdate = true;
          partMat.color.setHex(0x6ee7b7); trackGroup.rotation.x = 0; railGroup.visible = true; poolGroup.visible = false;
        } else if (surface === 'hill') {
          trackMat.map = null; trackMat.color.setHex(0x3a2a1e); trackMat.needsUpdate = true;
          partMat.color.setHex(0xc2a07a); trackGroup.rotation.x = -0.155; railGroup.visible = true; poolGroup.visible = false;
        } else if (surface === 'wood') {
          trackMat.map = null; trackMat.color.setHex(0x32241a); trackMat.needsUpdate = true;
          partMat.color.setHex(0xb89670); trackGroup.rotation.x = 0; railGroup.visible = true; poolGroup.visible = false;
        } else {
          trackMat.map = null; trackMat.color.setHex(0x0b2a36); trackMat.needsUpdate = true;
          partMat.color.setHex(0x99f6e4); trackGroup.rotation.x = 0; railGroup.visible = false; poolGroup.visible = true;
        }

        var showJockey = onCourse && surface !== 'pool';
        mainJockey.group.visible = showJockey;
        mainJockey.reinL.visible = showJockey;
        mainJockey.reinR.visible = showJockey;

        var showPartner = onCourse && seq.menuId === 'spar' && stState.unlockedSecond && seq.mode !== 'postStep' && seq.phase !== 'COOLDOWN';
        partnerRig.root.visible = showPartner;
        partnerJockey.group.visible = showPartner;
        partnerJockey.reinL.visible = showPartner;
        partnerJockey.reinR.visible = showPartner;
        if (showPartner) {
          syncHorseVisuals(partnerRig, stState.horses[stState.activeSlot === 0 ? 1 : 0]);
        }

        dogMascot.root.visible = !onCourse && stState.companion === 'dog';
        catMascot.root.visible = !onCourse && stState.companion === 'cat';
      }
      rt.syncEnvironment = syncEnvironment;

      function updateCameraTargets() {
        var pm = getPortraitFactor();
        var sheetOpen = !!ui.activeTab;
        var baseDist = 4.70, lookX = 0, lookY = 1.14, lookZ = 0;
        var yaw = camState.targetYaw, pitch = camState.targetPitch;

        if (ui.trainSeq.mode === 'running') {
          baseDist = 5.0; lookY = 1.24;
        } else if (ui.trainSeq.mode === 'preview' || ui.trainSeq.mode === 'postStep') {
          baseDist = 5.0; lookY = sheetOpen ? 0.86 : 1.16;
        } else if (ui.activeTab === 'care' && ui.careView === 'mascot' && stState.companion !== 'none') {
          if (stState.companion === 'dog') {
            baseDist = 1.55; lookX = 1.12; lookY = 0.34; lookZ = 0.64; yaw = 0.22; pitch = 0.18;
          } else {
            baseDist = 1.35; lookX = -1.05; lookY = 0.24; lookZ = 0.68; yaw = -0.25; pitch = 0.18;
          }
        } else if (ui.activeTab === 'tack') {
          if (ui.tackView === 'head') { baseDist = 2.45; lookY = 1.66; lookZ = 0.80; yaw = 0.64; pitch = 0.14; }
          else if (ui.tackView === 'legs') { baseDist = 3.05; lookY = 0.42; lookZ = 0; yaw = 0.88; pitch = 0.12; }
          else { baseDist = 4.95; lookY = 0.86; }
        } else if (sheetOpen) {
          baseDist = 5.1; lookY = 0.84;
        }

        camState.targetDist = baseDist * pm;
        camState.targetLook.set(lookX, lookY, lookZ);
        if (!camState.userDragging && ui.trainSeq.mode !== 'running') {
          camState.targetYaw = yaw;
          camState.targetPitch = pitch;
        }
      }
      rt.updateCameraTargets = updateCameraTargets;

      function exitTrainingToStudio() {
        ui.trainSeq.mode = 'studio';
        ui.trainSeq.phase = 'STEP';
        ui.trainSeq.t = 0;
        camState.userDragging = false;
        syncEnvironment();
        updateCameraTargets();
        renderTelemetry();
      }

      // 4. UIレンダリング
      function renderTopHUD() {
        var h = curHorse(), cond = getCondMeta(h), race = getRace(h.targetRaceId);
        document.getElementById('st-hname').textContent = h.name;
        document.getElementById('st-cdot').style.background = cond.color;
        document.getElementById('st-sub').textContent =
          cond.label + ' · ' + race.name + (h.weeksLeft <= 0 ? ' 今週出走' : ' 残' + h.weeksLeft + '週') + ' · 資金 ' + meta.funds.toLocaleString() + '万';

        document.getElementById('st-slot').textContent = !stState.unlockedSecond ? '+2頭目' : (stState.activeSlot === 0 ? '1号/切替' : '2号/切替');
        document.getElementById('st-wk').textContent = 'W' + meta.week;
        document.getElementById('st-ap0').classList.toggle('on', meta.ap >= 1);
        document.getElementById('st-ap1').classList.toggle('on', meta.ap >= 2);

        var sBtn = document.getElementById('st-sound');
        sBtn.innerHTML = ctx.audio.enabled ? ICONS.soundOn : ICONS.soundOff;
        sBtn.classList.toggle('active', !!ctx.audio.enabled);

        var nextBtn = document.getElementById('st-next');
        if (h.weeksLeft <= 0) { nextBtn.textContent = '出走'; nextBtn.classList.add('ready'); }
        else { nextBtn.textContent = '次週 →'; nextBtn.classList.remove('ready'); }

        var sc = document.getElementById('st-scard');
        sc.classList.toggle('open', ui.statusOpen);
        if (ui.statusOpen) {
          var tr = curTrainer(), cp = getCompat(h, tr);
          var pObj = h.personality || { axes: {}, tags: [], discovered: { axes: [], tags: [] } };
          var axLbls = (global.EquineBreeding && global.EquineBreeding.AXIS_LABELS) || FALLBACK_AXIS_LABELS;
          var pTagsHtml = '';
          for (var a = 0; a < pObj.discovered.axes.length; a++) {
            var ak = pObj.discovered.axes[a];
            pTagsHtml += '<span class="st-ptag">' + (axLbls[ak] || ak) + ' ' + pObj.axes[ak] + '</span>';
          }
          for (var t = 0; t < pObj.discovered.tags.length; t++) {
            var tid = pObj.discovered.tags[t];
            var td = global.EquineBreeding && global.EquineBreeding.REGISTRY.ptags.get(tid);
            pTagsHtml += '<span class="st-ptag">' + (td ? td.name : tid) + '</span>';
          }
          if (!pTagsHtml) pTagsHtml = '<span class="st-ptag dim">性格未観察（ケア・調教で判明）</span>';

          sc.innerHTML =
            '<div class="st-scgrid">' +
              '<div class="st-kv"><span class="st-k">毛色・柄</span><span class="st-v">' + Coats.COATS[Coats.resolveCoatId(h.coat)].name + ' · ' + (Coats.PATTERNS[h.pattern] ? Coats.PATTERNS[h.pattern].name : '無地') + '</span></div>' +
              '<div class="st-kv"><span class="st-k">馬体重 / 戦績</span><span class="st-v num">' + h.weight + 'kg · ' + h.record.join('-') + '</span></div>' +
              '<div class="st-kv"><span class="st-k">担当調教師</span><span class="st-v">' + tr.name + '</span></div>' +
              '<div class="st-kv"><span class="st-k">相性バフ</span><span class="st-v" style="color:var(--st-gold)">' + cp.label + '</span></div>' +
            '</div>' +
            '<div class="st-brow"><span class="st-blbl">スピード</span><div class="st-btrk"><div class="st-bfill" style="width:' + Math.round(h.stats.speed) + '%"></div></div><span class="num">' + Math.round(h.stats.speed) + '</span></div>' +
            '<div class="st-brow"><span class="st-blbl">スタミナ</span><div class="st-btrk"><div class="st-bfill" style="width:' + Math.round(h.stats.stamina) + '%"></div></div><span class="num">' + Math.round(h.stats.stamina) + '</span></div>' +
            '<div class="st-brow"><span class="st-blbl">パワー</span><div class="st-btrk"><div class="st-bfill" style="width:' + Math.round(h.stats.power) + '%"></div></div><span class="num">' + Math.round(h.stats.power) + '</span></div>' +
            '<div class="st-brow"><span class="st-blbl">仕上がり</span><div class="st-btrk"><div class="st-bfill" style="width:' + Math.round(h.readiness) + '%;background:var(--st-em)"></div></div><span class="num">' + Math.round(h.readiness) + '</span></div>' +
            '<div class="st-brow"><span class="st-blbl">疲労</span><div class="st-btrk"><div class="st-bfill" style="width:' + Math.round(h.fatigue) + '%;background:' + (h.fatigue > 65 ? 'var(--st-cor)' : 'var(--st-amb)') + '"></div></div><span class="num">' + Math.round(h.fatigue) + '</span></div>' +
            '<div class="st-brow"><span class="st-blbl">ストレス</span><div class="st-btrk"><div class="st-bfill" style="width:' + Math.round(h.stress) + '%;background:' + (h.stress > 65 ? 'var(--st-cor)' : 'var(--st-sky)') + '"></div></div><span class="num">' + Math.round(h.stress) + '</span></div>' +
            '<div class="st-ptags">' + pTagsHtml + '</div>';
        }

        var tabs = ctx.hudRoot.querySelectorAll('.st-tab');
        for (var i = 0; i < tabs.length; i++) {
          tabs[i].classList.toggle('active', tabs[i].getAttribute('data-id') === ui.activeTab);
        }
      }

      function renderTelemetry() {
        var hud = document.getElementById('st-tele');
        if (!hud) return;
        var seq = ui.trainSeq;
        if (seq.mode === 'running') {
          hud.classList.add('show');
          document.getElementById('st-tbg').style.display = 'block';
          document.getElementById('st-tphase').textContent = seq.phase;
          var f4 = (54.6 - clamp(seq.t, 0, 8.8) * 0.34).toFixed(1);
          var f1 = (12.8 - clamp(seq.t - 3.8, 0, 5.0) * 0.24).toFixed(1);
          document.getElementById('st-tmeta').textContent = '4F ' + f4 + ' / 1F ' + f1;
          document.getElementById('st-tbtn').textContent = 'スキップ';
          document.getElementById('st-tfill').style.width = clamp((seq.t / seq.totalDur) * 100, 0, 100) + '%';
        } else if (seq.mode === 'postStep') {
          hud.classList.add('show');
          document.getElementById('st-tbg').style.display = 'none';
          document.getElementById('st-tphase').textContent = 'TURF · STEP';
          document.getElementById('st-tmeta').textContent = seq.lastSummary || 'クールダウン完了';
          document.getElementById('st-tbtn').textContent = '厩舎へ戻る';
        } else {
          hud.classList.remove('show');
        }
      }
      rt.renderTelemetry = renderTelemetry;

      function renderSheet() {
        var sheet = document.getElementById('st-sheet');
        var titleEl = document.getElementById('st-stitle');
        var extraEl = document.getElementById('st-sextra');
        var bodyEl = document.getElementById('st-sbody');
        if (!ui.activeTab) { sheet.classList.remove('open'); return; }
        sheet.classList.add('open');
        extraEl.innerHTML = '';

        var h = curHorse(), html = '';
        if (ui.activeTab === 'train') {
          titleEl.textContent = '調教';
          var curM = getMenu(ui.selectedMenu), curI = getIntensity(ui.selectedIntensity);
          html += '<p class="st-lbl">コース選択（標準: 芝追い）</p><div class="st-prow">';
          for (var i = 0; i < TRAIN_MENUS.length; i++) {
            var m = TRAIN_MENUS[i], locked = m.needTwo && !stState.unlockedSecond;
            html += '<button type="button" class="st-pill ' + (ui.selectedMenu === m.id ? 'active' : '') + (locked ? ' disabled' : '') + '" data-action="select-menu" data-id="' + m.id + '">' + m.name + (locked ? ' (2頭)' : '') + '</button>';
          }
          html += '</div><p class="st-lbl">強度</p><div class="st-seg">';
          for (var j = 0; j < INTENSITIES.length; j++) {
            var it = INTENSITIES[j];
            html += '<button type="button" class="st-sbtn ' + (ui.selectedIntensity === it.id ? 'active' : '') + '" data-action="select-intensity" data-id="' + it.id + '">' + it.label + '</button>';
          }
          html += '</div><div class="st-drow">' +
            '<span class="st-dchip pos">' + curM.statLabel + ' +' + Math.round(3.5 * curI.mult) + '</span>' +
            '<span class="st-dchip pos">仕上がり +' + Math.round(curM.ready * curI.mult) + '</span>' +
            '<span class="st-dchip warn">疲労 +' + Math.round(curM.fat * curI.mult) + '</span>' +
            '<span class="st-dchip warn">ストレス +' + Math.round(curM.str * curI.mult) + '</span></div>' +
            '<button type="button" class="st-pbtn" data-action="run-train" ' + (meta.ap <= 0 ? 'disabled' : '') + '>' + (meta.ap > 0 ? '調教を開始（AP -1）' : '今週の行動完了') + '</button>';
        } else if (ui.activeTab === 'care') {
          titleEl.textContent = 'ケア';
          if (stState.companion !== 'none') {
            extraEl.innerHTML =
              '<button type="button" class="st-pill ' + (ui.careView === 'full' ? 'active' : '') + '" data-action="care-view" data-id="full">全体</button>' +
              '<button type="button" class="st-pill ' + (ui.careView === 'mascot' ? 'active' : '') + '" data-action="care-view" data-id="mascot">マスコット</button>';
          }
          html += '<div class="st-g2">' +
            '<button type="button" class="st-cbtn" data-action="do-care" data-id="brush"><span class="st-ct">ブラッシング</span><span class="st-cs">ストレス軽減・毛艶UP・性格観察</span></button>' +
            '<button type="button" class="st-cbtn" data-action="do-care" data-id="treat"><span class="st-ct">おやつ</span><span class="st-cs">調子回復・なつきUP・性格観察</span></button>' +
            '<button type="button" class="st-cbtn" data-action="do-care" data-id="walk"><span class="st-ct">引き運動</span><span class="st-cs">疲労と緊張を緩和</span></button>' +
            '<button type="button" class="st-cbtn" data-action="do-care" data-id="pasture"><span class="st-ct">短期放牧</span><span class="st-cs">疲労・ストレス大幅回復</span></button></div>';
          html += '<p class="st-lbl">帯同マスコット</p><div class="st-prow">' +
            '<button type="button" class="st-pill ' + (stState.companion === 'none' ? 'active' : '') + '" data-action="set-companion" data-id="none">なし</button>' +
            '<button type="button" class="st-pill ' + (stState.companion === 'dog' ? 'active' : '') + '" data-action="set-companion" data-id="dog">コロン (牧場犬)</button>' +
            '<button type="button" class="st-pill ' + (stState.companion === 'cat' ? 'active' : '') + '" data-action="set-companion" data-id="cat">クロ (黒猫)</button></div>';
        } else if (ui.activeTab === 'trainer') {
          titleEl.textContent = '調教師・目標レース';
          html += '<div class="st-adv">' + getAdvice(h, curTrainer()) + '</div>' +
            '<p class="st-lbl">目標レース方針</p><div class="st-prow">' +
            '<button type="button" class="st-pill ' + (h.raceMode === 'auto' ? 'active' : '') + '" data-action="race-mode" data-id="auto">おまかせ選定</button>' +
            '<button type="button" class="st-pill ' + (h.raceMode === 'manual' ? 'active' : '') + '" data-action="race-mode" data-id="manual">オーナー指示</button></div>';
          if (h.raceMode === 'manual') {
            html += '<div class="st-prow">';
            for (var r = 0; r < RACES.length; r++) {
              html += '<button type="button" class="st-pill ' + (h.targetRaceId === RACES[r].id ? 'active' : '') + '" data-action="set-race" data-id="' + RACES[r].id + '">' + RACES[r].name + '</button>';
            }
            html += '</div>';
          }
          html += '<p class="st-lbl">契約調教師（タイプ別10名）</p>';
          for (var t = 0; t < TRAINERS.length; t++) {
            var tr = TRAINERS[t], cp = getCompat(h, tr), isCur = tr.id === stState.trainerId;
            html += '<div class="st-trow ' + (isCur ? 'active' : '') + '">' +
              '<div><div class="st-ct">' + tr.name + '<span class="st-comp">' + cp.label + '</span></div>' +
              '<div class="st-cs">' + tr.spec + (tr.fee > 0 && !isCur ? ' · 契約 ' + tr.fee + '万' : '') + '</div></div>' +
              '<button type="button" class="st-pill ' + (isCur ? 'active' : '') + '" data-action="hire-trainer" data-id="' + tr.id + '">' + (isCur ? '契約中' : '依頼') + '</button></div>';
          }
        } else if (ui.activeTab === 'tack') {
          titleEl.textContent = '馬具';
          extraEl.innerHTML =
            '<button type="button" class="st-pill ' + (ui.tackView === 'full' ? 'active' : '') + '" data-action="tack-view" data-id="full">全体</button>' +
            '<button type="button" class="st-pill ' + (ui.tackView === 'head' ? 'active' : '') + '" data-action="tack-view" data-id="head">頭部</button>' +
            '<button type="button" class="st-pill ' + (ui.tackView === 'legs' ? 'active' : '') + '" data-action="tack-view" data-id="legs">脚元</button>';
          html += '<p class="st-lbl">メンコ</p><div class="st-prow">';
          for (var mc = 0; mc < Coats.MENKO_PRESETS.length; mc++) {
            var mItem = Coats.MENKO_PRESETS[mc];
            html += '<button type="button" class="st-pill ' + (h.tack.menko === mItem.id ? 'active' : '') + '" data-action="set-menko" data-id="' + mItem.id + '">' +
              (mItem.css ? '<span class="st-sw" style="background:' + mItem.css + '"></span>' : '') + mItem.label + '</button>';
          }
          html += '</div><div class="st-g2">' +
            '<button type="button" class="st-cbtn ' + (h.tack.blinker ? 'active' : '') + '" data-action="toggle-tack" data-id="blinker"><span class="st-ct">ブリンカー</span><span class="st-cs">前方集中・勝負根性</span></button>' +
            '<button type="button" class="st-cbtn ' + (h.tack.shadowRoll ? 'active' : '') + '" data-action="toggle-tack" data-id="shadowRoll"><span class="st-ct">シャドーロール</span><span class="st-cs">視界安定・ストライド</span></button>' +
            '<button type="button" class="st-cbtn ' + (h.tack.bandages ? 'active' : '') + '" data-action="toggle-tack" data-id="bandages"><span class="st-ct">バンテージ</span><span class="st-cs">脚元保護・疲労軽減</span></button></div>';
        }
        bodyEl.innerHTML = html;
      }

      function renderRaceModal() {
        var modal = document.getElementById('st-rmodal');
        var card = document.getElementById('st-rcard');
        var rm = ui.raceModal;
        modal.classList.toggle('open', rm.open);
        if (!rm.open) return;

        var h = curHorse(), race = getRace(h.targetRaceId);
        var has3DRace = !!ctx.kernel.plugins.race;

        if (rm.stage === 'strategy') {
          var strats = ['逃げ', '先行', '差し', '追込'], pills = '';
          for (var i = 0; i < strats.length; i++) {
            pills += '<button type="button" class="st-pill ' + (rm.strategy === strats[i] ? 'active' : '') + '" data-action="set-strategy" data-id="' + strats[i] + '">' + strats[i] + '</button>';
          }
          card.innerHTML =
            '<div class="st-rtitle">' + race.name + ' (' + race.dist + ')</div>' +
            '<div class="st-rsub">' + h.name + ' の作戦を選んで出走します</div>' +
            '<div class="st-prow">' + pills + '</div>' +
            (has3DRace
              ? '<button type="button" class="st-pbtn" data-action="start-3d-race">🏇 3D競馬場へ本戦出走</button><button type="button" class="st-secbtn" data-action="start-digest-race">ダイジェストで結果を見る</button>'
              : '<button type="button" class="st-pbtn" data-action="start-digest-race">ゲートイン・出走</button>') +
            '<button type="button" class="st-secbtn" data-action="close-race">キャンセル</button>';
        } else if (rm.stage === 'running') {
          card.innerHTML =
            '<div class="st-rtitle">' + race.name + ' 実況</div>' +
            '<div class="st-rsub">' + h.name + ' · 作戦: ' + rm.strategy + '</div>' +
            '<div class="st-ticker">' + rm.ticker + '</div>';
        } else {
          card.innerHTML =
            '<div class="st-rtitle">' + race.name + ' 結果</div>' +
            '<div class="st-ticker">' + rm.resultText + '</div>' +
            '<button type="button" class="st-pbtn" data-action="close-race">厩舎へ戻る</button>';
        }
      }

      // 5. 調教完了＆ダイジェストレース
      function finishTrainingEffects() {
        var h = curHorse(), tr = curTrainer(), cp = getCompat(h, tr);
        var menu = getMenu(ui.trainSeq.menuId), inten = getIntensity(ui.trainSeq.intensityId);

        meta.ap = Math.max(0, meta.ap - 1);
        var gain = Math.round(3.5 * inten.mult * tr.growth * cp.mult);
        var capMain = (h.stats_cap && h.stats_cap[menu.stat]) || 99;
        h.stats[menu.stat] = clamp(h.stats[menu.stat] + gain, 1, capMain);
        if (menu.subStat && h.stats[menu.subStat] !== undefined) {
          var capSub = (h.stats_cap && h.stats_cap[menu.subStat]) || 99;
          h.stats[menu.subStat] = clamp(h.stats[menu.subStat] + Math.max(1, Math.round(gain * 0.4)), 1, capSub);
        }
        h.readiness = clamp(h.readiness + menu.ready * inten.mult * tr.growth * cp.mult, 0, 100);
        h.fatigue = clamp(h.fatigue + menu.fat * inten.mult * (h.tack.bandages ? 0.82 : 1.0), 0, 100);
        h.stress = clamp(h.stress + menu.str * inten.mult * tr.stressMod * cp.stress, 0, 100);
        h.muscleLevel = clamp(0.42 + (h.stats.power - 60) * 0.012, 0.25, 0.95);
        h.foreMuscle = Number(clamp(0.92 + (h.stats.speed - 65) * 0.009, 0.85, 1.35).toFixed(2));
        h.hindMuscle = Number(clamp(0.92 + (h.stats.power - 65) * 0.010, 0.85, 1.38).toFixed(2));
        h.gloss = clamp(h.gloss + 0.05, 0, 1);

        var clue = discoverPersonalityClue(h);
        ctx.store.save();

        ui.trainSeq.mode = 'postStep';
        ui.trainSeq.phase = 'TURF · STEP';
        ui.trainSeq.lastSummary = menu.statLabel + ' +' + gain + ' / 仕上 +' + Math.round(menu.ready * inten.mult);
        camState.userDragging = false;
        syncHorseVisuals(mainRig, h);
        syncEnvironment();
        updateCameraTargets();
        renderTopHUD();
        renderTelemetry();
        ctx.toast(clue ? (menu.name + '完了 · ' + clue) : (menu.name + '完了 · ' + ui.trainSeq.lastSummary));
        ctx.bus.emit('training:complete', { horse: h, menu: menu });
      }
      rt.finishTrainingEffects = finishTrainingEffects;

      function runRaceDigest() {
        var h = curHorse(), race = getRace(h.targetRaceId), rm = ui.raceModal;
        rm.stage = 'running';
        rm.ticker = '各馬一斉にゲートを出ました。' + h.name + ' は ' + rm.strategy + ' の位置取りでリズムよく追走。';
        renderRaceModal();

        var t1 = setTimeout(function () {
          if (!rt) return;
          rm.ticker = '第4コーナーをカーブして最後の直線へ。' + h.name + ' が力強いフットワークで伸びてくる。';
          renderRaceModal();
        }, 900);

        var t2 = setTimeout(function () {
          if (!rt) return;
          var score = (h.stats.speed + h.stats.stamina + h.stats.power + h.stats.guts) * 0.25 +
            h.readiness * 0.22 - h.fatigue * 0.18 + (Math.random() * 14 - 5);
          var rank = score >= race.diff + 6 ? 1 : (score >= race.diff ? 2 : (score >= race.diff - 6 ? 3 : 5));
          var prize = rank === 1 ? race.prize : (rank === 2 ? Math.round(race.prize * 0.4) : (rank === 3 ? Math.round(race.prize * 0.2) : 0));
          meta.funds += prize;
          if (rank <= 3) h.record[rank - 1]++; else h.record[3]++;
          h.fatigue = clamp(h.fatigue + 28, 0, 100);
          h.stress = clamp(h.stress + 16, 0, 100);
          h.readiness = Math.max(30, h.readiness - 18);

          var nextIdx = (RACES.indexOf(race) + 1) % RACES.length;
          h.targetRaceId = RACES[nextIdx].id;
          h.weeksLeft = 4;
          meta.week++;
          meta.ap = 2;
          ctx.store.save();

          rm.stage = 'result';
          rm.resultText = h.name + ' は ' + rank + '着 でゴール。' + (prize > 0 ? '賞金 ' + prize + '万 を獲得しました。' : '');
          renderTopHUD();
          renderRaceModal();
        }, 1850);
        ctx.registerCleanup(function () { clearTimeout(t1); clearTimeout(t2); });
      }

      // 6. オービット操作＆イベント委譲
      var isDragging = false, lastPX = 0, lastPY = 0, pinchDist = 0;
      ctx.onDOM(ctx.canvas, 'pointerdown', function (e) { isDragging = true; camState.userDragging = true; lastPX = e.clientX; lastPY = e.clientY; });
      ctx.onDOM(window, 'pointermove', function (e) {
        if (!isDragging) return;
        camState.targetYaw -= (e.clientX - lastPX) * 0.008;
        camState.targetPitch = clamp(camState.targetPitch + (e.clientY - lastPY) * 0.005, 0.05, 0.92);
        lastPX = e.clientX; lastPY = e.clientY;
      });
      ctx.onDOM(window, 'pointerup', function () { isDragging = false; });
      ctx.onDOM(ctx.canvas, 'wheel', function (e) { camState.targetDist = clamp(camState.targetDist + e.deltaY * 0.004, 1.4, 9.5); }, { passive: true });
      ctx.onDOM(ctx.canvas, 'touchstart', function (e) {
        if (e.touches.length === 2) { isDragging = false; pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
      }, { passive: true });
      ctx.onDOM(ctx.canvas, 'touchmove', function (e) {
        if (e.touches.length === 2) {
          var nd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          camState.targetDist = clamp(camState.targetDist - (nd - pinchDist) * 0.015, 1.4, 9.5);
          pinchDist = nd;
        }
      }, { passive: true });

      function handleClick(e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action'), id = btn.getAttribute('data-id');
        var h = curHorse();
        if (ctx.audio.unlock) ctx.audio.unlock();

        if (action === 'toggle-status') { ctx.audio.playClick(); ui.statusOpen = !ui.statusOpen; renderTopHUD(); return; }
        if (action === 'slot-action') {
          ctx.audio.playClick();
          if (!stState.unlockedSecond) {
            if (meta.funds < 500) { ctx.toast('資金が不足しています（500万必要）'); return; }
            meta.funds -= 500; stState.unlockedSecond = true; stState.activeSlot = 1;
            ctx.toast('2頭目 ' + curHorse().name + ' が入厩しました');
          } else {
            stState.activeSlot = stState.activeSlot === 0 ? 1 : 0;
          }
          ctx.store.save();
          syncHorseVisuals(mainRig, curHorse()); syncEnvironment(); renderTopHUD(); renderSheet();
          return;
        }
        if (action === 'toggle-sound') {
          var on = ctx.audio.toggle ? ctx.audio.toggle() : false;
          if (on && ctx.audio.playChime) ctx.audio.playChime();
          renderTopHUD();
          return;
        }
        if (action === 'toggle-showcase') {
          ctx.audio.playClick();
          ui.showcase = !ui.showcase;
          document.getElementById('st-root').classList.toggle('showcase', ui.showcase);
          btn.classList.toggle('active', ui.showcase);
          ctx.kernel.setGlobalNavVisible(!ui.showcase);
          return;
        }
        if (action === 'next-week') {
          ctx.audio.playClick();
          if (h.weeksLeft <= 0) {
            ui.raceModal.open = true; ui.raceModal.stage = 'strategy'; renderRaceModal(); return;
          }
          meta.week++; meta.ap = 2;
          for (var hi = 0; hi < stState.horses.length; hi++) {
            if (hi === 1 && !stState.unlockedSecond) continue;
            var hr = stState.horses[hi];
            hr.weeksLeft = Math.max(0, hr.weeksLeft - 1);
            hr.fatigue = clamp(hr.fatigue - 8, 0, 100);
            hr.stress = clamp(hr.stress - (stState.companion !== 'none' ? 10 : 6), 0, 100);
          }
          ctx.store.save();
          ui.activeTab = null; exitTrainingToStudio(); renderTopHUD(); renderSheet();
          ctx.toast('W' + meta.week + ' へ進みました');
          return;
        }
        if (action === 'open-tab') {
          ctx.audio.playClick(); ui.statusOpen = false;
          if (id !== 'train' && ui.trainSeq.mode !== 'studio') exitTrainingToStudio();
          if (ui.activeTab === id) { ui.activeTab = null; }
          else {
            ui.activeTab = id;
            if (id === 'train') {
              ui.trainSeq.mode = 'preview'; ui.trainSeq.phase = 'STEP';
              ui.trainSeq.menuId = ui.selectedMenu; ui.trainSeq.intensityId = ui.selectedIntensity;
            }
          }
          camState.userDragging = false; syncEnvironment(); updateCameraTargets(); renderTopHUD(); renderSheet(); renderTelemetry();
          return;
        }
        if (action === 'close-sheet') { ctx.audio.playClick(); ui.activeTab = null; camState.userDragging = false; updateCameraTargets(); renderTopHUD(); renderSheet(); return; }
        if (action === 'select-menu') { ctx.audio.playClick(); ui.selectedMenu = id; ui.trainSeq.menuId = id; ui.trainSeq.mode = 'preview'; ui.trainSeq.phase = 'STEP'; syncEnvironment(); renderSheet(); return; }
        if (action === 'select-intensity') { ctx.audio.playClick(); ui.selectedIntensity = id; ui.trainSeq.intensityId = id; renderSheet(); return; }
        if (action === 'run-train') {
          if (meta.ap <= 0) return;
          ctx.audio.playClick(); ui.activeTab = null;
          ui.trainSeq.mode = 'running'; ui.trainSeq.phase = 'STEP'; ui.trainSeq.t = 0;
          ui.trainSeq.menuId = ui.selectedMenu; ui.trainSeq.intensityId = ui.selectedIntensity;
          camState.userDragging = false; syncEnvironment(); updateCameraTargets(); renderSheet(); renderTelemetry();
          return;
        }
        if (action === 'tele-action') {
          ctx.audio.playClick();
          if (ui.trainSeq.mode === 'running') finishTrainingEffects();
          else if (ui.trainSeq.mode === 'postStep') exitTrainingToStudio();
          return;
        }
        if (action === 'do-care') {
          if (ctx.audio.playChime) ctx.audio.playChime();
          ui.careAnimTimer = 1.6; ui.mascotHappyTimer = 2.2;
          var msg = '';
          if (id === 'brush') { h.stress = clamp(h.stress - 14, 0, 100); h.gloss = clamp(h.gloss + 0.14, 0, 1); h.bond = clamp(h.bond + 4, 0, 100); msg = 'ブラッシングで毛艶が上がりました'; }
          else if (id === 'treat') { h.condition = clamp(h.condition + 8, 0, 100); h.stress = clamp(h.stress - 10, 0, 100); h.bond = clamp(h.bond + 6, 0, 100); msg = '大好物のおやつで機嫌が良くなりました'; }
          else if (id === 'walk') { h.fatigue = clamp(h.fatigue - 18, 0, 100); msg = '引き運動で疲労が和らぎました'; }
          else if (id === 'pasture') { h.fatigue = clamp(h.fatigue - 35, 0, 100); h.stress = clamp(h.stress - 35, 0, 100); msg = '短期放牧で心身がリフレッシュしました'; }
          var clue = discoverPersonalityClue(h);
          ctx.store.save();
          syncHorseVisuals(mainRig, h); renderTopHUD();
          ctx.toast(clue ? (msg + ' · ' + clue) : msg);
          return;
        }
        if (action === 'set-companion') {
          ctx.audio.playClick(); stState.companion = id;
          if (id === 'none') ui.careView = 'full'; else ui.mascotHappyTimer = 2.2;
          ctx.store.save(); camState.userDragging = false; syncEnvironment(); updateCameraTargets(); renderSheet();
          return;
        }
        if (action === 'care-view') { ctx.audio.playClick(); ui.careView = id; camState.userDragging = false; updateCameraTargets(); renderSheet(); return; }
        if (action === 'race-mode') { ctx.audio.playClick(); h.raceMode = id; ctx.store.save(); renderSheet(); return; }
        if (action === 'set-race') { ctx.audio.playClick(); h.targetRaceId = id; ctx.store.save(); renderTopHUD(); renderSheet(); return; }
        if (action === 'hire-trainer') {
          var trObj = null;
          for (var ti = 0; ti < TRAINERS.length; ti++) if (TRAINERS[ti].id === id) trObj = TRAINERS[ti];
          if (!trObj || trObj.id === stState.trainerId) return;
          if (meta.funds < trObj.fee) { ctx.toast('契約資金が不足しています'); return; }
          meta.funds -= trObj.fee; stState.trainerId = trObj.id; ctx.store.save();
          if (ctx.audio.playChime) ctx.audio.playChime();
          ctx.toast(trObj.name + ' 調教師と契約しました');
          renderTopHUD(); renderSheet();
          return;
        }
        if (action === 'tack-view') { ctx.audio.playClick(); ui.tackView = id; camState.userDragging = false; updateCameraTargets(); renderSheet(); return; }
        if (action === 'set-menko') { ctx.audio.playClick(); h.tack.menko = id; ctx.store.save(); syncHorseVisuals(mainRig, h); renderSheet(); return; }
        if (action === 'toggle-tack') { ctx.audio.playClick(); h.tack[id] = !h.tack[id]; ctx.store.save(); syncHorseVisuals(mainRig, h); renderSheet(); return; }
        if (action === 'set-strategy') { ctx.audio.playClick(); ui.raceModal.strategy = id; renderRaceModal(); return; }
        if (action === 'start-3d-race') {
          ctx.audio.playClick();
          var targetRace = getRace(h.targetRaceId);
          ctx.store.state.pendingRace = { horseId: h.id, slot: stState.activeSlot, race: targetRace, strategy: ui.raceModal.strategy };
          ctx.store.save();
          ui.raceModal.open = false;
          ctx.switchTo('race', { official: true, race: targetRace, strategy: ui.raceModal.strategy });
          return;
        }
        if (action === 'start-digest-race') { ctx.audio.playClick(); runRaceDigest(); return; }
        if (action === 'close-race') { ctx.audio.playClick(); ui.raceModal.open = false; renderRaceModal(); }
      }

      ctx.onDOM(ctx.hudRoot, 'click', handleClick);
      ctx.onDOM(ctx.modalRoot, 'click', handleClick);

      ui.showcase = false;
      ui.trainSeq.mode = 'studio';
      syncHorseVisuals(mainRig, curHorse());
      syncEnvironment();
      updateCameraTargets();
      renderTopHUD();
      renderTelemetry();
    },

    update: function (dt, simTime, ctx) {
      if (!rt) return;
      if (ctx.audio.tick) ctx.audio.tick(dt);
      if (ui.careAnimTimer > 0) ui.careAnimTimer = Math.max(0, ui.careAnimTimer - dt);
      if (ui.mascotHappyTimer > 0) ui.mascotHappyTimer = Math.max(0, ui.mascotHappyTimer - dt);

      var seq = ui.trainSeq;
      var scrollSpeed = 0;

      if (seq.mode === 'running') {
        seq.t += dt;
        if (seq.t < 1.5) seq.phase = 'STEP';
        else if (seq.t < 3.8) seq.phase = 'CANTER';
        else if (seq.t < 8.8) seq.phase = 'FULL DRIVE';
        else if (seq.t < 11.2) {
          if (seq.phase !== 'COOLDOWN') { seq.phase = 'COOLDOWN'; rt.syncEnvironment(); }
        } else {
          rt.finishTrainingEffects();
        }
        rt.renderTelemetry();

        if (!rt.camState.userDragging) {
          if (seq.t < 1.5) { rt.camState.targetYaw = 0.78; rt.camState.targetPitch = 0.18; }
          else if (seq.t < 3.8) { rt.camState.targetYaw = 1.15; rt.camState.targetPitch = 0.15; }
          else if (seq.t < 8.8) {
            var dp = (seq.t - 3.8) / 5.0;
            rt.camState.targetYaw = lerp(0.82, 2.22, dp);
            rt.camState.targetPitch = lerp(0.11, 0.19, dp);
          } else { rt.camState.targetYaw = 1.02; rt.camState.targetPitch = 0.18; }
        }
      }

      var activeSurface = rt.getActiveSurface();
      var isPool = (seq.mode !== 'studio' && activeSurface === 'pool');

      if (seq.mode === 'preview' || seq.mode === 'postStep') scrollSpeed = 1.8;
      else if (seq.mode === 'running') {
        scrollSpeed = seq.phase === 'FULL DRIVE' ? 15.2 : (seq.phase === 'CANTER' ? 8.5 : (seq.phase === 'COOLDOWN' ? 4.4 : 2.2));
      }

      if (rt.trackGroup.visible && scrollSpeed > 0) {
        for (var rp = 0; rp < rt.railPosts.length; rp++) {
          rt.railPosts[rp].position.z -= scrollSpeed * dt;
          if (rt.railPosts[rp].position.z < -32) rt.railPosts[rp].position.z += 64;
        }
        for (var fp = 0; fp < rt.furlongPoles.length; fp++) {
          rt.furlongPoles[fp].position.z -= scrollSpeed * dt;
          if (rt.furlongPoles[fp].position.z < -32) rt.furlongPoles[fp].position.z += 70;
        }
        if (activeSurface === 'turf') rt.turfTex.offset.y = (rt.turfTex.offset.y + scrollSpeed * dt * 0.14) % 1;
        if (scrollSpeed > 3.5 && Math.random() < dt * 26) {
          for (var sp = 0; sp < rt.partVel.length; sp++) {
            if (rt.partVel[sp].life <= 0) {
              rt.partPos[sp * 3] = (Math.random() - 0.5) * 0.6;
              rt.partPos[sp * 3 + 1] = activeSurface === 'pool' ? 0.88 : 0.08;
              rt.partPos[sp * 3 + 2] = -0.6 - Math.random() * 0.4;
              rt.partVel[sp] = { x: (Math.random() - 0.5) * 0.9, y: 0.8 + Math.random() * 1.2, z: -scrollSpeed * 0.45, life: 0.55 + Math.random() * 0.35 };
              break;
            }
          }
        }
        if (isPool) {
          for (var ri = 0; ri < rt.ripples.length; ri++) {
            rt.ripples[ri].phase = (rt.ripples[ri].phase + dt * 0.55) % 1;
            var sc = 0.6 + rt.ripples[ri].phase * 2.2;
            rt.ripples[ri].mesh.scale.set(sc, sc, 1);
            rt.ripples[ri].mesh.material.opacity = (1 - rt.ripples[ri].phase) * 0.35;
          }
        }
        var beatRate = seq.phase === 'FULL DRIVE' ? 7.4 : (seq.phase === 'CANTER' ? 4.8 : 2.6);
        seq.strideAcc += dt * beatRate;
        if (seq.strideAcc >= 1) {
          seq.strideAcc -= 1;
          if (ctx.audio.playHoof) ctx.audio.playHoof(activeSurface, seq.phase === 'FULL DRIVE' ? 1.2 : 0.72);
        }
      }

      if (rt.particlesGroup.visible) {
        for (var pi = 0; pi < rt.partVel.length; pi++) {
          var pv = rt.partVel[pi];
          if (pv.life > 0) {
            pv.life -= dt; pv.y -= 4.2 * dt;
            rt.partPos[pi * 3] += pv.x * dt;
            rt.partPos[pi * 3 + 1] += pv.y * dt;
            rt.partPos[pi * 3 + 2] += pv.z * dt;
            if (pv.life <= 0) rt.partPos[pi * 3 + 1] = -10;
          }
        }
        rt.partGeo.attributes.position.needsUpdate = true;
      }

      function alignRein(mesh, fromObj, toObj) {
        fromObj.getWorldPosition(rt.tmpHand);
        toObj.getWorldPosition(rt.tmpBit);
        rt.tmpDir.subVectors(rt.tmpBit, rt.tmpHand);
        var d = rt.tmpDir.length();
        if (d < 0.001) return;
        rt.tmpMid.addVectors(rt.tmpHand, rt.tmpBit).multiplyScalar(0.5);
        mesh.position.copy(rt.tmpMid);
        mesh.scale.set(1, d, 1);
        mesh.quaternion.setFromUnitVectors(rt.upVec, rt.tmpDir.normalize());
      }

      function animateRig(rig, jk, mode, phase, t, pool, postStep) {
        var legs = rig.legs;
        if (mode === 'studio') {
          var nod = ui.careAnimTimer > 0 ? Math.sin(t * 7.5) * 0.08 : 0;
          rig.body.position.y = Math.sin(t * 1.8) * 0.012;
          rig.body.rotation.x = 0;
          rig.lowerNeck.rotation.x = 0.44 + Math.sin(t * 1.4) * 0.03 + nod;
          rig.upperNeck.rotation.x = 0.08 + nod * 0.4;
          rig.head.rotation.x = 0.24 + Math.sin(t * 1.1) * 0.04;
          rig.ears[0].rotation.x = Math.sin(t * 2.2) * 0.10;
          rig.ears[1].rotation.x = Math.cos(t * 2.5) * 0.10;
          rig.tail1.rotation.set(0.18, 0, Math.sin(t * 1.6) * 0.08);
          rig.tail2.rotation.set(0.15, 0, Math.sin(t * 1.6 - 0.5) * 0.10);
          var ks0 = ['FL', 'FR', 'HL', 'HR'];
          for (var i0 = 0; i0 < 4; i0++) {
            legs[ks0[i0]].hip.rotation.x = 0; legs[ks0[i0]].knee.rotation.x = 0; legs[ks0[i0]].fetlock.rotation.x = 0;
          }
          return;
        }
        if (pool) {
          var sp = t * 5.4;
          rig.body.position.y = -0.28 + Math.sin(t * 2.6) * 0.04;
          rig.body.rotation.x = -0.06;
          rig.lowerNeck.rotation.x = 0.20; rig.upperNeck.rotation.x = 0.04; rig.head.rotation.x = 0.34;
          legs.FL.hip.rotation.x = Math.sin(sp) * 0.55; legs.FR.hip.rotation.x = Math.sin(sp + Math.PI) * 0.55;
          legs.HL.hip.rotation.x = Math.sin(sp + Math.PI) * 0.50; legs.HR.hip.rotation.x = Math.sin(sp) * 0.50;
          return;
        }

        var freq = 4.8, amp = 0.36, bounce = 0.055, neckBase = 0.50, earPin = 0, torsoLean = 0.24, seatY = 1.66;
        if (phase === 'STEP' || phase === 'TURF · STEP') { freq = 4.8; amp = 0.34; bounce = 0.052; neckBase = 0.48; torsoLean = postStep ? 0.14 : 0.28; seatY = 1.66; }
        else if (phase === 'CANTER') { freq = 7.6; amp = 0.58; bounce = 0.092; neckBase = 0.72; torsoLean = 0.68; seatY = 1.70; }
        else if (phase === 'FULL DRIVE') { freq = 11.4; amp = 0.78; bounce = 0.13; neckBase = 0.96; earPin = -0.35; torsoLean = 1.12; seatY = 1.74; }
        else if (phase === 'COOLDOWN') { freq = 5.8; amp = 0.42; bounce = 0.058; neckBase = 0.60; torsoLean = 0.28; seatY = 1.67; }

        var cyc = t * freq;
        rig.body.position.y = Math.abs(Math.sin(cyc)) * bounce;
        rig.body.rotation.x = Math.cos(cyc) * (bounce * 0.65);
        rig.lowerNeck.rotation.x = neckBase + Math.sin(cyc) * 0.11;
        rig.upperNeck.rotation.x = 0.08 + Math.sin(cyc - 0.7) * 0.08;
        rig.head.rotation.x = 0.52 - (rig.lowerNeck.rotation.x + rig.upperNeck.rotation.x) + 0.32;
        rig.ears[0].rotation.x = earPin; rig.ears[1].rotation.x = earPin;
        rig.tail1.rotation.set(0.45 + amp * 0.45, 0, Math.sin(cyc * 0.5) * 0.12);
        rig.tail2.rotation.set(0.24, 0, Math.sin(cyc * 0.5 - 0.6) * 0.16);

        var offsets = (phase === 'FULL DRIVE') ? { FL: 0.0, FR: 0.48, HL: 2.62, HR: 3.16 } : { FL: 0.0, FR: 3.14, HL: 3.14, HR: 0.0 };
        var keys = ['FL', 'FR', 'HL', 'HR'];
        for (var k = 0; k < 4; k++) {
          var key = keys[k], leg = legs[key], p = cyc + offsets[key], isH = (key[0] === 'H');
          leg.hip.rotation.x = Math.sin(p) * amp;
          var bend = Math.max(0, -Math.cos(p));
          leg.knee.rotation.x = isH ? -bend * 0.65 : bend * 0.88;
          leg.fetlock.rotation.x = isH ? bend * 0.30 : -bend * 0.22;
        }

        jk.root.position.y = seatY - Math.abs(Math.sin(cyc)) * (bounce * 0.45);
        jk.torso.rotation.x = torsoLean;
        jk.head.rotation.x = -torsoLean * 0.74;

        var shX, elX;
        if (phase === 'FULL DRIVE') { var pump = Math.sin(cyc); shX = -torsoLean + 0.18 - pump * 0.28; elX = -1.65 + pump * 0.38; }
        else if (phase === 'CANTER') { var abs = Math.sin(cyc) * 0.10; shX = -torsoLean + 0.22 - abs; elX = -1.58 + abs * 1.2; }
        else { var gv = Math.sin(cyc) * 0.06; shX = -torsoLean + 0.14 - gv; elX = -1.62 + gv; }

        jk.armL.shoulder.rotation.set(shX, 0, -0.08);
        jk.armL.elbow.rotation.set(elX, 0, 0);
        if ((postStep || phase === 'COOLDOWN') && Math.sin(t * 1.1) > 0.45) {
          jk.armR.shoulder.rotation.set(shX - 0.18, 0, 0.14);
          jk.armR.elbow.rotation.set(elX + 0.22 + Math.sin(t * 10.0) * 0.14, 0, 0);
        } else {
          jk.armR.shoulder.rotation.set(shX, 0, 0.08);
          jk.armR.elbow.rotation.set(elX, 0, 0);
        }

        if (jk.reinL.visible) {
          rig.root.updateMatrixWorld(true);
          alignRein(jk.reinL, jk.armL.hand, rig.bitAnchorL);
          alignRein(jk.reinR, jk.armR.hand, rig.bitAnchorR);
        }
      }

      animateRig(rt.mainRig, rt.mainJockey, seq.mode, seq.phase, simTime, isPool, seq.mode === 'postStep');
      if (rt.partnerRig.root.visible) {
        animateRig(rt.partnerRig, rt.partnerJockey, seq.mode, seq.phase, simTime + 0.35, false, false);
      }

      // マスコットアニメ
      if (rt.mascotGroup.visible && rt.dogMascot.root.visible) {
        var happy = ui.mascotHappyTimer > 0;
        var ws = happy ? 16.0 : 8.0, wa = happy ? 0.55 : 0.34;
        rt.dogMascot.tail.rotation.z = Math.sin(simTime * ws) * wa;
        rt.dogMascot.tail.rotation.x = Math.cos(simTime * ws) * 0.08;
        rt.dogMascot.body.position.y = happy ? Math.abs(Math.sin(simTime * 9.5)) * 0.055 : Math.sin(simTime * 2.4) * 0.005;
        var tilt = Math.sin(simTime * 0.85) > 0.55 ? 0.18 : 0.0;
        rt.dogMascot.head.rotation.z = lerp(rt.dogMascot.head.rotation.z, tilt, 1 - Math.exp(-4.0 * dt));
        rt.dogMascot.head.rotation.x = happy ? -0.10 : Math.sin(simTime * 1.6) * 0.04;
        var eb = Math.abs(Math.sin(simTime * (happy ? 9.5 : 2.4))) * (happy ? 0.14 : 0.03);
        rt.dogMascot.earL.rotation.z = 0.28 + eb;
        rt.dogMascot.earR.rotation.z = -0.28 - eb;
        rt.dogMascot.tongue.position.y = -0.052 - Math.abs(Math.sin(simTime * (happy ? 12.0 : 4.0))) * 0.006;
      }
      if (rt.mascotGroup.visible && rt.catMascot.root.visible) {
        global.EquineMascots.setCatSittingPose(rt.catMascot, simTime);
      }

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
    global.EquineKernel.registerPlugin(StablePlugin);
  }
})(window);
