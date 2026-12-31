/**
 * Web Audio API 簡易効果音モジュール（外部アセット不要）
 */
(function (global) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(flag) {
      this.muted = !!flag;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _canPlay() {
      if (this.muted) return false;
      this.unlock();
      return !!this.ctx;
    }

    _tone({ freq = 440, endFreq = null, type = "sine", start = 0, duration = 0.15, gain = 0.12 }) {
      const ctx = this.ctx;
      const now = ctx.currentTime + start;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise({ start = 0, duration = 0.12, gain = 0.1, highpass = 800 }) {
      const ctx = this.ctx;
      const now = ctx.currentTime + start;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(highpass, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    }

    // 料理完成・提供時の「チリン♪」
    playOrderBell() {
      if (!this._canPlay()) return;
      this._tone({ freq: 1568, type: "sine", start: 0, duration: 0.24, gain: 0.11 });
      this._tone({ freq: 3136, type: "triangle", start: 0, duration: 0.16, gain: 0.06 });
    }

    // レジ打ち「チーン・チャリン！」
    playRegister() {
      if (!this._canPlay()) return;
      this._tone({ freq: 1318, type: "square", start: 0, duration: 0.05, gain: 0.05 });
      this._tone({ freq: 2093, type: "sine", start: 0.04, duration: 0.28, gain: 0.13 });
      this._tone({ freq: 2637, type: "triangle", start: 0.07, duration: 0.26, gain: 0.09 });
    }

    // 皿洗い完了の泡音
    playDishClean() {
      if (!this._canPlay()) return;
      this._tone({ freq: 520, endFreq: 980, type: "sine", start: 0, duration: 0.1, gain: 0.07 });
      this._tone({ freq: 780, endFreq: 1320, type: "sine", start: 0.06, duration: 0.09, gain: 0.05 });
    }

    // 警備兵ホイッスル「ピピーッ！」
    playWhistle() {
      if (!this._canPlay()) return;
      this._tone({ freq: 2450, endFreq: 2620, type: "sine", start: 0, duration: 0.08, gain: 0.09 });
      this._tone({ freq: 2550, endFreq: 2780, type: "sine", start: 0.1, duration: 0.18, gain: 0.11 });
    }

    // Lv.4警備兵の吹っ飛ばし打撃音「ドゴォン！」
    playSmash() {
      if (!this._canPlay()) return;
      this._tone({ freq: 220, endFreq: 48, type: "sawtooth", start: 0, duration: 0.22, gain: 0.2 });
      this._noise({ start: 0, duration: 0.16, gain: 0.18, highpass: 350 });
      this._tone({ freq: 880, endFreq: 1760, type: "triangle", start: 0.08, duration: 0.2, gain: 0.08 });
    }

    // ナンパ客出現の警告音
    playNampaAlert() {
      if (!this._canPlay()) return;
      this._tone({ freq: 620, endFreq: 520, type: "sawtooth", start: 0, duration: 0.1, gain: 0.06 });
      this._tone({ freq: 620, endFreq: 520, type: "sawtooth", start: 0.12, duration: 0.1, gain: 0.06 });
    }

    // 3日目〜バイクヤンキーのコール音「ブォンブォン！」
    playBikeRev() {
      if (!this._canPlay()) return;
      this._tone({ freq: 95, endFreq: 210, type: "sawtooth", start: 0, duration: 0.16, gain: 0.12 });
      this._tone({ freq: 115, endFreq: 260, type: "sawtooth", start: 0.18, duration: 0.22, gain: 0.13 });
      this._noise({ start: 0, duration: 0.25, gain: 0.08, highpass: 600 });
    }

    // クリック手動追い払い
    playTapShoo() {
      if (!this._canPlay()) return;
      this._tone({ freq: 380, endFreq: 680, type: "triangle", start: 0, duration: 0.08, gain: 0.1 });
    }

    // バイトがスマホでサボり始めた通知音「ピロン♪」
    playPhoneSlack() {
      if (!this._canPlay()) return;
      this._tone({ freq: 880, type: "sine", start: 0, duration: 0.09, gain: 0.08 });
      this._tone({ freq: 1174.66, type: "sine", start: 0.09, duration: 0.14, gain: 0.09 });
    }

    // サボりバイトをタップで復帰させた音「ビシッ！」
    playWakeUp() {
      if (!this._canPlay()) return;
      this._tone({ freq: 520, endFreq: 1040, type: "triangle", start: 0, duration: 0.08, gain: 0.12 });
      this._tone({ freq: 1046.5, type: "sine", start: 0.06, duration: 0.12, gain: 0.11 });
    }

    // 設備故障アラート「ガガッ・ブーブー！」
    playBreakdown() {
      if (!this._canPlay()) return;
      this._noise({ start: 0, duration: 0.14, gain: 0.12, highpass: 500 });
      this._tone({ freq: 240, endFreq: 130, type: "sawtooth", start: 0.04, duration: 0.18, gain: 0.12 });
      this._tone({ freq: 200, endFreq: 110, type: "sawtooth", start: 0.22, duration: 0.18, gain: 0.12 });
    }

    // 設備修理完了「カチャ・キラーン！」
    playRepair() {
      if (!this._canPlay()) return;
      this._tone({ freq: 660, type: "triangle", start: 0, duration: 0.08, gain: 0.1 });
      this._tone({ freq: 990, type: "triangle", start: 0.07, duration: 0.12, gain: 0.11 });
      this._tone({ freq: 1320, type: "sine", start: 0.14, duration: 0.18, gain: 0.12 });
    }

    // クレーマー・評論家酷評などの警告ブザー
    playDangerBuzz() {
      if (!this._canPlay()) return;
      this._tone({ freq: 185, endFreq: 155, type: "sawtooth", start: 0, duration: 0.22, gain: 0.12 });
    }

    // 観光バス到着クラクション「プップー！」
    playBusHorn() {
      if (!this._canPlay()) return;
      this._tone({ freq: 293.66, type: "sawtooth", start: 0, duration: 0.18, gain: 0.1 });
      this._tone({ freq: 369.99, type: "sawtooth", start: 0, duration: 0.18, gain: 0.08 });
      this._tone({ freq: 293.66, type: "sawtooth", start: 0.22, duration: 0.26, gain: 0.11 });
      this._tone({ freq: 369.99, type: "sawtooth", start: 0.22, duration: 0.26, gain: 0.09 });
    }

    // ショップ購入音
    playPurchase() {
      if (!this._canPlay()) return;
      this._tone({ freq: 880, type: "triangle", start: 0, duration: 0.08, gain: 0.11 });
      this._tone({ freq: 1318.5, type: "sine", start: 0.07, duration: 0.2, gain: 0.13 });
    }

    // レベルアップ（3択出現）
    playLevelUp() {
      if (!this._canPlay()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._tone({ freq: f, type: "triangle", start: i * 0.075, duration: 0.22, gain: 0.13 });
      });
    }

    // Lv.4最終形態覚醒ファンファーレ
    playUltimateAwaken() {
      if (!this._canPlay()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((f, i) => {
        this._tone({ freq: f, type: "sawtooth", start: i * 0.06, duration: 0.28, gain: 0.09 });
        this._tone({ freq: f * 0.5, type: "triangle", start: i * 0.06, duration: 0.3, gain: 0.1 });
      });
    }

    // 営業クリア
    playGameClear() {
      if (!this._canPlay()) return;
      const seq = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.1, 0.2, 0.32, 0.48, 0.58];
      seq.forEach((f, i) => {
        this._tone({ freq: f, type: "triangle", start: times[i], duration: i === 5 ? 0.55 : 0.2, gain: 0.14 });
      });
    }

    // ゲームオーバー
    playGameOver() {
      if (!this._canPlay()) return;
      const seq = [392, 370, 349.2, 311.1];
      seq.forEach((f, i) => {
        this._tone({ freq: f, type: "sawtooth", start: i * 0.16, duration: 0.26, gain: 0.09 });
      });
    }
  }

  global.FamiAudio = new SoundEngine();
})(window);
