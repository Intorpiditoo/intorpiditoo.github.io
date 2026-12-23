// The cursors: how they look, how they move and where they wait. build.js gives them work.

import { gsap } from 'gsap';
import { distance, mix, stage, under, view } from './geometry.js';

const { clamp, random } = gsap.utils;

const COLOURS = ['#FFA94D', '#3BD9EC', '#A98BFF', '#FF7EB3', '#5EE6B0', '#FFD43B', '#FF8A80', '#7AA8FF'];
const SHAPE = '<svg viewBox="0 0 30 32"><path d="M3 3v24.500l6.900-6.100h13.300z" /></svg><b></b>'; // the arrow and the I-beam

/** Everyone. With `place` an agent is at work and goes where that function says, without it drifts to its `spot`. */
export const agents = [];

let cursors;
let trails;

/** A layer above the page that never catches the mouse. */
export function overlay(name) {
  const el = document.createElement('div');
  el.className = `overlay overlay--${name}`;
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  return el;
}

export function initAgents() {
  trails = overlay('trails');
  cursors = overlay('agents');
}

function draw(parent, colour) {
  const el = document.createElement('i');
  el.className = 'agent';
  el.style.setProperty('--colour', colour);
  el.innerHTML = SHAPE;
  parent.append(el);
  return el;
}

/** New agents fly in from all around the screen. */
export function addAgents(count) {
  for (let i = 0; i < count; i++) {
    const n = agents.length;
    const angle = n * 2.4; // the golden angle: never two from the same side in a row
    const x = view.x + view.width * (0.5 + 0.6 * Math.cos(angle));
    const y = view.y + view.height * (0.5 + 0.6 * Math.sin(angle));
    const colour = COLOURS[n % COLOURS.length];
    agents.push({
      x,
      y,
      vx: 0,
      vy: 0,
      trail: { x, y },
      beam: 0, // height of the I-beam, 0 for the arrow
      seed: random(0, 6),
      place: null,
      spot: null,
      until: 0,
      cursor: draw(cursors, colour),
      shadow: draw(trails, colour),
    });
  }
}

export function removeAgent(agent) {
  agents.splice(agents.indexOf(agent), 1);
  agent.cursor.remove();
  agent.shadow.remove();
}

/** Free agents, the nearest to a point first. */
export const nearest = (point) =>
  agents.filter((agent) => !agent.place).sort((a, b) => distance(a, point) - distance(b, point));

/** A flight on a slight curve, from where the agent is now. The goal can move meanwhile. */
export function flight(agent, goal) {
  const from = { x: agent.x, y: agent.y };
  // The curve always leans towards the middle of the screen, so nobody flies out of it.
  const { x, y } = goal();
  const middleX = view.x + view.width / 2 - (from.x + x) / 2;
  const middleY = view.y + view.height / 2 - (from.y + y) / 2;
  const bend = random(0.03, 0.16) * Math.sign((x - from.x) * middleY - (y - from.y) * middleX);
  return (progress) => {
    const to = goal();
    const side = Math.sin(progress * Math.PI) * bend;
    const at = mix(from, to, progress);
    return { x: at.x - (to.y - from.y) * side, y: at.y + (to.x - from.x) * side };
  };
}

export function release(agent) {
  agent.place = null;
  agent.spot = null;
  agent.beam = 0;
  agent.vx = agent.vy = 0;
}

/**
 * Free agents choose where to wait: beside one of the `places`, or along the bottom of the screen when there are none.
 * They choose again when the work moves on, or when the page scrolls their spot away.
 */
export function chooseSpots(time, places, mood) {
  const { left, right, top, bottom } = stage();
  const inside = ({ x, y }) => x >= left && x <= right && y >= top && y <= bottom;
  const reach = 60 + 120 / places.length; // the fewer the places, the wider the crowd around them
  let chosen = 0;

  for (const agent of agents) {
    if (agent.place) continue;
    if (agent.mood !== mood) {
      agent.mood = mood;
      agent.until = Math.min(agent.until, time + random(0, 0.5)); // not all together
    }
    const behind = !inside(agent.spot ?? agent); // the page has scrolled on without it
    if (agent.spot && !behind && time < agent.until) continue;
    // Looking under every spot takes time: one agent in each frame, up to three when the page leaves them behind.
    if (chosen >= (behind ? 3 : 1)) continue;
    chosen++;

    let best = -Infinity;
    for (let i = 0; i < 12; i++) {
      const spot = places.length ? beside(random(places), reach) : { x: random(left, right), y: random(bottom - 120, bottom) };
      spot.x = clamp(left, right, spot.x);
      spot.y = clamp(top, bottom, spot.y);
      // The best spot has room around it and covers nothing to read. An empty surface is almost free.
      const room = Math.min(120, ...agents.map((other) => (other === agent || !other.spot ? 120 : distance(other.spot, spot))));
      if (room <= best) continue;
      const covers = under({ x: spot.x + 12, y: spot.y + 14 })?.closest('.is-built');
      const score = room - (!covers ? 0 : covers.dataset.build === 'box' ? 30 : 200);
      if (score > best) {
        best = score;
        agent.spot = spot;
      }
    }
    agent.until = time + (places.length ? random(1.4, 3) : random(5, 9));
  }
}

/** A point just outside a frame, on any side. */
function beside({ x, y, w, h }, reach) {
  const gap = random(16, reach);
  const along = (start, size) => start + random(-gap, size + gap);
  return random([
    { x: x - gap - 24, y: along(y, h) },
    { x: x + w + gap, y: along(y, h) },
    { x: along(x, w), y: y - gap - 28 },
    { x: along(x, w), y: y + h + gap },
  ]);
}

/** Moves everyone by one frame. */
export function moveAgents(time, seconds) {
  for (const agent of agents) {
    if (agent.place) Object.assign(agent, agent.place());
    else drift(agent, time, seconds);

    const { x, y, trail, cursor, shadow, beam } = agent;
    const follow = 1 - Math.exp(-seconds * 13);
    trail.x += (x - trail.x) * follow;
    trail.y += (y - trail.y) * follow;
    cursor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    shadow.style.transform = `translate(${trail.x.toFixed(1)}px, ${trail.y.toFixed(1)}px)`;

    if (agent.drawnBeam !== beam) {
      agent.drawnBeam = beam;
      for (const el of [cursor, shadow]) {
        el.classList.toggle('is-typing', beam > 0);
        if (beam) el.style.setProperty('--beam', `${beam.toFixed(1)}px`);
      }
    }
  }
}

/** A soft spring towards the spot, which sways a little so that nobody stands still. */
function drift(agent, time, seconds) {
  if (!agent.spot) return;
  const goalX = agent.spot.x + Math.cos(time * 1.1 + agent.seed) * 6;
  const goalY = agent.spot.y + Math.sin(time * 1.6 + agent.seed) * 8;
  agent.vx += ((goalX - agent.x) * 18 - agent.vx * 8.4) * seconds;
  agent.vy += ((goalY - agent.y) * 18 - agent.vy * 8.4) * seconds;
  agent.x += agent.vx * seconds;
  agent.y += agent.vy * seconds;
}
