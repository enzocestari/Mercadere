import { audio } from './audio.js';

export class InputManager {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = {};
    this.joyVec = { x: 0, y: 0 };
    this.joyTouchId = null;
    this.mouseJoyActive = false;
    this.joyCenter = { x: 0, y: 0 };
    this.maxR = 34;

    this.pointerScreen = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false };
    this.bindJoystick();
    this.bindKeyboard();
    this.bindCanvasPointer();
  }

  getMoveVector() {
    const kbX = (this.keys['d'] || this.keys['arrowright'] ? 1 : 0) - (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0);
    const kbY = (this.keys['s'] || this.keys['arrowdown'] ? 1 : 0) - (this.keys['w'] || this.keys['arrowup'] ? 1 : 0);
    const joyOn = this.joyTouchId !== null || this.mouseJoyActive;

    if (joyOn) {
      const mag = Math.min(1, Math.hypot(this.joyVec.x, this.joyVec.y));
      if (mag < 0.08) {
        return { x: 0, y: 0, magnitude: 0, manual: true };
      }
      return {
        x: this.joyVec.x,
        y: this.joyVec.y,
        magnitude: mag,
        manual: true
      };
    }

    if (kbX !== 0 || kbY !== 0) {
      const len = Math.hypot(kbX, kbY) || 1;
      const kbMag = this.keys['shift'] ? 0.45 : 1.0;
      return {
        x: (kbX / len) * kbMag,
        y: (kbY / len) * kbMag,
        magnitude: kbMag,
        manual: true
      };
    }

    return { x: 0, y: 0, magnitude: 0, manual: false };
  }

  bindJoystick() {
    const joyZone = document.getElementById('joystick-zone');
    const joyKnob = document.getElementById('joystick-knob');
    if (!joyZone || !joyKnob) return;

    const updateCenter = () => {
      const rect = joyZone.getBoundingClientRect();
      this.joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    };

    const moveJoy = (clientX, clientY) => {
      const dx = clientX - this.joyCenter.x;
      const dy = clientY - this.joyCenter.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, this.maxR);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;
      joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      this.joyVec.x = kx / this.maxR;
      this.joyVec.y = ky / this.maxR;
    };

    const endJoy = () => {
      this.joyTouchId = null;
      this.mouseJoyActive = false;
      this.joyVec.x = 0;
      this.joyVec.y = 0;
      joyKnob.style.transform = 'translate(0px, 0px)';
    };

    joyZone.addEventListener('touchstart', (e) => {
      if (this.callbacks.isBlocked?.()) return;
      e.preventDefault();
      audio.unlock();
      if (this.joyTouchId !== null) return;
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      updateCenter();
      moveJoy(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      if (this.joyTouchId === null) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          moveJoy(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    const handleTouchEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          endJoy();
          break;
        }
      }
    };
    joyZone.addEventListener('touchend', handleTouchEnd);
    joyZone.addEventListener('touchcancel', handleTouchEnd);

    joyZone.addEventListener('mousedown', (e) => {
      if (this.callbacks.isBlocked?.()) return;
      e.stopPropagation();
      audio.unlock();
      this.mouseJoyActive = true;
      updateCenter();
      moveJoy(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.mouseJoyActive) moveJoy(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (this.mouseJoyActive) endJoy();
    });
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const k = (e.key || '').toLowerCase();
      const code = e.code || '';
      this.keys[k] = true;

      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

      if (k === 'escape' || code === 'Escape') {
        if (e.defaultPrevented) return;
        e.preventDefault();
        this.callbacks.onEscape?.();
        return;
      }

      if ((k === 'c' || k === 'i' || code === 'KeyC' || code === 'KeyI') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        this.callbacks.onOpenModal?.('character');
        return;
      }

      if (this.callbacks.isBlocked?.()) return;

      if (code === 'Space' || k === 'e' || code === 'KeyE') {
        e.preventDefault();
        audio.unlock();
        this.callbacks.onPrimaryAction?.();
      } else if (k === 'f' || code === 'KeyF') {
        e.preventDefault();
        audio.unlock();
        this.callbacks.onAutoGather?.();
      } else if (k === '1' || code === 'Digit1') {
        this.callbacks.onUsePotion?.();
      } else if (k === '2' || k === 'r' || code === 'Digit2' || code === 'KeyR') {
        this.callbacks.onWhirlwind?.();
      } else if (k === 'j' || code === 'KeyJ') {
        this.callbacks.onOpenModal?.('diary');
      }
    }, true);

    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
    });
  }

  bindCanvasPointer() {
    this.canvas.addEventListener('mousemove', (e) => {
      this.pointerScreen.x = e.clientX;
      this.pointerScreen.y = e.clientY;
      this.pointerScreen.active = true;
      this.callbacks.onCanvasHover?.(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      audio.unlock();
      if (this.callbacks.isBlocked?.()) return;
      this.pointerScreen.x = e.clientX;
      this.pointerScreen.y = e.clientY;
      this.pointerScreen.active = true;
      this.callbacks.onCanvasTap?.(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('touchstart', (e) => {
      if (this.callbacks.isBlocked?.()) return;
      audio.unlock();
      const t = e.changedTouches[0];
      if (!t) return;
      this.pointerScreen.x = t.clientX;
      this.pointerScreen.y = t.clientY;
      this.pointerScreen.active = true;
      this.callbacks.onCanvasTap?.(t.clientX, t.clientY);
    }, { passive: true });
  }
}
