import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

/** True when the visitor asked their system for less motion: the page then stays still. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Options for "play once, when this comes into view". */
export const onEnter = (trigger, start = 'top 80%') => ({ scrollTrigger: { trigger, start, once: true } });

export function initMotion() {
  smoothScroll();
  topBar();
  if (calm) {
    document.querySelector('.hero').classList.add('is-ready');
    return;
  }
  heroEntrance();
  heroDepth();
  reveals();
}

function smoothScroll() {
  const lenis = new Lenis({ anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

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

async function heroEntrance() {
  // Wait for the fonts, or the big word would change shape mid-animation. Never more than 1.5 s.
  const fonts = ['800 100px "Archivo Variable"', '18px "Instrument Sans Variable"', '40px "Caveat Brush"'];
  await Promise.race([
    Promise.all(fonts.map((font) => document.fonts.load(font))),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);

  document.querySelector('.hero').classList.add('is-ready');
  gsap
    .timeline({ defaults: { ease: 'power4.out', duration: 1.1 } })
    .from('.hero__word span', { yPercent: 105, stagger: 0.05 })
    .from('.hero__me', { yPercent: 100, duration: 1.4 }, 0.25) // solid all the way: a fade would show the letters through it
    .from('.hero__left > *, .hero__right > .hero__line, .numbers li', { y: 34, autoAlpha: 0, stagger: 0.06, duration: 0.9 }, 0.75);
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

function reveals() {
  for (const title of document.querySelectorAll('.section .title'))
    gsap.from(title.querySelectorAll('.line > span'), {
      yPercent: 105,
      duration: 1,
      ease: 'power4.out',
      stagger: 0.09,
      ...onEnter(title, 'top 88%'),
    });

  gsap.from('.card', {
    y: 80,
    autoAlpha: 0,
    duration: 1,
    ease: 'power3.out',
    stagger: 0.12,
    clearProps: 'all',
    ...onEnter('.cards', 'top 85%'),
  });

  gsap.from('.quote', {
    y: 90,
    rotation: 16,
    autoAlpha: 0,
    duration: 1.2,
    ease: 'back.out(1.6)',
    clearProps: 'all',
    ...onEnter('.quote', 'top 85%'),
  });

  for (const list of ['.jobs', '.rows'])
    gsap.from(`${list} > *`, {
      y: 40,
      autoAlpha: 0,
      duration: 0.8,
      ease: 'power3.out',
      stagger: 0.07,
      clearProps: 'all',
      ...onEnter(list, 'top 85%'),
    });

  const steps = [...document.querySelectorAll('.steps li')];
  gsap.fromTo(
    '.steps',
    { '--done': 0 },
    {
      '--done': 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.steps',
        start: 'top 85%',
        end: 'top 45%',
        scrub: 0.4,
        onUpdate: ({ progress }) =>
          steps.forEach((step, i) => step.classList.toggle('is-next', progress <= i / steps.length)),
      },
    },
  );
}
