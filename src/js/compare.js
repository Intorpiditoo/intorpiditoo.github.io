import { gsap } from 'gsap';
import { calm } from './motion.js';

const REST = 58; // where the handle stops by itself: enough to see both sides

const stage = document.querySelector('.compare__stage');
const handle = stage.querySelector('.compare__handle');
const state = { at: REST };
let target = REST;
let touched = false; // the visitor has moved the handle

function paint() {
  stage.style.setProperty('--at', state.at);
  handle.setAttribute('aria-valuenow', Math.round(state.at));
}

function moveTo(value, duration = 0.3) {
  target = gsap.utils.clamp(0, 100, value);
  gsap.to(state, { at: target, duration: calm ? 0 : duration, ease: 'power2.out', overwrite: true, onUpdate: paint });
}

/** For the live build: an agent drags the handle from the draft to its resting place. */
export const openSlider = () => gsap.to(state, { at: target, duration: 1.4, ease: 'power2.inOut', onUpdate: paint });

/** "From draft to live": the handle moves --at, the CSS cuts the two screens there. */
export function initCompare() {
  // Press anywhere on the screen, then drag.
  const follow = ({ clientX }, duration) => {
    const { left, width } = stage.getBoundingClientRect();
    touched = true;
    moveTo(((clientX - left) / width) * 100, duration);
  };
  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    stage.setPointerCapture(event.pointerId);
    handle.focus({ preventScroll: true, focusVisible: false });
    follow(event, 0.35);
  });
  stage.addEventListener('pointermove', (event) => {
    if (stage.hasPointerCapture(event.pointerId)) follow(event, 0.12);
  });

  handle.addEventListener('keydown', (event) => {
    const next = {
      ArrowRight: target + 5,
      ArrowUp: target + 5,
      ArrowLeft: target - 5,
      ArrowDown: target - 5,
      PageUp: target + 20,
      PageDown: target - 20,
      Home: 0,
      End: 100,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    touched = true;
    moveTo(next);
  });

  // The live build starts from the draft.
  document.addEventListener('build:reset', () => {
    gsap.killTweensOf(state);
    target = REST;
    touched = false;
    state.at = 0;
    paint();
  });
  // Who scrolls past in a hurry never sees the agent drag it: it goes to its place anyway.
  handle.addEventListener('built', () => touched || moveTo(REST));
  paint();
}
