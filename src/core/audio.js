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
      this.ctx.resume().catch(() => {});
    }
  }

  vibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch {}
    }
  }

  tone(freq, type, duration, vol = 0.11, slideTo = null, delay = 0) {
    if (!state.soundEnabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSlash() {
    this.tone(440, 'sawtooth', 0.1, 0.07, 130);
    this.tone(260, 'triangle', 0.09, 0.09, 95, 0.02);
    this.vibrate(14);
  }

  playWhirlwind() {
    this.tone(240, 'sawtooth', 0.24, 0.09, 520);
    this.tone(520, 'triangle', 0.22, 0.08, 160, 0.12);
    this.vibrate([20, 20, 25]);
  }

  playHit(isCrit = false) {
    this.tone(isCrit ? 320 : 190, 'square', 0.09, isCrit ? 0.12 : 0.08, 65);
    if (isCrit) this.tone(920, 'triangle', 0.14, 0.1, 520, 0.03);
    this.vibrate(isCrit ? 28 : 16);
  }

  playHurt() {
    this.tone(150, 'sawtooth', 0.18, 0.11, 70);
    this.vibrate(32);
  }

  playArrow() {
    this.tone(760, 'triangle', 0.08, 0.05, 290);
  }

  playChop() {
    this.tone(155, 'triangle', 0.11, 0.18, 62);
    this.vibrate(16);
  }

  playMine() {
    this.tone(860, 'square', 0.08, 0.08, 340);
    this.tone(1280, 'sine', 0.07, 0.06, 620, 0.035);
    this.vibrate(20);
  }

  playSplash() {
    this.tone(360, 'sine', 0.18, 0.11, 175);
    this.vibrate(14);
  }

  playPlant() {
    this.tone(240, 'sine', 0.12, 0.1, 440);
    this.vibrate(12);
  }

  playBuild() {
    this.tone(110, 'triangle', 0.14, 0.22, 55);
    this.tone(220, 'square', 0.1, 0.08, 140, 0.08);
    this.tone(523, 'triangle', 0.2, 0.1, 659, 0.15);
    this.vibrate([22, 25, 35]);
  }

  playCraft() {
    this.tone(680, 'square', 0.08, 0.08, 420);
    this.tone(1046, 'triangle', 0.14, 0.1, 880, 0.08);
    this.tone(1318, 'sine', 0.18, 0.1, null, 0.16);
    this.vibrate([18, 22, 22]);
  }

  playPotion() {
    this.tone(380, 'sine', 0.12, 0.1, 620);
    this.tone(620, 'sine', 0.16, 0.1, 880, 0.09);
  }

  playCoin() {
    this.tone(988, 'sine', 0.09, 0.11);
    this.tone(1318, 'sine', 0.16, 0.11, null, 0.07);
    this.vibrate(14);
  }

  playDropCoin() {
    this.tone(1760, 'sine', 0.055, 0.075, 2240);
    this.tone(2480, 'triangle', 0.07, 0.06, 1980, 0.04);
  }

  playDropMetal() {
    this.tone(420, 'square', 0.07, 0.07, 210);
    this.tone(760, 'triangle', 0.11, 0.08, 340, 0.025);
    this.tone(1120, 'sine', 0.09, 0.045, 880, 0.05);
  }

  playDropGlass() {
    this.tone(1480, 'sine', 0.065, 0.07, 1920);
    this.tone(2120, 'sine', 0.09, 0.055, 1650, 0.035);
  }

  playHealWave() {
    this.tone(360, 'sine', 0.14, 0.07, 540);
    this.tone(540, 'triangle', 0.16, 0.065, 720, 0.07);
  }

  playUpgrade() {
    [440, 554, 659, 880].forEach((f, i) => {
      this.tone(f, 'triangle', 0.18, 0.11, null, i * 0.075);
    });
    this.vibrate([24, 28, 38]);
  }

  playError() {
    this.tone(175, 'sawtooth', 0.15, 0.08, 115);
    this.vibrate(30);
  }

  playDangerAlert() {
    this.tone(620, 'sawtooth', 0.11, 0.1, 440, 0);
    this.tone(860, 'square', 0.14, 0.11, 520, 0.12);
    this.vibrate([45, 35, 70]);
  }
}

export const audio = new AudioEngine();
