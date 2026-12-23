// How each kind of layer fills in. When a fill starts the element is already in place, under the grey of its box:
// every fill lifts the grey its own way. It returns a GSAP animation and can add to the job:
//   begin()   runs in the very moment the element appears
//   look()    reads positions, once per frame
//   hand()    where the agent works, when it is not at the corner of the box
//   finish()  leaves everything in order, also when the job is cut short

import { gsap } from 'gsap';
import { openSlider } from './compare.js';
import { corner, view } from './geometry.js';

const { clamp, shuffle } = gsap.utils;

export const fills = {
  /** Typed letter by letter, with the agent as the caret. */
  text(job) {
    const { el } = job.layer;
    const typing = el.placeholder ? typePlaceholder(el) : typeLetters(el);
    let caret = null;
    job.typed = 0;
    job.begin = () => typing.show(0);
    job.look = () => (caret = typing.caret() ?? caret);
    job.hand = () => caret && { ...caret, beam: Math.min(caret.beam, job.rect.h + 8) };
    job.finish = typing.finish;
    return gsap
      .timeline()
      .to(job.box.grey, { opacity: 0, duration: 0.2 })
      .to(job, { hop: 1, duration: 0.12, ease: 'power2.inOut' }, 0)
      .to(job, {
        typed: 1,
        duration: clamp(0.18, 1.7, typing.length * 0.013),
        ease: 'none',
        onUpdate: () => typing.show(job.typed),
      });
  },

  /** Counts up from zero. */
  number(job) {
    const { el } = job.layer;
    const text = el.textContent;
    const count = { n: 0 };
    const write = () => {
      const now = String(Math.round(count.n)).padStart(text.length, '0');
      if (el.textContent !== now) el.textContent = now;
    };
    job.begin = write;
    job.finish = () => (el.textContent = text);
    return gsap
      .timeline()
      .to(job.box.grey, { opacity: 0, duration: 0.2 })
      .to(count, { n: Number(text), duration: 0.3 + Number(text) * 0.08, ease: 'none', onUpdate: write }, 0);
  },

  /** Fades in out of the grey: the bigger, the slower. */
  picture: (job) => gsap.to(job.box.grey, { opacity: 0, duration: clamp(0.22, 0.75, Math.sqrt(job.rect.w * job.rect.h) / 600) }),

  /** A surface with other layers on it. */
  box: (job) => gsap.to(job.box.grey, { opacity: 0, duration: job.layer.big ? 0.35 : 0.18 }),

  /** PORTFOLIO: a sign still switched off comes down with the agent on the edge, then it flickers on (.is-coming in build.css). */
  word(job) {
    const { el } = job.layer;
    const letters = [...el.children];
    const curtain = document.createElement('div');
    curtain.className = 'curtain';
    curtain.innerHTML = '<i></i>'; // the hem, shorter and shorter on the way down
    const slide = () => {
      curtain.style.transform = `translateY(${job.h * 100}%)`;
      curtain.firstChild.style.transform = `scaleY(${1 - job.h})`;
    };
    job.ride = 0;
    job.begin = () => {
      job.hop = 1;
      slide();
      el.classList.add('is-coming');
      el.append(curtain);
    };
    job.hand = () => corner(job.rect, job.ride, job.h);
    job.finish = () => {
      el.classList.remove('is-coming');
      curtain.remove();
      gsap.set([el, ...letters], { clearProps: 'opacity' });
    };
    // The light goes up and down in curves, never in jumps. And never more than three flashes in a second:
    // a big red word that flashes faster can trigger seizures.
    const light = (opacity, duration) => ({ opacity, duration, ease: 'sine.inOut' });
    return gsap
      .timeline()
      .to(job, { w: 1, duration: 0.5, ease: 'power3.out' })
      .to(job, { h: 1, duration: 1.4, ease: 'sine.inOut', onUpdate: slide }, 0.1)
      .to(job, { ride: 1, duration: 1.5, ease: 'sine.inOut' }, 0)
      .to(job.box.el, { opacity: 0, duration: 0.3, ease: 'sine.inOut' }, 1.4)
      .call(job.leave, null, 1.5)
      .to(el, { keyframes: [light(0.85, 0.14), light(0.4, 0.16), light(1, 0.16), light(0.6, 0.2), light(1, 0.45)] }, 1.35)
      .to(shuffle(letters).slice(0, 3), { keyframes: [light(0.2, 0.18), light(1, 0.34)], stagger: 0.09 }, '-=0.15');
  },

  /** The line of the five steps, drawn from left to right. Each dot lights up as the agent passes. */
  line(job) {
    const { el } = job.layer;
    const steps = [...el.children];
    const state = { done: 0 };
    const paint = () => {
      el.style.setProperty('--done', state.done);
      steps.forEach((step, i) => step.classList.toggle('is-next', state.done <= i / steps.length));
    };
    job.begin = paint;
    job.hand = () => corner(job.rect, state.done, 8 / job.rect.h);
    job.finish = () => {
      state.done = 1;
      paint();
      el.style.removeProperty('--done');
    };
    return gsap
      .timeline()
      .to(job.box.grey, { opacity: 0, duration: 0.2 })
      .to(job, { hop: 1, duration: 0.2, ease: 'power2.inOut' }, 0)
      .to(state, { done: 1, duration: 1.4, ease: 'power1.inOut', onUpdate: paint });
  },

  /** The handle of the slider: the agent drags it from the draft to the finished screen. */
  handle(job) {
    job.hand = () => corner(job.rect, 0.5, 0.5);
    return gsap
      .timeline()
      .to(job.box.grey, { opacity: 0, duration: 0.2 })
      .to(job, { hop: 1, duration: 0.3, ease: 'power2.inOut' }, 0)
      .to(job.box.el, { opacity: 0, duration: 0.2 }, 0.2) // the red line must be clear while it moves
      .add(openSlider(), 0.3);
  },
};

/* The letters still to type are in the page from the start, only transparent (::highlight in build.css).
   So nothing moves while typing, and screen readers always find the whole text.
   Where the browser has no highlights, the text simply shows up at once. */
const untyped = 'Highlight' in window ? new Highlight() : null;
if (untyped) CSS.highlights.set('untyped', untyped);

function typeLetters(el) {
  const rest = document.createRange(); // from the caret to the end
  const last = document.createRange(); // the letter just typed
  let nodes = [];
  let shown = 0;

  const read = () => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
  };
  const locate = (n) => {
    for (const node of nodes) {
      if (n < node.length) return [node, n];
      n -= node.length;
    }
    return [nodes.at(-1), nodes.at(-1).length];
  };
  read();

  return {
    length: el.textContent.length,
    show(progress) {
      if (!nodes[0].isConnected) read(); // the language changed meanwhile
      shown = Math.floor(progress * el.textContent.length);
      rest.selectNodeContents(el);
      rest.setStart(...locate(shown));
      untyped?.add(rest);
    },
    caret() {
      if (!nodes[0].isConnected) read();
      const [node, i] = locate(Math.max(shown - 1, 0));
      last.setStart(node, i);
      last.setEnd(node, Math.min(i + 1, node.length));
      const { left, right, top, height } = last.getBoundingClientRect();
      if (!height) return null; // a space at the end of a line has no size
      return { x: (shown ? right : left) + view.x, y: top + height / 2 + view.y, beam: height };
    },
    finish: () => untyped?.delete(rest),
  };
}

function typePlaceholder(input) {
  const pen = document.createElement('canvas').getContext('2d');
  let text = input.placeholder;
  let shown = text;
  return {
    length: text.length,
    show(progress) {
      if (input.placeholder !== shown) text = input.placeholder; // the language changed meanwhile
      shown = text.slice(0, Math.floor(progress * text.length));
      input.placeholder = shown;
    },
    caret() {
      const { left, top, height } = input.getBoundingClientRect();
      pen.font = getComputedStyle(input).font;
      return { x: left + pen.measureText(shown).width + view.x, y: top + height / 2 + view.y, beam: height };
    },
    finish: () => (input.placeholder = text),
  };
}
