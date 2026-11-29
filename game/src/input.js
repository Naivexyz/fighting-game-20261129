// Ember vs Tide — keyboard + mouse input.
// Two players share one keyboard: P1 on WASD + F/G/H, P2 on arrows + K/L/.
// Edge-triggered attacks: holding punch does not auto-repeat a jab.
const KEYMAP = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'KeyK', kick: 'KeyL', special: 'Period' },
};

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set(); // edge-triggered, consumed each frame
    this.onKey = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    };
    this.onKeyUp = (e) => { this.held.delete(e.code); };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
  }

  intentFor(player) {
    const m = KEYMAP[player];
    const intent = {
      left: this.held.has(m.left),
      right: this.held.has(m.right),
      // Space is a second jump key for P1, for players who prefer it.
      jump: this.pressed.has(m.jump) || (player === 'p1' && this.pressed.has('Space')),
      block: this.held.has(m.block),
      jab: this.pressed.has(m.jab),
      kick: this.pressed.has(m.kick),
      special: this.pressed.has(m.special),
    };
    return intent;
  }

  // Any of these codes was pressed since the last frame.
  wasPressed(...codes) { return codes.some((c) => this.pressed.has(c)); }

  endFrame() { this.pressed.clear(); }
}
