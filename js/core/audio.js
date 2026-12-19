(function (global) {
  'use strict';

  function clamp(v, mn, mx) {
    return v < mn ? mn : (v > mx ? mx : v);
  }

  var AudioEngine = {
    enabled: false,
    ctx: null,
    crowdGain: null,
    brushCd: 0,

    _ensureContext: function () {
      if (this.ctx) return true;
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      try {
        // 競馬場直線用のループ歓声ノイズ（初期ミュート）
        var cLen = this.ctx.sampleRate * 2;
        var cBuf = this.ctx.createBuffer(1, cLen, this.ctx.sampleRate);
        var cData = cBuf.getChannelData(0);
        for (var i = 0; i < cLen; i++) cData[i] = Math.random() * 2 - 1;
        var cSrc = this.ctx.createBufferSource();
        cSrc.buffer = cBuf;
        cSrc.loop = true;
        var cFlt = this.ctx.createBiquadFilter();
        cFlt.type = 'bandpass';
        cFlt.frequency.value = 680;
        cFlt.Q.value = 1.1;
        var cGain = this.ctx.createGain();
        cGain.gain.value = 0.0001;
        cSrc.connect(cFlt);
        cFlt.connect(cGain);
        cGain.connect(this.ctx.destination);
        cSrc.start();
        this.crowdGain = cGain;
      } catch (e) {}
      return true;
    },

    unlock: function () {
      if (!this.enabled) return;
      if (!this._ensureContext()) return;
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    },

    toggle: function () {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.unlock();
      } else {
        this.setCrowdLevel(0);
      }
      if (global.EquineKernel && global.EquineKernel.bus) {
        global.EquineKernel.bus.emit('audio:changed', { enabled: this.enabled });
      }
      return this.enabled;
    },

    tick: function (dt) {
      if (this.brushCd > 0) this.brushCd = Math.max(0, this.brushCd - dt);
    },

    setCrowdLevel: function (level) {
      if (!this.ctx || !this.crowdGain) return;
      var target = this.enabled ? (0.0001 + clamp(level, 0, 1) * 0.045) : 0.0001;
      try {
        this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
      } catch (e) {}
    },

    playTone: function (freq, dur, vol, type) {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var osc = this.ctx.createOscillator();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        var g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol || 0.04, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (e) {}
    },

    playClick: function () {
      this.playTone(540, 0.042, 0.028, 'triangle');
    },

    playWoodClick: function () {
      this.playTone(460, 0.045, 0.028, 'triangle');
    },

    playChime: function (f1, f2) {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f1 || 528, now);
        osc.frequency.exponentialRampToValueAtTime(f2 || 792, now + 0.16);
        var g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      } catch (e) {}
    },

    playBook: function () {
      var self = this;
      this.playTone(440, 0.16, 0.036, 'sine');
      setTimeout(function () { self.playTone(554.37, 0.22, 0.036, 'sine'); }, 90);
    },

    playBirthChord: function () {
      var self = this;
      this.playTone(523.25, 0.40, 0.042, 'sine');
      setTimeout(function () { self.playTone(659.25, 0.45, 0.042, 'sine'); }, 110);
      setTimeout(function () { self.playTone(783.99, 0.55, 0.046, 'sine'); }, 220);
    },

    playConfirmChime: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var freqs = [523.25, 659.25, 783.99, 1046.5];
        for (var i = 0; i < freqs.length; i++) {
          var osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freqs[i];
          var g = this.ctx.createGain();
          var t0 = now + i * 0.085;
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.35);
        }
      } catch (e) {}
    },

    playHoof: function (surface, vol) {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var dur = surface === 'pool' ? 0.16 : 0.056;
        var len = Math.floor(this.ctx.sampleRate * dur);
        var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * (surface === 'pool' ? 0.45 : 0.25)));
        }
        var src = this.ctx.createBufferSource();
        src.buffer = buf;
        var flt = this.ctx.createBiquadFilter();
        flt.type = surface === 'race' ? 'lowpass' : 'bandpass';
        flt.frequency.value = surface === 'wood' ? 290
          : (surface === 'hill' ? 240
          : (surface === 'pool' ? 840
          : (surface === 'race' ? 320 + Math.random() * 140 : 380)));
        flt.Q.value = surface === 'pool' ? 0.85 : 1.4;
        var g = this.ctx.createGain();
        g.gain.value = clamp(0.13 * (vol || 1), 0.04, 0.22);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    },

    playGateOpen: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var len = Math.floor(this.ctx.sampleRate * 0.28);
        var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.30));
        }
        var src = this.ctx.createBufferSource();
        src.buffer = buf;
        var flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 1080;
        flt.Q.value = 2.0;
        var gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.38, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        src.connect(flt);
        flt.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);

        var osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
        var og = this.ctx.createGain();
        og.gain.setValueAtTime(0.20, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(og);
        og.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      } catch (e) {}
    },

    playBrush: function () {
      if (!this.enabled || !this.ctx || this.brushCd > 0) return;
      this.brushCd = 0.14;
      try {
        var now = this.ctx.currentTime;
        var len = Math.floor(this.ctx.sampleRate * 0.10);
        var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
        var src = this.ctx.createBufferSource();
        src.buffer = buf;
        var flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 1800;
        flt.Q.value = 1.6;
        var g = this.ctx.createGain();
        g.gain.value = 0.06;
        src.connect(flt);
        flt.connect(g);
        g.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    },

    playCrunch: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var len = Math.floor(this.ctx.sampleRate * 0.09);
        var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
        var src = this.ctx.createBufferSource();
        src.buffer = buf;
        var flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 950;
        var g = this.ctx.createGain();
        g.gain.value = 0.10;
        src.connect(flt);
        flt.connect(g);
        g.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    },

    playWhinny: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.45);
        var flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 900;
        flt.Q.value = 2.0;
        var g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.08, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.50);
      } catch (e) {}
    },

    playBark: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.04);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
        var g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      } catch (e) {}
    },

    playMeow: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.10);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.34);
        var flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 1150;
        flt.Q.value = 1.4;
        var g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.10, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.38);
      } catch (e) {}
    },

    playBoing: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.14);
        var g = this.ctx.createGain();
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      } catch (e) {}
    },

    playWhistle: function () {
      if (!this.enabled || !this.ctx) return;
      try {
        var now = this.ctx.currentTime;
        var osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(860, now);
        osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(1100, now + 0.30);
        var g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      } catch (e) {}
    }
  };

  global.EquineAudio = AudioEngine;
})(window);
