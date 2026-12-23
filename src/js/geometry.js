// Where things are. Everything is in page coordinates, so agents and boxes scroll with the page.

const TOP_BAR = 72;
const ISLAND = 60; // --island in build.css
const HALF_ISLAND = 240; // half of its width

/** What is on screen. Read once per frame, before anything moves. `filming` comes from film.js. */
export const view = { x: 0, y: 0, width: 0, height: 0, atEnd: false, filming: false };

export function readView() {
  view.x = scrollX;
  view.y = scrollY;
  view.width = document.documentElement.clientWidth;
  view.height = innerHeight;
  view.atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
}

/** The two heights, in page coordinates, between which the page is free: under the top bar, over the island. */
export const ceiling = () => view.y + TOP_BAR;
export const floor = () => view.y + view.height - ISLAND;

/** How far from the island something is, sideways. Below 0 the island is in front of it. */
const beside = (left, right = left) => Math.max(left - view.x - view.width / 2, view.x + view.width / 2 - right) - HALF_ISLAND;

/** The lowest an agent can go at a given x: down to the edge of the window, or on top of the island and just beside it. */
export const lowest = (x) => floor() + ISLAND * Math.min(1, Math.max(0, (beside(x) - 30) / 90));

/** The part of the screen where free agents wait. */
export const stage = () => ({
  left: view.x + 14,
  right: view.x + view.width - 46,
  top: ceiling() + 10,
  bottom: floor() - 44,
});

/** Is it above, below or here, on the screen? With `margin` it must show at least that much at the bottom. */
export function whereIs({ x, y, w, h }, margin = 0) {
  if (y + h < ceiling()) return 'above';
  const bottom = beside(x, x + w) < 0 ? floor() : view.y + view.height;
  if (y > bottom - margin && !view.atEnd) return 'below'; // at the end of the page nothing else can come up
  return 'here';
}

/** The element under a point of the page. In the film the shield covers everything: look below it. */
export function under({ x, y }) {
  const point = [x - view.x, y - view.y];
  return view.filming ? document.elementsFromPoint(...point)[1] : document.elementFromPoint(...point);
}

export const mix = (a, b, p) => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p });
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Total tilt of an element, in radians: the quote card and what is on it. */
export function tiltOf(el) {
  let degrees = 0;
  for (let node = el; node; node = node.parentElement) degrees += parseFloat(getComputedStyle(node).rotate) || 0;
  return (degrees * Math.PI) / 180;
}

const letters = document.createRange();

/** The frame around an element. With `hug` it follows the letters, not the full width of the line. */
export function measure(el, { hug = false, tilt = 0 } = {}) {
  let { left, top, right, bottom } = el.getBoundingClientRect();
  if (hug) {
    letters.selectNodeContents(el);
    const text = letters.getBoundingClientRect();
    left = Math.max(left, text.left);
    top = Math.max(top, text.top);
    right = Math.min(right, text.right);
    bottom = Math.min(bottom, text.bottom);
  }
  let w = right - left;
  let h = bottom - top;
  if (tilt) {
    // The browser gives the upright frame around a tilted card: go back to the card itself.
    const cos = Math.cos(tilt);
    const sin = Math.abs(Math.sin(tilt));
    const both = Math.cos(2 * tilt);
    [w, h] = [(w * cos - h * sin) / both, (h * cos - w * sin) / both];
  }
  return { x: (left + right - w) / 2 + view.x, y: (top + bottom - h) / 2 + view.y, w, h, tilt };
}

/** A point of a frame: (0, 0) is its top left corner, (1, 1) the bottom right one. */
export function corner({ x, y, w, h, tilt }, u, v) {
  const dx = (u - 0.5) * w;
  const dy = (v - 0.5) * h;
  return {
    x: x + w / 2 + dx * Math.cos(tilt) - dy * Math.sin(tilt),
    y: y + h / 2 + dx * Math.sin(tilt) + dy * Math.cos(tilt),
  };
}
