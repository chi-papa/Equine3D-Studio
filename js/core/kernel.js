(function (global) {
  'use strict';

  var CDN_URLS = [
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
    'https://unpkg.com/three@0.128.0/build/three.min.js'
  ];

  // 軽量 EventBus
  var EventBus = {
    _map: {},
    on: function (ev, fn) {
      if (!this._map[ev]) this._map[ev] = [];
      this._map[ev].push(fn);
      return function () { EventBus.off(ev, fn); };
    },
    off: function (ev, fn) {
      var arr = this._map[ev];
      if (!arr) return;
      var i = arr.indexOf(fn);
      if (i !== -1) arr.splice(i, 1);
    },
    emit: function (ev, payload) {
      var arr = (this._map[ev] || []).slice();
      for (var i = 0; i < arr.length; i++) {
        try { arr[i](payload); } catch (e) { console.error('[Bus]', ev, e); }
      }
    }
  };

  // シーン破棄ユーティリティ（Three.js r128 の userData 未定義に完全対応）
  function disposeObject3D(root) {
    if (!root) return;
    root.traverse(function (obj) {
      if (!obj) return;
      var ud = obj.userData || {};
      if (obj.geometry && !ud.sharedGeo) {
        try { obj.geometry.dispose(); } catch (e) {}
      }
      if (obj.material) {
        var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (var i = 0; i < mats.length; i++) {
          var m = mats[i];
          if (!m || ud.sharedMat) continue;
          if (m.map && !(m.map.userData && m.map.userData.cached)) {
            try { m.map.dispose(); } catch (e) {}
          }
          try { m.dispose(); } catch (e) {}
        }
      }
    });
  }

  var Kernel = {
    bus: EventBus,
    plugins: {},
    pluginOrder: [],
    activePlugin: null,
    activeCtx: null,
    renderer: null,
    camera: null,
    scene: null,
    clock: null,
    simTime: 0,
    booted: false,
    _cleanups: [],
    _toastTimer: null,
    _fallbackScene: null,

    registerPlugin: function (def) {
      if (!def || !def.id) throw new Error('Plugin requires an id');
      if (!this.plugins[def.id]) {
        this.pluginOrder.push(def.id);
      }
      this.plugins[def.id] = def;
      if (this.booted) {
        this.renderGlobalNav();
        if (!this.activePlugin) this.activatePlugin(def.id);
      }
    },

    toast: function (msg) {
      var el = document.getElementById('global-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(function () {
        el.classList.remove('show');
      }, 2200);
    },

    setGlobalNavVisible: function (visible) {
      document.body.classList.toggle('hide-global-nav', !visible);
    },

    renderGlobalNav: function () {
      var nav = document.getElementById('global-nav');
      if (!nav) return;
      if (this.pluginOrder.length === 0) {
        nav.innerHTML = '<span class="gnav-empty">Equine3D Kernel Ready — プラグイン待機中</span>';
        EventBus.emit('kernel:navRendered', {});
        return;
      }
      var html = '';
      for (var i = 0; i < this.pluginOrder.length; i++) {
        var p = this.plugins[this.pluginOrder[i]];
        var isAct = this.activePlugin && this.activePlugin.id === p.id;
        html += '<button type="button" class="gnav-btn ' + (isAct ? 'active' : '') + '" data-gnav="' + p.id + '">' +
          (p.icon ? '<span>' + p.icon + '</span>' : '') +
          '<span>' + p.name + '</span></button>';
      }
      nav.innerHTML = html;
      EventBus.emit('kernel:navRendered', {});
    },

    activatePlugin: function (pluginId, launchParams) {
      var next = this.plugins[pluginId];
      if (!next) {
        this.toast('プラグイン "' + pluginId + '" が見つかりません');
        return;
      }
      if (this.activePlugin && this.activePlugin.id === pluginId && !launchParams) {
        return;
      }

      // 1. 旧プラグインのアンマウント＆リスナー解放
      if (this.activePlugin && typeof this.activePlugin.unmount === 'function') {
        try { this.activePlugin.unmount(this.activeCtx); } catch (e) { console.error(e); }
      }
      for (var i = 0; i < this._cleanups.length; i++) {
        try { this._cleanups[i](); } catch (e) {}
      }
      this._cleanups = [];
      try { disposeObject3D(this.scene); } catch (e) { console.error(e); }

      // 2. DOM・テーマリセット
      var hudRoot = document.getElementById('plugin-hud');
      var modalRoot = document.getElementById('plugin-modal');
      if (hudRoot) hudRoot.innerHTML = '';
      if (modalRoot) modalRoot.innerHTML = '';
      document.body.setAttribute('data-theme', next.theme || 'dark');
      this.setGlobalNavVisible(true);

      // 3. 新シーン＆コンテキスト準備
      var THREE = global.THREE;
      this.scene = new THREE.Scene();
      this.camera.fov = next.defaultFov || 42;
      this.camera.near = 0.15;
      this.camera.far = next.cameraFar || 300;
      this.camera.aspect = Math.max(window.innerWidth, 1) / Math.max(window.innerHeight, 1);
      this.camera.updateProjectionMatrix();
      this.renderer.shadowMap.enabled = !!next.useShadows;

      var self = this;
      var ctx = {
        THREE: THREE,
        renderer: this.renderer,
        camera: this.camera,
        scene: this.scene,
        canvas: this.renderer.domElement,
        kernel: this,
        store: global.EquineStore,
        bus: EventBus,
        audio: global.EquineAudio || { unlock: function () {}, playClick: function () {} },
        hudRoot: hudRoot,
        modalRoot: modalRoot,
        params: launchParams || null,
        toast: function (m) { self.toast(m); },
        switchTo: function (id, params) { self.activatePlugin(id, params); },
        registerCleanup: function (fn) { self._cleanups.push(fn); },
        onDOM: function (target, type, handler, opts) {
          target.addEventListener(type, handler, opts);
          self._cleanups.push(function () { target.removeEventListener(type, handler, opts); });
        }
      };

      this.activePlugin = next;
      this.activeCtx = ctx;
      this.simTime = 0;

      if (typeof next.mount === 'function') {
        try {
          next.mount(ctx);
        } catch (err) {
          console.error('[Mount]', next.id, err);
          if (global.__equineShowError) {
            global.__equineShowError('[' + next.id + '] ' + (err && err.message ? err.message : String(err)));
          }
        }
      }

      this.renderGlobalNav();
      EventBus.emit('kernel:pluginChanged', { id: next.id, params: launchParams || null });
    },

    _buildFallbackScene: function () {
      var THREE = global.THREE;
      var s = new THREE.Scene();
      s.background = new THREE.Color(0x0b0e14);
      var grid = new THREE.GridHelper(24, 24, 0xd4b483, 0x1e293b);
      s.add(grid);
      this.camera.position.set(0, 4.5, 9.5);
      this.camera.lookAt(0, 0.5, 0);
      this._fallbackScene = s;
      this.scene = s;
    },

    _startEngine: function () {
      var THREE = global.THREE;
      var container = document.getElementById('canvas-container');

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
      container.appendChild(this.renderer.domElement);

      this.camera = new THREE.PerspectiveCamera(
        42,
        Math.max(window.innerWidth, 1) / Math.max(window.innerHeight, 1),
        0.15,
        300
      );
      this.clock = new THREE.Clock();

      if (global.EquineStore) global.EquineStore.load();

      var self = this;
      var errClose = document.getElementById('global-error-close');
      if (errClose) {
        errClose.addEventListener('click', function () {
          document.getElementById('global-error-bar').classList.remove('show');
        });
      }

      document.getElementById('global-nav').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-gnav]');
        if (!btn) return;
        self.activatePlugin(btn.getAttribute('data-gnav'));
      });

      window.addEventListener('resize', function () {
        if (!self.renderer || !self.camera) return;
        var w = Math.max(window.innerWidth, 1);
        var h = Math.max(window.innerHeight, 1);
        self.camera.aspect = w / h;
        self.camera.updateProjectionMatrix();
        self.renderer.setSize(w, h);
        if (self.activePlugin && typeof self.activePlugin.onResize === 'function') {
          self.activePlugin.onResize(w, h, self.activeCtx);
        }
      });

      this.booted = true;
      this.renderGlobalNav();

      if (this.pluginOrder.length > 0) {
        this.activatePlugin(this.pluginOrder[0]);
      } else {
        this._buildFallbackScene();
      }

      var firstFrame = false;
      function loop() {
        requestAnimationFrame(loop);
        try {
          var dt = Math.min(self.clock.getDelta(), 0.05);
          self.simTime += dt;

          if (self.activePlugin && typeof self.activePlugin.update === 'function') {
            self.activePlugin.update(dt, self.simTime, self.activeCtx);
          } else if (self._fallbackScene) {
            self.camera.position.x = Math.sin(self.simTime * 0.25) * 9.5;
            self.camera.position.z = Math.cos(self.simTime * 0.25) * 9.5;
            self.camera.lookAt(0, 0.5, 0);
          }

          if (self.scene) {
            self.renderer.render(self.scene, self.camera);
          }

          if (!firstFrame) {
            firstFrame = true;
            var ld = document.getElementById('global-loading');
            if (ld) ld.style.display = 'none';
          }
        } catch (err) {
          if (global.__equineShowError) {
            global.__equineShowError(err && err.message ? err.message : String(err));
          }
        }
      }
      loop();
    },

    boot: function () {
      var self = this;
      function loadThree(idx) {
        if (global.THREE) {
          self._startEngine();
          return;
        }
        if (idx >= CDN_URLS.length) {
          if (global.__equineShowError) {
            global.__equineShowError('Three.js r128 の読み込みに失敗しました');
          }
          return;
        }
        var s = document.createElement('script');
        s.src = CDN_URLS[idx];
        s.onload = function () {
          if (global.THREE) self._startEngine();
          else loadThree(idx + 1);
        };
        s.onerror = function () { loadThree(idx + 1); };
        document.head.appendChild(s);
      }
      loadThree(0);
    }
  };

  global.EquineKernel = Kernel;
})(window);
