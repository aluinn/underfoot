import * as THREE from 'three';

/** How the phone is held. Knows nothing about holes, rocks or cameras. */
export interface Tracker { readonly q: THREE.Quaternion; readonly moving: boolean; update(dt: number): void; recentre(): void; stop(): void }

const flat = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), z = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0);

/** Turns the browser's alpha, beta and gamma (degrees) into a camera rotation. */
export function fromOrientation(alpha: number, beta: number, gamma: number, screenAngle: number, out = new THREE.Quaternion()): THREE.Quaternion {
  const r = THREE.MathUtils.degToRad;
  return out.setFromEuler(new THREE.Euler(r(beta), r(alpha), -r(gamma), 'YXZ')).multiply(flat).multiply(new THREE.Quaternion().setFromAxisAngle(z, -r(screenAngle)));
}

/** The compass direction the camera faces, even when it points at the ground. */
export function heading(q: THREE.Quaternion): number {
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  // Looking almost straight down, "ahead" is where the top of the screen points.
  if (Math.hypot(f.x, f.z) < 0.5) f.set(0, 1, 0).applyQuaternion(q);
  return Math.atan2(-f.x, -f.z);
}

/** Follows the phone's motion sensors. Dragging takes over if they never report. */
export function track(el: HTMLElement, sensors: boolean): Tracker {
  const q = new THREE.Quaternion(), goal = new THREE.Quaternion(), raw = new THREE.Quaternion(), turn = new THREE.Quaternion();
  let live = false, first = true, yaw = 0, pitch = -0.88, from: { x: number; y: number } | null = null;
  const hand = () => goal.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  hand(); q.copy(goal);
  const centre = () => turn.setFromAxisAngle(up, -heading(raw));
  const sense = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null || e.alpha === null) return;
    fromOrientation(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? 0, raw);
    if (first) { centre(); first = false; }
    live = true; goal.copy(turn).multiply(raw);
  };
  const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY }; };
  const move = (e: PointerEvent) => {
    if (!from) return;
    const dx = (e.clientX - from.x) * 0.004, dy = (e.clientY - from.y) * 0.004; from = { x: e.clientX, y: e.clientY };
    if (live) { turn.premultiply(new THREE.Quaternion().setFromAxisAngle(up, dx)); goal.copy(turn).multiply(raw); return; }
    yaw += dx; pitch = THREE.MathUtils.clamp(pitch + dy, -1.5, 0.2); hand();
  };
  const lift = () => { from = null; };
  const key = (e: KeyboardEvent) => { const k = { ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (!k || live) return; yaw += k[0]; pitch = THREE.MathUtils.clamp(pitch + k[1], -1.5, 0.2); hand(); };
  if (sensors) addEventListener('deviceorientation', sense);
  el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('keydown', key);
  return {
    q, get moving() { return live; },
    update(dt) { q.slerp(goal, 1 - Math.exp(-dt * 16)); },
    recentre() { if (live) { centre(); goal.copy(turn).multiply(raw); } else { yaw = 0; pitch = -0.88; hand(); } },
    stop() { removeEventListener('deviceorientation', sense); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift); removeEventListener('keydown', key); },
  };
}
