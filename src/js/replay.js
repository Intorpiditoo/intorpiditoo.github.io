import { gsap } from 'gsap';
import { t } from './i18n.js';

/** "Built live": the hero of this page, built again in five steps inside a small screen. */
export function initReplay() {
  const card = document.querySelector('.replay');
  const all = (selector) => card.querySelectorAll(selector);
  const caption = card.querySelector('.replay__step');
  const bar = card.querySelector('.replay__bar i');

  let key = 'replay.done';
  const say = (next) => () => {
    key = next;
    caption.style.minHeight = '';
    caption.textContent = t('replay.done');
    if (key === 'replay.done') return;
    // The last caption is the longest, three lines on a phone: the others keep its room, so the page does not jump.
    caption.style.minHeight = `${caption.offsetHeight}px`;
    caption.textContent = t(key);
  };
  document.addEventListener('lang:change', () => say(key)());

  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'power3.out', duration: 0.7 } });
  timeline
    .call(say('replay.step1'), null, 0)
    .set(all('.mini > :not(.mini__box)'), { autoAlpha: 0 }, 0)
    .set(all('.mini__box'), { autoAlpha: 0 }, 0)

    .call(say('replay.step2'), null, 0.8)
    .fromTo(
      all('.mini__box'),
      { autoAlpha: 0, scaleX: 0, transformOrigin: '0 50%' },
      { autoAlpha: 1, scaleX: 1, duration: 0.5, stagger: 0.14, immediateRender: false },
      0.8,
    )

    .call(say('replay.step3'), null, 2.2)
    .to(all('.mini__box--photo'), { autoAlpha: 0 }, 2.2)
    .fromTo(
      all('.mini__photo'),
      { clipPath: 'inset(100% 0% 0% 0%)', yPercent: 10 },
      { clipPath: 'inset(0% 0% 0% 0%)', yPercent: 0, duration: 1.1, immediateRender: false },
      2.2,
    )
    .set(all('.mini__photo'), { autoAlpha: 1 }, 2.21)

    .call(say('replay.step4'), null, 3.5)
    .to(all('.mini__box:not(.mini__box--photo)'), { autoAlpha: 0, duration: 0.4, stagger: 0.12 }, 3.5)
    .set(all('.mini__word'), { autoAlpha: 1 }, 3.6)
    .fromTo(all('.mini__word i'), { yPercent: 105 }, { yPercent: 0, stagger: 0.05, immediateRender: false }, 3.6)
    .fromTo(
      all('.mini__left, .mini__right, .mini__nav'),
      { autoAlpha: 0, y: 14 },
      { autoAlpha: 1, y: 0, stagger: 0.15, immediateRender: false },
      4,
    )

    .call(say('replay.step5'), null, 5.1)
    .fromTo(card, { borderColor: '#ff5b1f' }, { borderColor: 'rgba(242,241,238,0.13)', duration: 1.2, immediateRender: false }, 5.1)
    .call(say('replay.done'), null, 6.3)
    .eventCallback('onUpdate', () => gsap.set(bar, { scaleX: timeline.progress() }));

  card.querySelector('.replay__button').addEventListener('click', () => timeline.restart());

  // The live build puts the card up with the finished screen on it, and the replay starts when the card is complete.
  document.addEventListener('build:reset', () => {
    timeline.pause().progress(1);
    gsap.set(bar, { scaleX: 0 });
  });
  card.addEventListener('built', () => timeline.restart());
}
