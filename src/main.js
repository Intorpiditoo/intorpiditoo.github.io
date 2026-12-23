import { initBuild } from './js/build.js';
import { initCompare } from './js/compare.js';
import { initFilm } from './js/film.js';
import { initLanguage } from './js/i18n.js';
import { initMotion } from './js/motion.js';
import { initProjects } from './js/projects.js';
import { initReplay } from './js/replay.js';
import { apiCard } from './screens/api.js';
import { posCard, posFull } from './screens/pos.js';
import { siteCard } from './screens/site.js';

const screens = { pos: posCard, 'pos-full': posFull, site: siteCard, api: apiCard };
for (const root of document.querySelectorAll('[data-screen]')) screens[root.dataset.screen](root);

initLanguage();
initProjects();
initCompare();
initReplay();
initMotion();
initBuild();
initFilm();
