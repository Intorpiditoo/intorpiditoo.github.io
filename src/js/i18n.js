import it from './it.js';

// English is read from the page itself, so every English text exists in one place only.
const en = {
  'page.title': document.title,
  'page.description': document.querySelector('meta[name="description"]').content,
  'projects.found': 'Projects found: {n}',
  'status.agent': '{n} agent',
  'status.agents': '{n} agents',
  'status.layers': '{n} / {total} layers',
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
let current = 'en';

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
  for (const button of document.querySelectorAll('[data-lang]'))
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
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
  const wanted = new URLSearchParams(location.search).get('lang') ?? memory.read();
  if (wanted !== current && Object.hasOwn(dictionaries, wanted)) setLanguage(wanted);

  for (const button of document.querySelectorAll('[data-lang]'))
    button.addEventListener('click', () => {
      const { lang } = button.dataset;
      setLanguage(lang);
      memory.write(lang);
      // Keep the address in step, so a copied link opens in the language on screen.
      const url = new URL(location.href);
      if (lang === 'en') url.searchParams.delete('lang');
      else url.searchParams.set('lang', lang);
      history.replaceState(null, '', url);
    });
}
