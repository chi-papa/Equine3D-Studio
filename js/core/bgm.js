(function (global) {
  'use strict';

  var STORAGE_KEY = 'equine3d_bgm_prefs_v1';
  var BGM_DIR = 'Bgm/';
  var EXT_CANDIDATES = ['.mp3', '.m4a', '.ogg', '.wav'];

  var TRACKS = [
    { id: 'slow_turn_of_the_page',  title: 'Slow Turn of the Page',  sub: '穏やかなページめくり' },
    { id: 'sunday_window',          title: 'Sunday Window',          sub: '日曜の窓辺' },
    { id: 'velvet_horizon',         title: 'Velvet Horizon',         sub: '地平線の疾走' },
    { id: 'ceramic_and_steam',      title: 'Ceramic and Steam',      sub: '静かな厩舎の湯気' },
    { id: 'loft_at_midnight',       title: 'Loft at Midnight',       sub: '真夜中のスタジオ' },
    { id: 'midnight_at_the_harbor', title: 'Midnight at the Harbor', sub: '深夜の港風' },
    { id: 'rain_upon_the_glass',    title: 'Rain Upon the Glass',    sub: 'ガラス越しの雨音' }
  ];

  var SCENE_PLAYLISTS = {
    breeding: ['sunday_window', 'slow_turn_of_the_page'],
    stable:   ['ceramic_and_steam', 'loft_at_midnight', 'midnight_at_the_harbor'],
    paddock:  ['rain_upon_the_glass', 'sunday_window', 'slow_turn_of_the_page'],
    race:     ['velvet_horizon', 'midnight_at_the_harbor']
  };

  function clamp(v, mn, mx) {
    return v < mn ? mn : (v > mx ? mx : v);
  }

  function getTrackById(id) {
    for (var i = 0; i < TRACKS.length; i++) {
      if (TRACKS[i].id === id) return TRACKS[i];
    }
    return TRACKS[0];
  }

  function loadPrefs() {
    var def = { enabled: true, volume: 0.42, mode: 'scene', lastTrackId: 'sunday_window' };
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      var p = JSON.parse(raw);
      return {
        enabled: p.enabled !== undefined ? !!p.enabled : true,
        volume: typeof p.volume === 'number' ? clamp(p.volume, 0, 1) : 0.42,
        mode: (p.mode === 'all' || p.mode === 'shuffle') ? p.mode : 'scene',
        lastTrackId: p.lastTrackId || 'sunday_window'
      };
    } catch (e) {
      return def;
    }
  }

  function savePrefs(prefs) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  // スコープ済みCSS（ダーク／パストラル両テーマへ自動追従）
  function ensureStyles() {
    if (document.getElementById('style-bgm-core')) return;
    var css = [
      '.gnav-bgm-btn{flex:0 0 38px;width:38px;height:38px;border-radius:10px;border:1px solid var(--shell-border);background:transparent;color:var(--shell-sub);font-size:15px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;position:relative;flex-shrink:0;}',
      '.gnav-bgm-btn.playing{background:var(--shell-accent-soft);color:var(--shell-accent);border-color:var(--shell-accent);}',
      '.gnav-bgm-btn.playing::after{content:"";position:absolute;top:5px;right:5px;width:5px;height:5px;border-radius:50%;background:var(--shell-accent);}',
      '#bgm-drawer{position:fixed;right:10px;bottom:calc(var(--nav-height) + env(safe-area-inset-bottom) + 8px);z-index:42;width:min(92vw,300px);max-height:56vh;border-radius:16px;background:var(--shell-panel);border:1px solid var(--shell-border);color:var(--shell-text);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-shadow:0 12px 32px rgba(0,0,0,0.34);display:none;flex-direction:column;overflow:hidden;pointer-events:auto;}',
      '#bgm-drawer.open{display:flex;}',
      'body.hide-global-nav #bgm-drawer{display:none!important;}',
      '.bgm-head{display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-bottom:1px solid var(--shell-border);}',
      '.bgm-title{font-size:11.5px;font-weight:700;letter-spacing:0.06em;color:var(--shell-accent);}',
      '.bgm-close{width:22px;height:22px;border-radius:50%;border:1px solid var(--shell-border);background:transparent;color:var(--shell-sub);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:12px;}',
      '.bgm-ctrl{padding:10px 12px;border-bottom:1px solid var(--shell-border);display:flex;flex-direction:column;gap:8px;}',
      '.bgm-now{display:flex;flex-direction:column;gap:1px;}',
      '.bgm-now-name{font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.bgm-now-sub{font-size:10px;color:var(--shell-sub);}',
      '.bgm-btns{display:flex;align-items:center;gap:6px;}',
      '.bgm-btn{flex:1;height:30px;border-radius:9px;border:1px solid var(--shell-border);background:rgba(128,128,128,0.08);color:var(--shell-text);font-size:11px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;}',
      '.bgm-btn.primary{background:var(--shell-accent-soft);border-color:var(--shell-accent);color:var(--shell-accent);}',
      '.bgm-row{display:flex;align-items:center;gap:8px;font-size:10.5px;color:var(--shell-sub);}',
      '.bgm-vol{flex:1;accent-color:var(--shell-accent);}',
      '.bgm-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;}',
      '.bgm-mbtn{padding:4px 6px;border-radius:8px;border:1px solid var(--shell-border);background:transparent;color:var(--shell-sub);font-size:10px;font-weight:700;cursor:pointer;}',
      '.bgm-mbtn.active{background:var(--shell-accent-soft);border-color:var(--shell-accent);color:var(--shell-accent);}',
      '.bgm-list{padding:6px 8px 8px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;scrollbar-width:thin;}',
      '.bgm-item{width:100%;text-align:left;padding:6px 9px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--shell-text);cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.bgm-item:hover{background:rgba(128,128,128,0.08);}',
      '.bgm-item.active{background:var(--shell-accent-soft);border-color:var(--shell-border);color:var(--shell-accent);}',
      '.bgm-iname{font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.bgm-isub{font-size:9.5px;color:var(--shell-sub);white-space:nowrap;}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'style-bgm-core';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // 2デッキ（A/B）構成で滑らかにクロスフェード再生するBGMエンジン
  var prefs = loadPrefs();
  var decks = [new Audio(), new Audio()];
  decks[0].preload = 'auto';
  decks[1].preload = 'auto';

  var activeDeckIdx = 0;
  var currentTrackId = prefs.lastTrackId || TRACKS[0].id;
  var currentSceneId = 'breeding';
  var isPlaying = false;
  var drawerOpen = false;
  var fadeTimer = null;
  var resolvedExtCache = {};

  function getActiveDeck() { return decks[activeDeckIdx]; }
  function getIdleDeck() { return decks[1 - activeDeckIdx]; }

  function clearFade() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }

  function fadeOutAll(durationMs, onDone) {
    clearFade();
    var steps = Math.max(1, Math.round((durationMs || 450) / 30));
    var startV0 = decks[0].volume, startV1 = decks[1].volume;
    var step = 0;
    fadeTimer = setInterval(function () {
      step++;
      var t = Math.min(1, step / steps);
      decks[0].volume = clamp(startV0 * (1 - t), 0, 1);
      decks[1].volume = clamp(startV1 * (1 - t), 0, 1);
      if (t >= 1) {
        clearFade();
        decks[0].pause();
        decks[1].pause();
        if (onDone) onDone();
      }
    }, 30);
  }

  function crossfadeTo(nextDeckIdx, targetVol, durationMs) {
    clearFade();
    var inDeck = decks[nextDeckIdx];
    var outDeck = decks[1 - nextDeckIdx];
    var outStart = outDeck.paused ? 0 : outDeck.volume;
    var inStart = inDeck.volume;
    var steps = Math.max(1, Math.round((durationMs || 850) / 30));
    var step = 0;
    fadeTimer = setInterval(function () {
      step++;
      var t = Math.min(1, step / steps);
      inDeck.volume = clamp(inStart + (targetVol - inStart) * t, 0, 1);
      if (!outDeck.paused) {
        outDeck.volume = clamp(outStart * (1 - t), 0, 1);
      }
      if (t >= 1) {
        clearFade();
        if (!outDeck.paused) {
          outDeck.pause();
          outDeck.currentTime = 0;
        }
        inDeck.volume = clamp(targetVol, 0, 1);
      }
    }, 30);
  }

  // 拡張子フォールバック付きで指定曲をロード＆再生
  function playTrack(trackId, opts) {
    var o = opts || {};
    var track = getTrackById(trackId);
    currentTrackId = track.id;
    prefs.lastTrackId = track.id;
    savePrefs(prefs);

    var nextIdx = (o.forceSameDeck) ? activeDeckIdx : (1 - activeDeckIdx);
    var deck = decks[nextIdx];
    var extList = resolvedExtCache[track.id] ? [resolvedExtCache[track.id]] : EXT_CANDIDATES.slice();
    var extPos = 0;

    function tryLoad() {
      if (extPos >= extList.length) {
        isPlaying = false;
        syncUI();
        if (global.EquineKernel) {
          global.EquineKernel.toast('BGMが見つかりません: ' + BGM_DIR + track.id + '.mp3');
        }
        return;
      }
      var ext = extList[extPos];
      var url = BGM_DIR + track.id + ext;

      deck.onended = null;
      deck.onerror = function () {
        extPos++;
        tryLoad();
      };
      deck.oncanplay = function () {
        deck.oncanplay = null;
        deck.onerror = null;
        resolvedExtCache[track.id] = ext;
      };
      deck.onended = function () {
        if (decks[activeDeckIdx] === deck && isPlaying) {
          playNext(true);
        }
      };

      deck.src = url;
      deck.currentTime = 0;
      deck.volume = 0;

      var p = deck.play();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          activeDeckIdx = nextIdx;
          isPlaying = true;
          crossfadeTo(activeDeckIdx, prefs.volume, o.fadeMs || 850);
          syncUI();
        }).catch(function () {
          // ブラウザ自動再生制限でブロックされた場合は次のユーザー操作時に再生
          isPlaying = false;
          syncUI();
        });
      } else {
        activeDeckIdx = nextIdx;
        isPlaying = true;
        crossfadeTo(activeDeckIdx, prefs.volume, o.fadeMs || 850);
        syncUI();
      }
    }

    tryLoad();
    syncUI();
  }

  function getActivePlaylist() {
    if (prefs.mode === 'scene' && SCENE_PLAYLISTS[currentSceneId]) {
      return SCENE_PLAYLISTS[currentSceneId];
    }
    return TRACKS.map(function (t) { return t.id; });
  }

  function playNext(autoAdvance) {
    var list = getActivePlaylist();
    if (prefs.mode === 'shuffle') {
      var cand = TRACKS.filter(function (t) { return t.id !== currentTrackId; });
      var pick = cand[Math.floor(Math.random() * cand.length)] || TRACKS[0];
      playTrack(pick.id, { fadeMs: autoAdvance ? 500 : 650 });
      return;
    }
    var idx = list.indexOf(currentTrackId);
    var nextId = list[(idx + 1) % list.length];
    playTrack(nextId, { fadeMs: autoAdvance ? 500 : 650 });
  }

  function playPrev() {
    var list = getActivePlaylist();
    var idx = list.indexOf(currentTrackId);
    var prevId = list[(idx - 1 + list.length) % list.length];
    playTrack(prevId, { fadeMs: 650 });
  }

  function stopBGM(fadeMs) {
    isPlaying = false;
    fadeOutAll(fadeMs !== undefined ? fadeMs : 420);
    syncUI();
  }

  function startOrResume() {
    if (!prefs.enabled) return;
    var deck = getActiveDeck();
    if (deck.src && deck.paused && deck.currentTime > 0 && currentTrackId === prefs.lastTrackId) {
      var p = deck.play();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          isPlaying = true;
          crossfadeTo(activeDeckIdx, prefs.volume, 500);
          syncUI();
        }).catch(function () {
          playTrack(currentTrackId);
        });
      }
      return;
    }
    var list = getActivePlaylist();
    var startId = (prefs.mode === 'scene' && list.indexOf(currentTrackId) === -1) ? list[0] : currentTrackId;
    playTrack(startId);
  }

  function togglePlay() {
    if (isPlaying) {
      prefs.enabled = false;
      savePrefs(prefs);
      stopBGM(350);
    } else {
      prefs.enabled = true;
      savePrefs(prefs);
      if (global.EquineAudio && !global.EquineAudio.enabled) {
        global.EquineAudio.toggle();
      }
      startOrResume();
    }
  }

  function setVolume(vol) {
    prefs.volume = clamp(Number(vol), 0, 1);
    savePrefs(prefs);
    if (isPlaying) {
      clearFade();
      getActiveDeck().volume = prefs.volume;
    }
    syncUI();
  }

  function setMode(mode) {
    prefs.mode = mode;
    savePrefs(prefs);
    if (isPlaying && mode === 'scene') {
      var list = getActivePlaylist();
      if (list.indexOf(currentTrackId) === -1) {
        playTrack(list[0], { fadeMs: 900 });
        return;
      }
    }
    syncUI();
  }

  // ============================================================
  // UIマウント（グローバルナビ右端「♪」ボタン＋ミニプレイヤー）
  // ============================================================
  function ensureNavButton() {
    var nav = document.getElementById('global-nav');
    if (!nav) return;
    var existing = nav.querySelector('.gnav-bgm-btn');
    if (!existing) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gnav-bgm-btn';
      btn.setAttribute('aria-label', 'BGMプレイヤー');
      btn.textContent = '♪';
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        drawerOpen = !drawerOpen;
        syncUI();
      });
      nav.appendChild(btn);
      existing = btn;
    }
    existing.classList.toggle('playing', isPlaying);
  }

  function ensureDrawer() {
    var el = document.getElementById('bgm-drawer');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'bgm-drawer';
    el.innerHTML =
      '<div class="bgm-head">' +
        '<span class="bgm-title">♪ BGM STUDIO</span>' +
        '<button type="button" class="bgm-close" data-bgm="close">×</button>' +
      '</div>' +
      '<div class="bgm-ctrl">' +
        '<div class="bgm-now">' +
          '<span id="bgm-now-name" class="bgm-now-name"></span>' +
          '<span id="bgm-now-sub" class="bgm-now-sub"></span>' +
        '</div>' +
        '<div class="bgm-btns">' +
          '<button type="button" class="bgm-btn" data-bgm="prev">◀ 前</button>' +
          '<button type="button" id="bgm-play-btn" class="bgm-btn primary" data-bgm="toggle">▶ 再生</button>' +
          '<button type="button" class="bgm-btn" data-bgm="next">次 ▶</button>' +
        '</div>' +
        '<div class="bgm-row">' +
          '<span>音量</span>' +
          '<input id="bgm-vol" class="bgm-vol" type="range" min="0" max="1" step="0.02" value="' + prefs.volume + '"/>' +
          '<span id="bgm-vol-txt" class="num" style="width:30px;text-align:right;">' + Math.round(prefs.volume * 100) + '%</span>' +
        '</div>' +
        '<div class="bgm-modes">' +
          '<button type="button" class="bgm-mbtn" data-bgm="mode" data-val="scene">シーン連動</button>' +
          '<button type="button" class="bgm-mbtn" data-bgm="mode" data-val="all">全7曲順</button>' +
          '<button type="button" class="bgm-mbtn" data-bgm="mode" data-val="shuffle">シャッフル</button>' +
        '</div>' +
      '</div>' +
      '<div id="bgm-list" class="bgm-list"></div>';

    el.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-bgm]');
      if (!btn) return;
      var act = btn.getAttribute('data-bgm');
      var val = btn.getAttribute('data-val');
      if (act === 'close') { drawerOpen = false; syncUI(); }
      else if (act === 'toggle') { togglePlay(); }
      else if (act === 'next') { prefs.enabled = true; savePrefs(prefs); playNext(false); }
      else if (act === 'prev') { prefs.enabled = true; savePrefs(prefs); playPrev(); }
      else if (act === 'mode') { setMode(val); }
      else if (act === 'pick') {
        prefs.enabled = true;
        savePrefs(prefs);
        if (global.EquineAudio && !global.EquineAudio.enabled) {
          global.EquineAudio.toggle();
        }
        playTrack(val, { fadeMs: 650 });
      }
    });

    el.addEventListener('input', function (e) {
      if (e.target.id === 'bgm-vol') {
        setVolume(e.target.value);
      }
    });

    document.body.appendChild(el);
    return el;
  }

  function syncUI() {
    ensureNavButton();
    var drawer = ensureDrawer();
    drawer.classList.toggle('open', drawerOpen);

    var cur = getTrackById(currentTrackId);
    var nameEl = document.getElementById('bgm-now-name');
    var subEl = document.getElementById('bgm-now-sub');
    var playBtn = document.getElementById('bgm-play-btn');
    var volEl = document.getElementById('bgm-vol');
    var volTxt = document.getElementById('bgm-vol-txt');
    var listEl = document.getElementById('bgm-list');

    if (nameEl) nameEl.textContent = cur.title;
    if (subEl) subEl.textContent = (isPlaying ? '▶ 再生中 · ' : '⏸ 停止中 · ') + cur.sub;
    if (playBtn) playBtn.textContent = isPlaying ? '⏸ 一時停止' : '▶ 再生';
    if (volEl) volEl.value = String(prefs.volume);
    if (volTxt) volTxt.textContent = Math.round(prefs.volume * 100) + '%';

    var mBtns = drawer.querySelectorAll('[data-bgm="mode"]');
    for (var m = 0; m < mBtns.length; m++) {
      mBtns[m].classList.toggle('active', mBtns[m].getAttribute('data-val') === prefs.mode);
    }

    if (listEl) {
      var html = '';
      for (var i = 0; i < TRACKS.length; i++) {
        var tr = TRACKS[i];
        var active = tr.id === currentTrackId;
        html += '<button type="button" class="bgm-item ' + (active ? 'active' : '') + '" data-bgm="pick" data-val="' + tr.id + '">' +
          '<span class="bgm-iname">' + (active && isPlaying ? '♪ ' : '') + tr.title + '</span>' +
          '<span class="bgm-isub">' + tr.sub + '</span></button>';
      }
      listEl.innerHTML = html;
    }
  }

  // ============================================================
  // Kernel EventBus 連携（シーン切替＆既存サウンドボタン連動）
  // ============================================================
  function initBindings() {
    ensureStyles();
    ensureDrawer();
    ensureNavButton();
    syncUI();

    if (global.EquineKernel && global.EquineKernel.bus) {
      // シーン切替時：ナビボタン再配置＋シーン連動モードなら自動クロスフェード
      global.EquineKernel.bus.on('kernel:pluginChanged', function (payload) {
        if (payload && payload.id) currentSceneId = payload.id;
        ensureNavButton();
        if (isPlaying && prefs.mode === 'scene') {
          var list = getActivePlaylist();
          if (list.indexOf(currentTrackId) === -1) {
            playTrack(list[0], { fadeMs: 950 });
            return;
          }
        }
        syncUI();
      });

      // 各シーンのサウンドボタン（🔇/🔊）と連動
      global.EquineKernel.bus.on('audio:changed', function (payload) {
        if (!payload) return;
        if (payload.enabled) {
          if (prefs.enabled && !isPlaying) startOrResume();
        } else {
          if (isPlaying) stopBGM(350);
        }
      });
    }
  }

  window.addEventListener('load', initBindings);

  global.EquineBGM = {
    TRACKS: TRACKS,
    SCENE_PLAYLISTS: SCENE_PLAYLISTS,
    playTrack: playTrack,
    playNext: playNext,
    playPrev: playPrev,
    start: startOrResume,
    stop: stopBGM,
    toggle: togglePlay,
    setVolume: setVolume,
    setMode: setMode
  };
})(window);
