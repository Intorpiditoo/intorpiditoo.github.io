// The page builds itself in front of the visitor, one piece at a time.
//
// Every element with data-build in index.html is a layer. It stays hidden until an agent builds it.
//   data-build="text"     how it fills in: text, number, picture, box, word, line or handle (see fills.js)
//   data-big              two or three more agents help around it
//   data-after=".thing"   it waits for that element
// A layer also waits for the layer it sits on: first the card, then what is on the card.

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { addAgents, agents, chooseSpots, flight, initAgents, moveAgents, nearest, overlay, release, removeAgent } from './agents.js';
import { fills } from './fills.js';
import { ceiling, corner, distance, floor, lowest, measure, mix, readView, tiltOf, view, whereIs } from './geometry.js';
import { t } from './i18n.js';
import { calm, jumpTo } from './motion.js';

const FIRST = 18; // agents at the start
const MORE = 2; // joining when a section starts
const MOST = 22;
const PACE = 0.04; // seconds between one layer and the next
const SEATS = [[1, 0], [0, 1], [0.5, 1]]; // where the helpers stand around a big box

const { clamp } = gsap.utils;
const island = document.querySelector('.status');
const parts = [...document.querySelectorAll('.hero, .section, .footer')];

let layers = [];
let jobs = new Set();
let started = new Set(); // the parts of the page being built
let triggers = [];
let ending = null;
let built = 0;
let total = 0;
let live = false;
let nextHire = 0;
let missing = { rects: [], until: 0 };
let boxes = {};

export async function initBuild() {
  if (calm) return; // everything is already in place, and no agents come

  boxes = { page: overlay('boxes'), nav: overlay('nav') };
  initAgents();
  layers = findLayers();

  island.querySelector('.status__replay').addEventListener('click', replay);
  document.addEventListener('lang:change', showStatus);
  document.addEventListener('focusin', showFocused);

  await fontsReady();
  await rehearse();
  document.documentElement.classList.replace('js', 'with-agents');
  begin();
}

/** The whole page again, from an empty screen. */
export function replay() {
  jumpTo(0);
  begin();
}

/** What the agents are doing. The film goes slower or faster after this. */
export function activity() {
  if (!total) return 'hero'; // about to start
  if (built === total) return island.classList.contains('has-agent') ? 'done' : 'finale';
  if ([...jobs].some(({ layer }) => layer.kind === 'handle')) return 'slider';
  // In a low window the last pieces of the hero are below the screen: only then it is left unfinished.
  const inHero = layers.filter(({ part }) => part === parts[0]);
  if (inHero.some((layer) => layer.state === 'busy' || (ready(layer) && locate(layer) !== 'below'))) return 'hero';
  return jobs.size ? 'building' : 'waiting';
}

/** With the keyboard you can reach something not built yet: it shows up at once. */
function showFocused() {
  const target = document.activeElement;
  if (!target.matches(':focus-visible')) return;
  for (const layer of layers) if (layer.el.contains(target) || target.contains(layer.el)) finishNow(layer);
}

/** Boxes are measured on the text, so wait for the fonts. Never more than 1.5 s. */
function fontsReady() {
  const fonts = ['800 100px "Archivo Variable"', '18px "Instrument Sans Variable"', '40px "Caveat Brush"'];
  return Promise.race([
    Promise.all(fonts.map((font) => document.fonts.load(font))),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
}

/**
 * The first time Chrome draws the big word and the app screens it stops for a moment, to prepare the graphics card.
 * Here it draws them once, invisible, while the page is still empty: after that the build runs smoothly.
 * The film tries the slider too. For a visitor it is not worth the longer wait at the start.
 */
async function rehearse() {
  const rehearsal = overlay('rehearsal');
  rehearsal.inert = true;
  const pieces = view.filming ? '.hero__word, .card .screen, .compare__stage' : '.hero__word, .screen';
  for (const el of document.querySelectorAll(pieces)) {
    const copy = el.cloneNode(true);
    copy.style.width = `${el.offsetWidth}px`;
    rehearsal.append(copy);
  }
  rehearsal.firstChild.classList.add('is-coming');
  const slider = rehearsal.querySelector('.compare__stage');
  const nextFrame = () => new Promise(requestAnimationFrame);
  // It opens a bit more at each frame: its edge has to cross the logo, the icons and the products.
  for (const at of [2.4, 12, 52]) {
    await nextFrame();
    slider?.style.setProperty('--at', at);
  }
  await nextFrame();
  rehearsal.remove();
}

function findLayers() {
  const found = [...document.querySelectorAll('[data-build]')].map((el) => {
    const kind = el.dataset.build;
    const words = kind === 'text' || kind === 'number';
    return {
      el,
      kind,
      big: 'big' in el.dataset,
      part: el.closest('.hero, .section, .footer') ?? parts[0], // the top bar is built with the hero
      fixed: Boolean(el.closest('.nav')),
      hug: words && !el.matches('button, input') && parseFloat(getComputedStyle(el).paddingLeft) === 0,
      tilt: tiltOf(el),
    };
  });
  const layerOf = (el) => found.find((layer) => layer.el === el);
  for (const layer of found) {
    layer.parent = layerOf(layer.el.parentElement.closest('[data-build]'));
    layer.after = layer.el.dataset.after && layerOf(document.querySelector(layer.el.dataset.after));
  }
  return found;
}

/** Hides everything and starts from the hero. */
function begin() {
  gsap.ticker.remove(frame);
  ending?.kill();
  for (const trigger of triggers) trigger.kill();
  for (const job of jobs) stop(job);
  while (agents.length) removeAgent(agents[0]);
  document.dispatchEvent(new Event('build:reset'));

  for (const layer of layers) {
    const onPage = layer.el.checkVisibility(); // small screens leave some pieces out
    layer.el.classList.toggle('is-built', !onPage);
    layer.shown = !onPage;
    layer.state = onPage ? 'waiting' : 'done';
  }
  built = 0;
  total = layers.filter(({ state }) => state === 'waiting').length;
  live = false;
  nextHire = 0;
  missing = { rects: [], until: 0 };

  readView();
  addAgents(FIRST);
  started = new Set([parts[0]]);
  triggers = parts.slice(1).map((part) =>
    ScrollTrigger.create({
      trigger: part,
      start: 'clamp(top 80%)', // clamp: the footer never gets that high, so it starts at the end of the page
      once: true,
      onEnter: () => {
        if (built === total) return;
        started.add(part);
        addAgents(Math.min(MORE, MOST - agents.length));
        showStatus();
      },
    }),
  );
  ScrollTrigger.refresh(); // clamp takes effect only when the page is measured again
  island.hidden = false;
  showStatus();
  showFocused();
  gsap.ticker.add(frame);
}

function frame(time, delta) {
  // First read, then write: the browser lays the page out once per frame.
  readView();
  for (const job of jobs) {
    const { layer } = job;
    job.rect = measure(layer.el, layer);
    // Scrolled away, or on a card that a filter has just hidden: it is done at once and the agents come back.
    if (!layer.el.checkVisibility() || (!layer.fixed && whereIs(job.rect) !== 'here')) finishNow(layer);
    else if (job.shown) job.look?.();
  }
  if (built < total) hire(time);
  chooseSpots(time, ...placesToWait(time));

  for (const job of jobs) drawBox(job);
  moveAgents(time, Math.min(delta, 50) / 1000);
}

/** Free agents wait beside the work going on, else beside what is still missing on screen. */
function placesToWait(time) {
  const work = [...jobs].map(({ rect }) => rect).filter((rect) => whereIs(rect) === 'here');
  if (work.length) return [work, 'work'];
  if (time > missing.until) {
    const rects = layers
      .filter(({ state, el }) => state === 'waiting' && el.checkVisibility())
      .map((layer) => measure(layer.el, layer))
      .filter((rect) => whereIs(rect, some(rect)) === 'here');
    missing = { rects, until: time + 0.4 };
  }
  return [missing.rects, missing.rects.length ? 'missing' : 'nothing'];
}

/** A layer is on screen when 40 pixels of it show, or all of it if it is smaller. */
const some = ({ h }) => Math.min(h, 40);

/** How much of a layer must show before its turn comes. */
function enough({ kind, part, rect }) {
  if (!view.filming || part === parts[0]) return some(rect);
  // In the film the page keeps moving: a piece waits until a good part of it shows, and the slider until all of it does.
  // The page still moves about 70 pixels before the slider starts to open.
  const room = floor() - ceiling();
  return kind === 'handle' ? Math.min(rect.h, room - 70) : clamp(60, room * 0.45, rect.h * 0.6);
}

/** Where a layer is now: 'here' when its turn can come. */
function locate(layer) {
  layer.rect = measure(layer.el, layer);
  if (layer.fixed) return 'here';
  // The handle is about to cross the whole slider: the slider must be over the island, not only its left edge.
  const rect = layer.kind === 'handle' ? measure(layer.el.parentElement) : layer.rect;
  return whereIs(rect, enough(layer));
}

/** Its section has started, and what it sits on or waits for is there. */
const ready = ({ state, part, parent, after }) =>
  state === 'waiting' && started.has(part) && (!parent || parent.shown) && (!after || after.state === 'done');

/** Gives the next layer to the nearest free agent. */
function hire(time) {
  if (time < nextHire) return;
  nextHire = time + PACE;

  const here = [];
  let passed = false;
  for (const layer of layers) {
    if (!ready(layer)) continue;
    if (!layer.el.checkVisibility()) {
      complete(layer);
      continue;
    }
    const where = locate(layer);
    if (where === 'here') here.push(layer);
    // Already scrolled past: it completes on its own, one at a time, and the agents stay on screen.
    if (where === 'above' && !passed) {
      passed = true;
      complete(layer);
    }
    // Still below: it waits for the visitor, so nobody misses it.
  }

  // The biggest first, then down to the details. In the film, before all, what is about to leave the screen.
  const leaving = ({ rect, part }) => view.filming && part !== parts[0] && rect.y < ceiling() + 160;
  const [next] = here.sort((a, b) => leaving(b) - leaving(a) || b.rect.w * b.rect.h - a.rect.w * a.rect.h);
  if (!next) return;
  const free = agents.filter((agent) => !agent.place).length;
  const spare = leaving(next) ? 1 : 4; // some agents always stay free to help with the big ones
  if (free < (next.big ? 3 : spare)) return;
  start(next, next.big ? (free > 5 ? 4 : 3) : 1);
}

function start(layer, hands) {
  const team = nearest(layer.rect).slice(0, hands);
  const [lead, ...helpers] = team;
  // GSAP moves these numbers from 0 to 1, frame() turns them into positions.
  const job = { layer, team, rect: layer.rect, box: createBox(layer), fly: 0, join: 0, w: 0, h: 0, hop: 0 };
  job.leave = () => dismiss(job); // for a fill that goes on alone
  layer.state = 'busy';
  layer.job = job;
  jobs.add(job);

  // Where the box goes on under the top bar, under the island or out of the screen, the agents stay in sight.
  const visible = ({ x, y }) => {
    if (layer.fixed) return { x, y };
    const edge = lowest(x) - 16;
    const beyond = clamp(0, 16, job.rect.y + job.rect.h - edge);
    return { x: Math.min(x, view.x + view.width - 20), y: clamp(ceiling(), edge - beyond, y) };
  };
  const route = flight(lead, () => visible(corner(job.rect, job.w, job.h)));
  lead.place = () => {
    const hand = job.hop ? job.hand?.() : null;
    const at = route(job.fly);
    return hand ? { ...visible(mix(at, hand, job.hop)), beam: hand.beam ?? 0 } : at;
  };
  helpers.forEach((agent, i) => {
    const join = flight(agent, () => {
      const seat = corner(job.rect, ...SEATS[i]);
      return visible({ x: seat.x, y: seat.y + Math.sin(gsap.ticker.time * 5 + i * 2) * 3 });
    });
    agent.place = () => join(job.join);
  });

  const { w, h } = layer.rect;
  job.timeline = gsap
    .timeline({ onComplete: () => finishNow(layer) })
    .to(job, { fly: 1, duration: clamp(0.2, 0.5, distance(lead, layer.rect) / 1800), ease: 'power2.inOut' })
    .to(job, { join: 1, duration: 0.6, ease: 'power2.inOut' }, 0);

  if (layer.kind === 'word') job.timeline.call(show, [job]).add(fills.word(job));
  else
    job.timeline
      .to(job, { w: 1, h: 1, duration: clamp(0.18, 0.55, Math.hypot(w, h) / 1700 + 0.15), ease: 'power2.inOut' })
      .to(job.box.grey, { opacity: 1, duration: 0.08 })
      .call(show, [job], '+=0.05')
      .add(fills[layer.kind](job))
      .to(job.box.el, { opacity: 0, duration: 0.1 });
}

/** The element appears and starts to fill in. What sits on it can start too. */
function show(job) {
  job.begin?.();
  job.layer.el.classList.add('is-built');
  job.layer.shown = job.shown = true;
}

function stop(job) {
  job.timeline.kill();
  job.finish?.();
  job.box.el.remove();
  dismiss(job);
  jobs.delete(job);
}

/** The agents are free for other work. */
function dismiss(job) {
  job.team.forEach(release);
  job.team = [];
}

/** Ends a layer, also when it was cut short or never started. */
function finishNow(layer) {
  if (layer.state === 'done') return;
  if (layer.state === 'busy') stop(layer.job);
  complete(layer);
}

function complete(layer) {
  layer.el.classList.add('is-built');
  layer.shown = true;
  layer.state = 'done';
  built += 1;
  showStatus();
  // "built" reaches an element when everything on it is done too. The replay card waits for it.
  for (let outer = layer; outer; outer = outer.parent)
    if (layers.every(({ state, el }) => state === 'done' || !outer.el.contains(el))) outer.el.dispatchEvent(new Event('built'));
  if (built === total) finale();
}

function createBox({ kind, fixed }) {
  const el = document.createElement('div');
  el.className = `box box--${kind}`;
  el.innerHTML = '<i></i><b></b>'; // the grey fill and the size
  (fixed ? boxes.nav : boxes.page).append(el);
  return { el, grey: el.firstChild, size: el.lastChild };
}

function drawBox({ rect, w, h, layer, box }) {
  if (!w && !h) return; // the agent is still on its way
  const { x, y } = corner(rect, 0, 0);
  const width = rect.w * w;
  const height = rect.h * h;
  const [left, top] = layer.fixed ? [x - view.x, y - view.y] : [x, y];
  box.el.style.transform = `translate(${left}px, ${top}px) rotate(${rect.tilt}rad)`;
  box.el.style.width = `${width}px`;
  box.el.style.height = `${height}px`;
  box.el.style.visibility = 'visible';
  const size = `${Math.round(width)} × ${Math.round(height)}`;
  if (box.size.textContent !== size) box.size.textContent = size;
}

/** Everyone meets in the middle of the screen, the team becomes one agent, and that one turns white. */
function finale() {
  const last = agents[0];
  ending = gsap.timeline();
  agents.forEach((agent, i) => {
    const way = { gone: 0, ring: 1 };
    const angle = (i / agents.length) * Math.PI * 2;
    const route = flight(agent, () => ({
      x: view.x + view.width / 2 + Math.cos(angle) * 58 * way.ring,
      y: view.y + view.height / 2 + Math.sin(angle) * 58 * way.ring,
    }));
    agent.place = () => route(way.gone);
    agent.beam = 0;
    ending
      .to(way, { gone: 1, duration: 0.9, ease: 'power3.inOut' }, i * 0.02)
      .to(way, { ring: 0, duration: 0.25, ease: 'power2.in', onComplete: () => agent !== last && leave(agent) }, 1.5 + i * 0.045);
  });
  ending
    .call(() => {
      live = true;
      for (const el of [last.cursor, last.shadow]) el.style.setProperty('--colour', '#fff');
      showStatus();
    })
    .add(() => ending.add(park(last)), '+=1.3');
}

function leave(agent) {
  removeAgent(agent);
  showStatus();
}

/** The white cursor would look like the visitor's own: it goes to rest in the island, beside the count. */
function park(agent) {
  const icon = island.querySelector('.status__icon');
  const way = { gone: 0 };
  const route = flight(agent, () => {
    const { left, top } = icon.getBoundingClientRect();
    return { x: left + view.x, y: top + view.y };
  });
  agent.place = () => route(way.gone);
  return gsap.to(way, {
    gone: 1,
    duration: 0.8,
    ease: 'power3.inOut',
    onComplete() {
      agent.cursor.hidden = agent.shadow.hidden = true;
      island.classList.add('has-agent');
      gsap.ticker.remove(frame); // the page is finished: nothing left to move
    },
  });
}

function showStatus() {
  const n = agents.length;
  const say = (name, text) => (island.querySelector(`.status__${name}`).innerHTML = text);
  say('agents', t(n === 1 ? 'status.agent' : 'status.agents', { n }));
  say('layers', t('status.layers', { n: built, total }));
  say('state', t(live ? 'status.live' : 'status.building'));
  island.classList.toggle('is-live', live);
  if (!live) island.classList.remove('has-agent');
  island.style.setProperty('--built', total ? built / total : 0);
}
