// The film: the page scrolls by itself while the agents build, ready to be recorded.
// It starts with the play button in the island, the F key or ?film in the address.
// F again, Esc, a click or any scroll gives the page back.

import { gsap } from 'gsap';
import { activity, replay } from './build.js';
import { view } from './geometry.js';
import { calm, jumpTo, pageEnd } from './motion.js';

// Pixels per second, for each thing the agents can be doing: see activity() in build.js.
const SPEED = { hero: 0, slider: 12, building: 110, waiting: 190, finale: 190, done: 0 };
const HOLD = 0.35; // seconds before it speeds up, so the short gaps between two pieces do not show
const EASE = 0.25; // seconds: how softly the speed changes
const LEAVE = ['Escape', 'Tab', ' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

const shield = document.createElement('div'); // covers the page: no pointer, and nothing lights up under it
shield.className = 'shield';
const button = document.querySelector('.status__film'); // play, or pause while the film runs

let filming = false;
let over = false; // the page is finished: the pointer comes back as soon as the mouse moves
let waited = false; // it waits for the hero once, before setting off
let doing = '';
let at = 0;
let push = 0;
let speed = 0;
let hold = 0;
let began = 0;

export function initFilm() {
  if (calm) return; // no agents to film

  addEventListener('keydown', ({ key, target, repeat, ctrlKey, metaKey, altKey }) => {
    if (repeat || ctrlKey || metaKey || altKey) return; // Ctrl+F still searches the page
    if (key.toLowerCase() === 'f' && !target.closest('input')) toggle();
    else if (LEAVE.includes(key)) stop();
  });
  // The last push of the wheel just before pressing F does not count.
  addEventListener('wheel', () => performance.now() - began > 1000 && stop(), { passive: true });
  button.addEventListener('click', toggle);
  shield.addEventListener('pointerdown', stop);
  // A tap stops the film and nothing more: without this it would also press what is under the finger.
  shield.addEventListener('touchend', (event) => !over && event.cancelable && event.preventDefault());
  shield.addEventListener('pointermove', ({ movementX, movementY }) => over && (movementX || movementY) && stop());

  if (new URLSearchParams(location.search).has('film')) {
    history.scrollRestoration = 'manual'; // a reload starts from the top too
    jumpTo(0);
    start();
  }
}

function toggle() {
  if (filming && !over) stop();
  else start();
}

function start() {
  if (['finale', 'done'].includes(activity())) replay(); // nothing left to build: from the beginning
  document.activeElement.blur(); // no focus ring in the film
  filming = view.filming = true;
  over = waited = false;
  button.setAttribute('aria-pressed', true);
  at = scrollY;
  push = speed = 0;
  began = performance.now();
  document.body.append(shield);
  gsap.ticker.remove(roll);
  gsap.ticker.add(roll, false, true); // first of all, so the agents see the page where it is now
}

function stop() {
  if (!filming) return;
  filming = view.filming = false;
  button.setAttribute('aria-pressed', false);
  shield.remove();
  gsap.ticker.remove(roll);
}

/** Moves the page by one frame. */
function roll(time, delta) {
  const seconds = Math.min(delta, 50) / 1000;
  let now = activity();
  // On a phone the hero is taller than the screen: the rest of it is built on the way, like everything else.
  if (now !== 'hero') waited = true;
  else if (waited) now = 'building';
  if (now !== doing) {
    hold = SPEED[now] > push && doing !== 'hero' ? HOLD : 0;
    doing = now;
  }
  hold -= seconds;

  // `push` runs after the goal and `speed` runs after `push`: every change starts and ends softly.
  const step = 1 - Math.exp(-seconds / EASE);
  if (hold <= 0) push += (SPEED[doing] - push) * step;
  speed += (push - speed) * step;

  at = Math.min(at + speed * seconds, pageEnd());
  jumpTo(at);

  if (doing === 'done') {
    over = true;
    button.setAttribute('aria-pressed', false);
    gsap.ticker.remove(roll);
  }
}
