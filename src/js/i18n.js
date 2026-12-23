import it from './it.js';
import { calm } from './motion.js';

// English is read from the page itself, so every English text exists in one place only.
const en = {
  'page.title': document.title,
  'page.description': document.querySelector('meta[name="description"]').content,
  'projects.found': 'Projects found: {n}',
  'status.agent': '<b>{n}</b> agent',
  'status.agents': '<b>{n}</b> agents',
  'status.layers': '<b>{n}</b> / {total} layers',
  'status.building': 'Building',
  'status.live': 'Live',
  'replay.step1': 'Empty screen',
  'replay.step2': 'Grey boxes',
  'replay.step3': 'Photo cut out',
  'replay.step4': 'Red and orange',
  'replay.step5': 'Online',
};

const texts = [...document.querySelectorAll('[data-i18n]')].map((el) => ({ el, key: el.dataset.i18n }));
const attributes = [...document.querySelectorAll('[data-i18n-attr]')].flatMap((el) =>
  el.dataset.i18nAttr.split(';').map((pair) => {
    const [name, key] = pair.split(':').map((s) => s.trim());
    return { el, name, key };
  }),
);
for (const { el, key } of texts) en[key] ??= el.innerHTML;
for (const { el, name, key } of attributes) en[key] ??= el.getAttribute(name);

const dictionaries = { en, it };
const button = document.querySelector('.lang');
let current = 'en';

const other = () => (current === 'en' ? 'it' : 'en');

/** Text for a key in the current language. `t('projects.found', { n: 2 })` fills in {n}. */
export function t(key, values = {}) {
  const text = dictionaries[current][key] ?? en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

function setLanguage(lang) {
  current = lang;
  document.documentElement.lang = lang;
  document.title = t('page.title');
  document.querySelector('meta[name="description"]').content = t('page.description');
  for (const { el, key } of texts) el.innerHTML = t(key);
  for (const { el, name, key } of attributes) el.setAttribute(name, t(key));
  button.lang = other(); // so screen readers say its name properly
  document.dispatchEvent(new Event('lang:change'));
}

// Storage can be blocked by the browser: the switch must work anyway.
const memory = {
  read() {
    try {
      return localStorage.getItem('lang');
    } catch {
      return null;
    }
  },
  write(lang) {
    try {
      localStorage.setItem('lang', lang);
    } catch {
      /* the choice simply is not remembered */
    }
  },
};

/** Priority: ?lang=it in the address, then the last choice, then English. */
export function initLanguage() {
  if (calm) document.querySelector('.nav__end').prepend(button); // no agents, no island: it moves to the top bar

  const wanted = new URLSearchParams(location.search).get('lang') ?? memory.read();
  if (wanted !== current && Object.hasOwn(dictionaries, wanted)) setLanguage(wanted);

  button.addEventListener('click', () => {
    setLanguage(other());
    memory.write(current);
    // Keep the address in step, so a copied link opens in the language on screen.
    const url = new URL(location.href);
    if (current === 'en') url.searchParams.delete('lang');
    else url.searchParams.set('lang', current);
    history.replaceState(null, '', url);
  });
}
