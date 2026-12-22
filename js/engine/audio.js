import { state } from './state.js';

class AudioEngine {
  constructor() {
    this.ctx = null;
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  vibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch {}
    }
  }

  tone(freq, type, duration, vol = 0.12, slideTo = null) {
    if (!state.soundEnabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playChop() {
    this.tone(150, 'triangle', 0.11, 0.2, 65);
    this.vibrate(18);
  }

  playMine() {
    this.tone(820, 'square', 0.08, 0.09, 320);
    setTimeout(() => this.tone(1200, 'sine', 0.07, 0.06, 600), 35);
    this.vibrate(22);
  }

  playSplash() {
    this.tone(360, 'sine', 0.18, 0.12, 180);
    this.vibrate(15);
  }

  playPlant() {
    this.tone(240, 'sine', 0.12, 0.1, 420);
    this.vibrate(12);
  }

  playCoin() {
    this.tone(988, 'sine', 0.09, 0.12);
    setTimeout(() => this.tone(1318, 'sine', 0.16, 0.12), 70);
    this.vibrate(15);
  }

  playUpgrade() {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.tone(f, 'triangle', 0.18, 0.12), i * 75);
    });
    this.vibrate([25, 30, 40]);
  }

  playError() {
    this.tone(170, 'sawtooth', 0.16, 0.08, 120);
    this.vibrate(35);
  }
}

export const audio = new AudioEngine();
