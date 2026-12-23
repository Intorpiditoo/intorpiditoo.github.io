import { drawing } from './drawings.js';

// POS Mercatino rebuilt in HTML with the app's own catalogue, prices and colours.
// `posCard` is the small one you can tap. `posFull` is the whole sale screen, used by the slider.

const CATEGORIES = {
  dolci: ['Dolci', '#b45309'],
  bevande: ['Bevande calde', '#b91c1c'],
  addobbi: ['Addobbi', '#15803d'],
  artigianato: ['Artigianato', '#1d4ed8'],
  lotteria: ['Lotteria', '#7c3aed'],
};

// drawing: [name, price in cents, category]. The order is the one in the app.
const PRODUCTS = {
  panettone: ['Panettone artigianale', 1800, 'dolci'],
  pandoro: ['Pandoro', 1500, 'dolci'],
  omino: ['Biscotti di pan di zenzero', 500, 'dolci'],
  torrone: ['Torrone morbido', 600, 'dolci'],
  cantucci: ['Cantucci (sacchetto)', 450, 'dolci'],
  brule: ['Vin brulè', 300, 'bevande'],
  cioccolata: ['Cioccolata calda', 350, 'bevande'],
  te: ['Tè speziato', 250, 'bevande'],
  pallina: ['Pallina in vetro dipinta', 800, 'addobbi'],
  ghirlanda: ['Ghirlanda per la porta', 2500, 'addobbi'],
  stella: ['Stella in feltro', 600, 'addobbi'],
  candela: ['Candela profumata', 900, 'addobbi'],
  presepe: ['Presepe in legno', 4500, 'artigianato'],
  sciarpa: ['Sciarpa fatta a mano', 2000, 'artigianato'],
  calendario: ["Calendario dell'Avvento", 1200, 'artigianato'],
  biglietto: ['Biglietto lotteria', 200, 'lotteria'],
};

const ICONS = {
  sale: 'M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21 8H6.2M9 21h.01M18 21h.01',
  catalog: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 3',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  check: 'M20 6 9 17l-5-5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
};

const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}" /></svg>`;

const logo = `<svg class="till__logo" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#007a5a"/><g transform="translate(9.4 8.6) scale(.942)"><path d="M24 4l6 13 14 1.5-10.5 9.5 3 14L24 35l-12.5 7 3-14L4 18.5 18 17z" fill="#fff"/><path d="M24 4v31l-12.5 7 3-14L4 18.5 18 17z" fill="#007a5a" opacity=".22"/><path d="M24 17l2.3 4.7 5.2.7-3.8 3.6 1 5.2L24 28.7l-4.7 2.5 1-5.2-3.8-3.6 5.2-.7z" fill="#007a5a"/></g></svg>`;

const euro = (cents) => `${(cents / 100).toFixed(2).replace('.', ',')}\u00a0€`;
const count = (cart) => [...cart.values()].reduce((sum, qty) => sum + qty, 0);
const total = (cart) => [...cart].reduce((sum, [id, qty]) => sum + PRODUCTS[id][1] * qty, 0);

/** Text that the draft version turns into a grey bar. */
const text = (value) => `<span class="t">${value}</span>`;

const tile = (id, qty = 0) => {
  const [name, cents, category] = PRODUCTS[id];
  return `
    <button type="button" class="tile${qty ? ' is-in' : ''}" data-add="${id}" style="--art-c:${CATEGORIES[category][1]}">
      <span class="tile__art">${drawing(id)}</span>
      <span class="tile__name">${text(name)}</span>
      <span class="tile__price">${text(euro(cents))}</span>
      <b class="tile__badge">${qty || ''}</b>
    </button>`;
};

export function posFull(root) {
  const cart = new Map([['panettone', 1], ['brule', 2], ['stella', 1], ['cantucci', 2]]);
  const nav = [['sale', 'Vendita'], ['catalog', 'Catalogo'], ['history', 'Storico'], ['settings', 'Impostazioni']];

  root.innerHTML = `
    <div class="till till--full" lang="it">
      <div class="till__rail">
        ${logo}
        ${nav.map(([name, label], i) => `<span class="till__tab${i ? '' : ' is-on'}">${icon(name)}${text(label)}</span>`).join('')}
      </div>

      <div class="till__shop">
        <div class="till__head">
          <strong>${text('Associazione Stella di Natale')}</strong>
          <span class="pill pill--demo">${text('Demo')}</span>
          <span class="pill">${text('Cassa 1')}</span>
          <span class="till__search">${icon('search')}${text('Cerca prodotto')}</span>
        </div>
        <div class="till__chips">
          <span class="chip is-on">${text('Tutti')}</span>
          ${Object.values(CATEGORIES).map(([label, color]) => `<span class="chip"><i style="background:${color}"></i>${text(label)}</span>`).join('')}
        </div>
        <div class="till__grid">${Object.keys(PRODUCTS).map((id) => tile(id, cart.get(id))).join('')}</div>
      </div>

      <div class="cart">
        <div class="cart__head"><strong>${text('Carrello')}</strong> <span>${text(`· ${count(cart)} articoli`)}</span><u>${text('Svuota')}</u></div>
        <div class="cart__lines">
          ${[...cart].map(([id, qty]) => `
            <div class="cart__line">
              <span class="cart__name">${text(PRODUCTS[id][0])}<small>${text(euro(PRODUCTS[id][1]))}</small></span>
              <span class="stepper"><i>${icon(qty > 1 ? 'minus' : 'trash')}</i><b>${text(qty)}</b><i>${icon('plus')}</i></span>
              <b>${text(euro(PRODUCTS[id][1] * qty))}</b>
            </div>`).join('')}
        </div>
        <div class="cart__foot">
          <span class="cart__note">${text('Nota (facoltativa)')}</span>
          <span class="cart__field">${text('es. confezione regalo')}</span>
          <span class="cart__total">${text('Totale')}<strong>${text(euro(total(cart)))}</strong></span>
          <span class="cart__pay">${text(`Incassa ${euro(total(cart))}`)}</span>
        </div>
      </div>
    </div>`;
}

export function posCard(root) {
  const cart = new Map([['panettone', 1], ['brule', 2]]);
  const shown = ['panettone', 'brule', 'stella', 'cioccolata', 'presepe', 'biglietto'];

  root.innerHTML = `
    <div class="till till--card" lang="it">
      <div class="till__shop">
        <div class="till__head">${logo}<strong>Stella di Natale</strong><span class="pill pill--demo">Demo</span></div>
        <div class="till__grid">${shown.map((id) => tile(id, cart.get(id))).join('')}</div>
      </div>
      <div class="cart" aria-live="polite"></div>
    </div>`;

  const panel = root.querySelector('.cart');

  const renderCart = () => {
    for (const button of root.querySelectorAll('[data-add]')) {
      const qty = cart.get(button.dataset.add) ?? 0;
      button.classList.toggle('is-in', qty > 0);
      button.querySelector('.tile__badge').textContent = qty || '';
    }
    panel.innerHTML = `
      <div class="cart__head"><strong>Carrello</strong>${cart.size ? '<button type="button" data-empty>Svuota</button>' : ''}</div>
      ${cart.size
        ? `<div class="cart__lines">${[...cart].map(([id, qty]) => `
            <div class="cart__line"><b>${qty}</b><span class="cart__name">${PRODUCTS[id][0]}</span><span>${euro(PRODUCTS[id][1] * qty)}</span></div>`).join('')}</div>`
        : `<p class="cart__empty">${icon('sale')}Tocca un prodotto per aggiungerlo.</p>`}
      <div class="cart__foot">
        <span class="cart__total">Totale<strong>${euro(total(cart))}</strong></span>
        <button type="button" class="cart__pay" data-pay ${cart.size ? '' : 'disabled'}>Incassa</button>
      </div>`;
  };

  const renderPaid = () => {
    panel.innerHTML = `
      <div class="cart__paid">
        <i>${icon('check')}</i>
        <span>Pagamento riuscito</span>
        <strong>${euro(total(cart))}</strong>
        <button type="button" class="cart__pay" data-new>Nuova vendita</button>
      </div>`;
    panel.querySelector('[data-new]').focus({ preventScroll: true });
  };

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.matches('[data-pay]')) return renderPaid();

    const isNewSale = button.matches('[data-new], [data-empty]') || panel.querySelector('.cart__paid');
    if (isNewSale) cart.clear();
    const id = button.dataset.add;
    if (id) cart.set(id, Math.min(99, (cart.get(id) ?? 0) + 1));
    renderCart();
    if (!id) root.querySelector('[data-add]').focus({ preventScroll: true });
  });

  renderCart();
}
