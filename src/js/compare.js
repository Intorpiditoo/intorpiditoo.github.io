import { gsap } from 'gsap';
import { calm, onEnter } from './motion.js';

const REST = 58; // where the handle stops by itself: enough to see both sides

/** "From draft to live": the handle moves --at, the CSS cuts the two screens there. */
export function initCompare() {
  const stage = document.querySelector('.compare__stage');
  const handle = stage.querySelector('.compare__handle');
  const state = { at: REST };

  const paint = () => {
    stage.style.setProperty('--at', state.at);
    handle.setAttribute('aria-valuenow', Math.round(state.at));
  };

  let target = REST;
  const moveTo = (value, duration = 0.3) => {
    target = gsap.utils.clamp(0, 100, value);
    gsap.to(state, { at: target, duration: calm ? 0 : duration, ease: 'power2.out', overwrite: true, onUpdate: paint });
  };

  // Press anywhere on the screen, then drag.
  const follow = ({ clientX }, duration) => {
    const { left, width } = stage.getBoundingClientRect();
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
    moveTo(next);
  });

  // First time on screen: start from the draft and finish a good part of it.
  if (!calm) {
    state.at = 0;
    gsap.to(state, { at: REST, duration: 1.9, ease: 'power3.inOut', onUpdate: paint, ...onEnter(stage, 'top 60%') });
  }
  paint();
}
