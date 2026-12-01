// input.js — keyboard and pointer, in the game's own 1280×720 coordinates. It only records what
// happened; main.js decides what a press or a click means. Keeping the mapping here means the
// canvas can letterbox or stretch and the cursor still lands where the keeper looks.

import { VIEW } from './config.js';
import { KEY_CODES } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedKeys = [];
    this.mouse = { x: VIEW.width / 2, y: VIEW.height / 2, down: false, inside: false };
    this.clicks = [];
    this.detach = [];
  }

  attach() {
    const on = (target, type, handler, options) => {
      target.addEventListener(type, handler, options);
      this.detach.push(() => target.removeEventListener(type, handler, options));
    };
    on(window, 'keydown', (event) => {
      const code = event.code;
      if (code === 'Space' || code.startsWith('Arrow') || code === 'Tab') event.preventDefault();
      if (!this.keys.has(code)) this.pressedKeys.push(code);
      this.keys.add(code);
      this.mouse.inside = true;
    });
    on(window, 'keyup', (event) => {
      this.keys.delete(event.code);
    });
    on(window, 'blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
    on(this.canvas, 'mousemove', (event) => this.updatePointer(event, false));
    on(this.canvas, 'mousedown', (event) => {
      if (event.button !== 0) return;
      this.updatePointer(event, true);
      this.mouse.down = true;
      this.clicks.push({ x: this.mouse.x, y: this.mouse.y });
    });
    on(window, 'mouseup', (event) => {
      if (event.button === 0) this.mouse.down = false;
    });
    on(this.canvas, 'mouseleave', () => {
      this.mouse.inside = false;
      this.mouse.down = false;
    });
    on(this.canvas, 'contextmenu', (event) => event.preventDefault());
    return this;
  }

  updatePointer(event, clampToView) {
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const offsetX = rect.left + (rect.width - VIEW.width * scale) / 2;
    const offsetY = rect.top + (rect.height - VIEW.height * scale) / 2;
    let x = (event.clientX - offsetX) / scale;
    let y = (event.clientY - offsetY) / scale;
    if (clampToView) {
      x = Math.max(0, Math.min(VIEW.width, x));
      y = Math.max(0, Math.min(VIEW.height, y));
    }
    this.mouse.x = x;
    this.mouse.y = y;
    this.mouse.inside = true;
  }

  takePressed() {
    const keys = this.pressedKeys;
    this.pressedKeys = [];
    return keys;
  }

  takeClicks() {
    const clicks = this.clicks;
    this.clicks = [];
    return clicks;
  }

  isDown(codeList) {
    return codeList.some((code) => this.keys.has(code));
  }

  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown(KEY_CODES.left)) x -= 1;
    if (this.isDown(KEY_CODES.right)) x += 1;
    if (this.isDown(KEY_CODES.up)) y -= 1;
    if (this.isDown(KEY_CODES.down)) y += 1;
    return { x, y };
  }

  dispose() {
    for (const off of this.detach) off();
    this.detach = [];
    this.keys.clear();
  }
}
