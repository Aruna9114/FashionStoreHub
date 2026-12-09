/* =====================================================================
   app.js - shared code used by EVERY page.
   Hub.api()   talks to the Java backend      Hub.init()   builds header + footer
   Hub.card()  draws a product card           Hub.art()    draws a product picture
   ===================================================================== */
const Hub = {
  token: localStorage.getItem('hub_token'),
  user: null,
  wish: new Set(),      // ids of products in my wishlist
  categories: [],

  // ---------------------------------------------------------------- talking to the backend
  /** Hub.api('products?category=1')  or  Hub.api('cart', {method:'POST', body:{...}}) */
  async api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (Hub.token) headers.Authorization = 'Bearer ' + Hub.token;
    const res = await fetch('/api/' + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && Hub.token) Hub.setToken(null);   // old / invalid login
      const err = new Error(data.error || 'Something went wrong');
      err.status = res.status;
      throw err;
    }
    return data;
  },

  setToken(t) {
    Hub.token = t;
    if (t) localStorage.setItem('hub_token', t); else localStorage.removeItem('hub_token');
  },

  // ---------------------------------------------------------------- small helpers
  money(n) { return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }); },
  esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  $(sel, root = document) { return root.querySelector(sel); },
  $$(sel, root = document) { return [...root.querySelectorAll(sel)]; },
  param(name) { return new URLSearchParams(location.search).get(name); },
  go(url) { location.href = url; },

  toast(msg, type = '') {
    const box = Hub.$('.toasts');
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  },

  /** Send the visitor to the login page and come back here afterwards. */
  requireLogin() {
    if (Hub.user) return true;
    Hub.go('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));
    return false;
  },

  // ---------------------------------------------------------------- icons (small inline SVGs)
  ic(name) {
    const p = {
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
      heart: '<path d="M12 20s-7-4.4-9-9.2C1.8 7.2 4 4 7.2 4c1.9 0 3.5 1 4.8 2.9C13.3 5 14.900 4 16.800 4 20 4 22.200 7.200 21 10.800c-2 4.800-9 9.200-9 9.200z"/>',
      bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6 8-6s8 2 8 6"/>',
      box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4V7z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
      moon: '<path d="M20 14.500A8 8 0 019.500 4 8 8 0 1020 14.500z"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5"/>',
      truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6.500" cy="17.500" r="2"/><circle cx="17.500" cy="17.500" r="2"/>',
      shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6l8-3z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
      undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
      check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
      card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
      upi: '<path d="M6 4l6 8-6 8M12 4l6 8-6 8"/>',
      bank: '<path d="M3 10l9-6 9 6M5 10v8M9.500 10v8M14.500 10v8M19 10v8M3 20h18"/>',
      wallet: '<path d="M3 7a2 2 0 012-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="16.500" cy="13.500" r="1.200"/>',
      cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
      pin: '<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>',
      gift: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0"/>',
      tag: '<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.500" cy="8.500" r="1.200"/>'
    }[name] || '';
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  },

  // ---------------------------------------------------------------- product pictures drawn with SVG
  // Every product has a "shape" and a "color" in the database. We draw the picture from those two values.
  // (If a product has an image_url, that photo is shown instead.)
  shapes: {
    tshirt: '<path d="M30 16L9 30l9 16 10-6v46h44V40l10 6 9-16-21-14q-19 13-40 0z" fill="C"/><path d="M38 16q12 11 24 0" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="3"/>',
    shirt: '<path d="M30 14L7 34l7 42 13-2 1-34v46h44V40l1 34 13 2 7-42-23-20-12 12h-8z" fill="C"/><path d="M50 26v60" stroke="rgba(0,0,0,.2)" stroke-width="2"/><circle cx="50" cy="40" r="1.800" fill="#fff"/><circle cx="50" cy="54" r="1.800" fill="#fff"/><circle cx="50" cy="68" r="1.800" fill="#fff"/><path d="M38 14l12 14 12-14" fill="rgba(255,255,255,.35)"/>',
    kurta: '<path d="M32 10L11 26l8 20 9-6v52h44V40l9 6 8-20-21-16q-18 10-36 0z" fill="C"/><path d="M50 22v38" stroke="rgba(255,255,255,.6)" stroke-width="3"/><path d="M38 12q12 12 24 0" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="3"/><path d="M28 80h44" stroke="rgba(255,255,255,.5)" stroke-width="3"/>',
    dress: '<path d="M38 8h6l6 16 6-16h6l2 28 18 54H16l18-54z" fill="C"/><path d="M36 36h28l1 8H35z" fill="rgba(0,0,0,.2)"/><path d="M26 78q24 8 48 0" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="3"/>',
    jeans: '<path d="M28 10h44l6 82H55l-5-50-5 50H22z" fill="C"/><path d="M28 10h44v9H28z" fill="rgba(0,0,0,.2)"/><path d="M50 19v23" stroke="rgba(255,255,255,.5)" stroke-width="2"/><path d="M32 24q5 4 9 0" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2"/>',
    jacket: '<path d="M30 16L7 34l6 44 14-2 1-34v46h44V42l1 34 14 2 6-44-23-18q-6 12-20 12T30 16z" fill="C"/><path d="M50 30v58" stroke="rgba(255,255,255,.65)" stroke-width="2.500" stroke-dasharray="3 3"/><path d="M33 17q17-15 34 0l-8 12H41z" fill="rgba(0,0,0,.18)"/>',
    shoe: '<path d="M8 68V42q17 1 27-11l9 6q8 9 25 11 23 2 23 24v6H8z" fill="C"/><rect x="5" y="70" width="90" height="11" rx="5.500" fill="rgba(255,255,255,.9)"/><path d="M42 40l9 8M51 35l9 8" stroke="rgba(255,255,255,.8)" stroke-width="3" stroke-linecap="round"/><path d="M8 58h30" stroke="rgba(0,0,0,.15)" stroke-width="3"/>',
    bag: '<path d="M34 36V26a16 16 0 0132 0v10" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="5" stroke-linecap="round"/><path d="M18 34h64l6 56H12z" fill="C"/><rect x="38" y="46" width="24" height="12" rx="3" fill="rgba(255,255,255,.35)"/><path d="M18 34h64" stroke="rgba(0,0,0,.18)" stroke-width="3"/>',
    watch: '<rect x="37" y="4" width="26" height="92" rx="9" fill="C"/><circle cx="50" cy="50" r="24" fill="#fff" stroke="rgba(0,0,0,.4)" stroke-width="6"/><path d="M50 50V34M50 50l10 6" stroke="#222" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="2.500" fill="#222"/><circle cx="50" cy="31" r="1.500" fill="#888"/><circle cx="50" cy="69" r="1.500" fill="#888"/>',
    jewel: '<path d="M18 16Q50 100 82 16" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="7" stroke-linecap="round"/><path d="M18 16Q50 100 82 16" fill="none" stroke="C" stroke-width="4.500" stroke-linecap="round"/><path d="M50 62l9 9-9 14-9-14z" fill="C" stroke="rgba(0,0,0,.28)" stroke-width="2"/><path d="M50 66l4 5-4 8-4-8z" fill="rgba(255,255,255,.7)"/>',
    glasses: '<path d="M10 52L4 40M90 52l6-12" stroke="rgba(0,0,0,.4)" stroke-width="4" stroke-linecap="round"/><rect x="10" y="40" width="34" height="26" rx="12" fill="C"/><rect x="56" y="40" width="34" height="26" rx="12" fill="C"/><path d="M44 49q6-6 12 0" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="3.500"/><path d="M16 46l10 0" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-linecap="round"/><path d="M62 46l10 0" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-linecap="round"/>',
    cap: '<path d="M16 62Q16 22 52 22q34 0 34 40z" fill="C"/><path d="M50 62h46q-3 12-18 12H50z" fill="rgba(0,0,0,.28)"/><circle cx="52" cy="21" r="4" fill="rgba(0,0,0,.28)"/><path d="M52 24v38" stroke="rgba(255,255,255,.3)" stroke-width="2"/>'
  },

  /** The picture of a product: a photo if image_url exists, otherwise our SVG drawing on a soft coloured background. */
  art(p, extraClass = '') {
    const bg = `background:linear-gradient(160deg,color-mix(in srgb,${p.color} 14%,#fff),color-mix(in srgb,${p.color} 34%,#fff))`;
    const inner = (Hub.shapes[p.shape] || Hub.shapes.tshirt).replaceAll('"C"', `"${p.color}"`);
    // The drawing is always there. A photo (if the file exists) is placed on top of it.
    // If the photo is missing, onerror removes the <img> and the drawing stays visible.
    const photo = p.image_url ? `<img src="${Hub.esc(p.image_url)}" alt="${Hub.esc(p.name)}" loading="lazy" onerror="this.remove()">` : '';
    return `<div class="art ${extraClass}" style="${bg}"><svg viewBox="0 0 100 100" role="img" aria-label="${Hub.esc(p.name)}"><ellipse cx="50" cy="95" rx="30" ry="3" fill="rgba(0,0,0,.1)"/>${inner}</svg>${photo}</div>`;
  },

  // ---------------------------------------------------------------- product card
  card(p) {
    const on = Hub.wish.has(p.id) ? 'on' : '';
    const low = p.stock <= 8 ? `<span class="stock-low">Only ${p.stock} left</span>` : '';
    return `
    <article class="pcard">
      <span class="tag">${p.discount_percent}% off</span>
      <button class="heart ${on}" data-wish="${p.id}" aria-label="Save to wishlist">${Hub.ic('heart')}</button>
      <a href="product.html?id=${p.id}">${Hub.art(p)}</a>
      <div class="info">
        <span class="brand">${Hub.esc(p.brand)}</span>
        <a class="name" href="product.html?id=${p.id}">${Hub.esc(p.name)}</a>
        <div><span class="price">${Hub.money(p.price)}</span><span class="mrp">${Hub.money(p.mrp)}</span></div>
        <div class="meta"><span class="rate">${p.rating} ★</span><span>(${Hub.compact(p.rating_count)})</span>${low}</div>
      </div>
    </article>`;
  },
  compact(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : n; },

  // ---------------------------------------------------------------- wishlist heart (works on every page)
  async toggleWish(id, btn) {
    if (!Hub.requireLogin()) return;
    try {
      const r = await Hub.api('wishlist/' + id, { method: 'POST' });
      r.wishlisted ? Hub.wish.add(id) : Hub.wish.delete(id);
      Hub.$$(`[data-wish="${id}"]`).forEach(b => b.classList.toggle('on', r.wishlisted));
      Hub.toast(r.wishlisted ? 'Saved to your wishlist' : 'Removed from wishlist');
    } catch (e) { Hub.toast(e.message, 'error'); }
  },

  // ---------------------------------------------------------------- cart badge
  async refreshCart() {
    let n = 0;
    if (Hub.user) {
      try { n = (await Hub.api('cart')).summary.item_count; } catch (e) { /* ignore */ }
    }
    const b = Hub.$('#cart-badge');
    if (b) { b.textContent = n; b.classList.toggle('hide', n === 0); }
  },

  async addToCart(productId, size, qty = 1) {
    if (!Hub.requireLogin()) return false;
    try {
      await Hub.api('cart', { method: 'POST', body: { product_id: productId, size, qty } });
      await Hub.refreshCart();
      return true;
    } catch (e) { Hub.toast(e.message, 'error'); return false; }
  },

  // ---------------------------------------------------------------- recently viewed (kept in the browser only)
  viewed: {
    get() { try { return JSON.parse(localStorage.getItem('hub_viewed')) || []; } catch (e) { return []; } },
    add(p) {
      const keep = ({ id, name, brand, price, mrp, discount_percent, rating, rating_count, stock, color, shape, image_url }) =>
        ({ id, name, brand, price, mrp, discount_percent, rating, rating_count, stock, color, shape, image_url });
      const list = Hub.viewed.get().filter(x => x.id !== p.id);
      list.unshift(keep(p));
      localStorage.setItem('hub_viewed', JSON.stringify(list.slice(0, 8)));
    }
  },

  // ---------------------------------------------------------------- countdown to midnight (flash deals)
  countdown(el) {
    const tick = () => {
      const end = new Date(); end.setHours(24, 0, 0, 0);
      const s = Math.max(0, Math.floor((end - new Date()) / 1000));
      const pad = n => String(n).padStart(2, '0');
      el.innerHTML = `<span>${pad(Math.floor(s / 3600))}</span>:<span>${pad(Math.floor(s % 3600 / 60))}</span>:<span>${pad(s % 60)}</span>`;
    };
    tick();
    setInterval(tick, 1000);
  },

  // ---------------------------------------------------------------- build header + footer, load the user
  async init(page) {
    // dark mode (remembered in the browser)
    document.documentElement.dataset.theme = localStorage.getItem('hub_theme') || 'light';

    // who is logged in?
    if (Hub.token) {
      try { Hub.user = (await Hub.api('auth/me')).user; } catch (e) { Hub.user = null; }
    }
    try { Hub.categories = await Hub.api('categories'); } catch (e) { Hub.categories = []; }
    if (Hub.user) {
      try { (await Hub.api('wishlist')).ids.forEach(id => Hub.wish.add(id)); } catch (e) { /* ignore */ }
    }

    if (page !== 'auth') Hub.renderHeader(page);
    Hub.renderFooter(page);
    document.body.insertAdjacentHTML('beforeend', '<div class="toasts" aria-live="polite"></div>');

    // one click handler for all hearts on the page
    document.addEventListener('click', e => {
      const h = e.target.closest('[data-wish]');
      if (h) { e.preventDefault(); Hub.toggleWish(Number(h.dataset.wish), h); }
    });
    Hub.refreshCart();
  },

  renderHeader(page) {
    const u = Hub.user;
    const activeCat = Hub.param('category');
    const dark = document.documentElement.dataset.theme === 'dark';
    const header = `
    <div class="announce">Free delivery above <b>₹499</b> &nbsp;|&nbsp; Use code <b>WELCOME10</b> for 10% off &nbsp;|&nbsp; Earn <b>Hub Coins</b> on every order</div>
    <header class="header">
      <div class="header-row">
        <a class="logo" href="index.html"><span class="logo-mark">FS</span><span>Fashion Store <small>Hub</small></span></a>
        <form class="search" id="search-form" autocomplete="off">
          ${Hub.ic('search')}
          <input id="search-input" type="search" placeholder="Search for shirts, sneakers, sarees..." aria-label="Search products" value="${Hub.esc(Hub.param('q') || '')}">
          <div class="suggest hide" id="suggest"></div>
        </form>
        <nav class="nav-actions">
          <button class="icon-btn" id="theme-btn" aria-label="Switch dark mode">${Hub.ic(dark ? 'sun' : 'moon')}</button>
          <a class="icon-btn" href="wishlist.html">${Hub.ic('heart')}<span class="lbl">Wishlist</span></a>
          <a class="icon-btn" href="cart.html">${Hub.ic('bag')}<span class="lbl">Cart</span><b class="badge hide" id="cart-badge">0</b></a>
          ${u ? `
          <div class="user-menu">
            <button class="icon-btn" id="user-btn">${Hub.ic('user')}<span class="lbl">${Hub.esc(u.name.split(' ')[0])}</span></button>
            <div class="dropdown hide" id="user-dd">
              <div class="coins-chip" style="margin:6px"><i class="coin">H</i> ${u.coins} Hub Coins</div>
              <a href="orders.html">My orders</a>
              <a href="wishlist.html">My wishlist</a>
              <button id="logout-btn">Logout</button>
            </div>
          </div>` : `<a class="btn btn-primary btn-sm" href="login.html">Login</a>`}
        </nav>
      </div>
      <div class="cat-nav"><div class="cat-nav-row">
        <a href="products.html" class="${page === 'products' && !activeCat ? 'active' : ''}">All</a>
        ${Hub.categories.map(c => `<a href="products.html?category=${c.id}" class="${activeCat == c.id ? 'active' : ''}">${Hub.esc(c.name)}</a>`).join('')}
        <a href="products.html?flash=1" class="${Hub.param('flash') ? 'active' : ''}" style="color:var(--berry)">Flash deals</a>
      </div></div>
    </header>`;
    document.body.insertAdjacentHTML('afterbegin', header);

    Hub.$('#theme-btn').onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('hub_theme', next);
      document.documentElement.dataset.theme = next;
      Hub.$('#theme-btn').innerHTML = Hub.ic(next === 'dark' ? 'sun' : 'moon');
    };
    if (u) {
      Hub.$('#user-btn').onclick = e => { e.stopPropagation(); Hub.$('#user-dd').classList.toggle('hide'); };
      document.addEventListener('click', () => Hub.$('#user-dd')?.classList.add('hide'));
      Hub.$('#logout-btn').onclick = async () => {
        try { await Hub.api('auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
        Hub.setToken(null);
        Hub.go('index.html');
      };
    }

    // search box: go to the products page on Enter, show live suggestions while typing
    const input = Hub.$('#search-input'), box = Hub.$('#suggest');
    Hub.$('#search-form').onsubmit = e => {
      e.preventDefault();
      if (input.value.trim()) Hub.go('products.html?q=' + encodeURIComponent(input.value.trim()));
    };
    let timer;
    input.oninput = () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) { box.classList.add('hide'); return; }
      timer = setTimeout(async () => {
        const list = await Hub.api('products?limit=5&q=' + encodeURIComponent(q)).catch(() => []);
        box.innerHTML = list.length ? list.map(p => `
          <a href="product.html?id=${p.id}"><div class="mini">${Hub.art(p)}</div>
          <div><b>${Hub.esc(p.name)}</b><small>${Hub.esc(p.category_name)} · ${Hub.money(p.price)}</small></div></a>`).join('')
          : '<a><div class="muted">No products found</div></a>';
        box.classList.remove('hide');
      }, 250);
    };
    document.addEventListener('click', e => { if (!e.target.closest('.search')) box.classList.add('hide'); });
  },

  renderFooter(page) {
    document.body.insertAdjacentHTML('beforeend', `
    <footer class="footer"><div class="container">
      <div class="footer-grid">
        <div>
          <a class="logo" href="index.html"><span class="logo-mark">FS</span><span>Fashion Store Hub</span></a>
          <p>Fashion for everyone, delivered fast. Shop 10 categories with easy returns and safe payments.</p>
          <div class="pay-chips"><span>UPI</span><span>Cards</span><span>Net Banking</span><span>Wallets</span><span>Cash on Delivery</span></div>
        </div>
        <div><h4>Shop</h4>${Hub.categories.slice(0, 5).map(c => `<a href="products.html?category=${c.id}">${Hub.esc(c.name)}</a>`).join('')}</div>
        <div><h4>My account</h4><a href="orders.html">My orders</a><a href="wishlist.html">Wishlist</a><a href="cart.html">Cart</a><a href="login.html">Login</a></div>
        <div><h4>Help</h4><a href="index.html#offers">Offers and coupons</a><a href="products.html?flash=1">Flash deals</a><a href="orders.html">Track my order</a></div>
      </div>
      <div class="copyright">© 2026 Fashion Store Hub. A college project. Payments on this site are a demo and no real money is taken.</div>
    </div></footer>`);
  }
};
