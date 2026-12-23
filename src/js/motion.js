import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

/** True when the visitor asked their system for less motion: the page then stays still. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initMotion() {
  smoothScroll();
  topBar();
  if (!calm) heroDepth();
}

let lenis;

/** Straight to a height of the page, without scrolling through it. */
export const jumpTo = (y) => lenis.scrollTo(y, { immediate: true, force: true });

/** How far the page can scroll. */
export const pageEnd = () => lenis.limit;

function smoothScroll() {
  lenis = new Lenis({ anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(150, 33); // after a stall the build goes on from where it was, it does not jump ahead

  // Filters, journey rows and the language switch change the page height: measure again.
  let timer;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => ScrollTrigger.refresh(), 200);
  }).observe(document.body);
}

function topBar() {
  const nav = document.querySelector('.nav');
  ScrollTrigger.create({
    start: 8,
    end: 1e6, // further than any page: 'max' would switch it off at the very bottom
    onToggle: ({ isActive }) => nav.classList.toggle('is-stuck', isActive),
  });
  for (const link of nav.querySelectorAll('.nav__links a'))
    ScrollTrigger.create({
      trigger: link.hash,
      start: 'top 45%',
      end: 'bottom 45%',
      onToggle: ({ isActive }) =>
        isActive ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'),
    });
}

/** The word, the portrait and the text move at different speeds, so the portrait stands in front. */
function heroDepth() {
  const hero = document.querySelector('.hero');
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    })
    .to('.hero__word', { y: () => hero.offsetHeight * 0.32 }, 0)
    .to('.hero__me', { y: () => hero.offsetHeight * 0.1 }, 0);

  if (!matchMedia('(hover: hover)').matches) return;
  const wordX = gsap.quickTo('.hero__word', 'x', { duration: 1, ease: 'power3' });
  const meX = gsap.quickTo('.hero__me', 'x', { duration: 1, ease: 'power3' });
  hero.addEventListener('pointermove', ({ clientX }) => {
    const side = clientX / innerWidth - 0.5; // -0.5 at the left edge, 0.5 at the right
    wordX(side * 10);
    meX(side * -22);
  });
}
