// Tornerie Valbrenta rebuilt in HTML: home page, quote form and confirmation, as in the real site.

const logo =
  '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="18" cy="18" r="6" fill="currentColor"/><path d="M18 2v6M18 28v6M2 18h6M28 18h6" stroke="currentColor" stroke-width="3"/></svg>';

// A turned steel shaft: three diameters, a groove and a thread.
const shaft = `
  <svg class="shop__shaft" viewBox="0 0 220 120" aria-hidden="true">
    <defs><linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3d5163"/><stop offset=".28" stop-color="#b9c6d1"/><stop offset=".45" stop-color="#7d90a1"/><stop offset="1" stop-color="#22323f"/>
    </linearGradient></defs>
    <g fill="url(#steel)">
      <rect x="0" y="38" width="46" height="44" rx="2"/><rect x="46" y="14" width="66" height="92" rx="3"/>
      <rect x="112" y="46" width="8" height="28"/><rect x="120" y="28" width="38" height="64" rx="2"/><rect x="158" y="40" width="58" height="40" rx="3"/>
    </g>
    <path d="M164 40l5 40M172 40l5 40M180 40l5 40M188 40l5 40M196 40l5 40M204 40l5 40" stroke="#1b2a37" stroke-width="2.4" opacity=".75"/>
    <path d="M-6 60h236" stroke="#f3b48f" stroke-width="1" stroke-dasharray="12 4 3 4" opacity=".8"/>
  </svg>`;

const field = (label, value, wide = '') =>
  `<span class="shop__field ${wide}"><small>${label}</small><span>${value}</span></span>`;

/** Same format as the real site: PV-date-four characters, without 0, O, 1 and I. */
function requestCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('');
  const random = Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  return `PV-${date}-${random}`;
}

export function siteCard(root) {
  root.innerHTML = `
    <div class="shop" lang="it" data-view="home">
      <div class="shop__nav">
        <button type="button" class="shop__logo" data-go="home">${logo}<span>Tornerie <b>Valbrenta</b></span></button>
        <button type="button" class="shop__cta" data-go="form">Richiedi un preventivo</button>
      </div>

      <div class="shop__view shop__home">
        ${shaft}
        <small>Meccanica di precisione · dal 1994</small>
        <strong>Tornitura, fresatura e rettifica su disegno</strong>
        <button type="button" class="shop__cta" data-go="form">Inviaci un disegno</button>
      </div>

      <div class="shop__view shop__form">
        <strong>Richiedi un preventivo</strong>
        ${field('Azienda *', 'Officina Esempio S.r.l.')}
        ${field('Lavorazione', 'Tornitura')}
        ${field('Materiale', 'AISI 316')}
        ${field('Quantità', '500 pezzi/anno')}
        ${field('Disegni tecnici', 'perno-inox-rev2.pdf <em>0,1 MB</em>', 'shop__file')}
        <button type="button" class="shop__cta" data-send>Invia la richiesta</button>
      </div>

      <div class="shop__view shop__done" role="status"></div>
    </div>`;

  const shop = root.firstElementChild;
  const send = shop.querySelector('[data-send]');
  let timer;

  const show = (view) => {
    clearTimeout(timer);
    shop.dataset.view = view;
    shop.classList.remove('is-sending');
    send.disabled = false;
  };

  shop.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button !== send) {
      show(button.dataset.go);
      if (button.dataset.go === 'form') send.focus({ preventScroll: true });
      return;
    }
    // The bar under the file name takes 0.9 s to fill (see .is-sending in screens.css).
    shop.classList.add('is-sending');
    send.disabled = true;
    timer = setTimeout(() => {
      shop.querySelector('.shop__done').innerHTML = `
        <div>
          <strong>Richiesta ricevuta</strong>
          <p>Il codice della vostra richiesta è <b>${requestCode()}</b>.</p>
          <button type="button" data-go="home">Torna alla pagina iniziale</button>
        </div>`;
      show('done');
    }, 950);
  });
}
