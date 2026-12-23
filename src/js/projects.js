import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { t } from './i18n.js';
import { calm } from './motion.js';

gsap.registerPlugin(Flip);

/** Lowercase and without accents, so "citta" finds "città". */
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Filter tabs and search box. They work together: "Backend" + "docker". */
export function initProjects() {
  const grid = document.querySelector('.cards');
  const cards = [...grid.querySelectorAll('.card')];
  const tabs = [...document.querySelectorAll('[data-filter]')];
  const search = document.querySelector('.search input');
  const empty = document.querySelector('.cards__empty');
  let filter = 'all';

  const matches = (card) => {
    const text = plain(`${card.querySelector('.card__body').textContent} ${card.dataset.keywords}`);
    const words = plain(search.value).split(/\s+/);
    return (filter === 'all' || card.dataset.type === filter) && words.every((word) => text.includes(word));
  };

  const update = () => {
    const found = cards.filter(matches);
    if (cards.every((card) => card.hidden !== found.includes(card))) return; // same cards as before

    // Stop the last filter animation first, or the cards would stay half visible.
    gsap.killTweensOf(cards);
    gsap.set(cards, { clearProps: 'all' });
    const before = Flip.getState(cards);
    // Keep the height, so the page below does not jump.
    grid.style.minHeight = found.length < cards.length ? `${grid.offsetHeight}px` : '';

    for (const card of cards) card.hidden = !found.includes(card);
    empty.hidden = found.length > 0;
    document.querySelector('[data-results]').textContent = t('projects.found', { n: found.length });

    if (calm) return;
    Flip.from(before, {
      duration: 0.55,
      ease: 'power3.inOut',
      absolute: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.94 }, { autoAlpha: 1, scale: 1, duration: 0.45, clearProps: 'all' }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.94, duration: 0.25 }),
    });
  };

  const select = (value) => {
    filter = value;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.filter === value));
    update();
  };

  for (const tab of tabs) tab.addEventListener('click', () => select(tab.dataset.filter));
  search.addEventListener('input', update);
  empty.querySelector('[data-reset]').addEventListener('click', () => {
    search.value = '';
    select('all');
    search.focus({ preventScroll: true });
  });
}
