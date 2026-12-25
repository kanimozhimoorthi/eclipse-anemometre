/**
 * Unified Desktop & Mobile Input Manager
 * Maps pointer, touch, and keyboard controls to logical world coordinates.
 */

export class InputManager {
  constructor(canvas, renderer, handlers = {}) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.handlers = handlers;

    this.pointer = {
      active: false,
      down: false,
      screenX: 0,
      screenY: 0,
      worldX: 0,
      worldY: 0,
      pointerId: null,
      dragTarget: null,
    };

    this.keysDown = new Set();
    this._bound = {};
    this._bindEvents();
  }

  setHandlers(handlers) {
    this.handlers = { ...this.handlers, ...handlers };
  }

  _toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const world = this.renderer.screenToWorld(sx, sy);
    return { sx, sy, wx: world.x, wy: world.y };
  }

  _bindEvents() {
    this._bound.onPointerDown = (e) => {
      if (e.target === this.canvas) {
        e.preventDefault();
      }
      const { sx, sy, wx, wy } = this._toWorld(e.clientX, e.clientY);
      this.pointer.active = true;
      this.pointer.down = true;
      this.pointer.pointerId = e.pointerId;
      this.pointer.screenX = sx;
      this.pointer.screenY = sy;
      this.pointer.worldX = wx;
      this.pointer.worldY = wy;

      if (this.canvas.setPointerCapture && e.pointerId !== undefined) {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture rejection on synthetic events
        }
      }
      this.handlers.onPointerDown?.(wx, wy, e);
    };

    this._bound.onPointerMove = (e) => {
      const { sx, sy, wx, wy } = this._toWorld(e.clientX, e.clientY);
      this.pointer.active = true;
      this.pointer.screenX = sx;
      this.pointer.screenY = sy;
      this.pointer.worldX = wx;
      this.pointer.worldY = wy;
      this.handlers.onPointerMove?.(wx, wy, this.pointer.down, e);
    };

    this._bound.onPointerUp = (e) => {
      const { sx, sy, wx, wy } = this._toWorld(e.clientX, e.clientY);
      this.pointer.down = false;
      this.pointer.pointerId = null;
      this.pointer.screenX = sx;
      this.pointer.screenY = sy;
      this.pointer.worldX = wx;
      this.pointer.worldY = wy;
      this.handlers.onPointerUp?.(wx, wy, e);
    };

    this._bound.onWheel = (e) => {
      if (e.target === this.canvas) {
        e.preventDefault();
        this.handlers.onWheel?.(e.deltaY, e);
      }
    };

    this._bound.onTouchMove = (e) => {
      if (e.target === this.canvas) {
        e.preventDefault();
      }
    };

    this._bound.onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      this.keysDown.add(key);

      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        if (this.handlers.shouldTrapNavKeys?.()) {
          e.preventDefault();
        }
      }

      this.handlers.onKeyDown?.(key, e);
    };

    this._bound.onKeyUp = (e) => {
      this.keysDown.delete(e.key.toLowerCase());
    };

    this.canvas.addEventListener('pointerdown', this._bound.onPointerDown, { passive: false });
    window.addEventListener('pointermove', this._bound.onPointerMove, { passive: true });
    window.addEventListener('pointerup', this._bound.onPointerUp, { passive: true });
    window.addEventListener('pointercancel', this._bound.onPointerUp, { passive: true });
    this.canvas.addEventListener('wheel', this._bound.onWheel, { passive: false });
    this.canvas.addEventListener('touchmove', this._bound.onTouchMove, { passive: false });
    window.addEventListener('keydown', this._bound.onKeyDown);
    window.addEventListener('keyup', this._bound.onKeyUp);
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this._bound.onPointerDown);
    window.removeEventListener('pointermove', this._bound.onPointerMove);
    window.removeEventListener('pointerup', this._bound.onPointerUp);
    window.removeEventListener('pointercancel', this._bound.onPointerUp);
    this.canvas.removeEventListener('wheel', this._bound.onWheel);
    this.canvas.removeEventListener('touchmove', this._bound.onTouchMove);
    window.removeEventListener('keydown', this._bound.onKeyDown);
    window.removeEventListener('keyup', this._bound.onKeyUp);
  }
}
