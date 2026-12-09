/* Cart page: change quantity, apply coupon, use Hub Coins, see the price summary */
(async function () {
  await Hub.init('cart');
  if (!Hub.requireLogin()) return;

  // coupon + coins choice is remembered until checkout
  const opts = JSON.parse(sessionStorage.getItem('hub_opts') || '{"coupon":"","coins":0}');
  const root = Hub.$('#cart-root');
  const coupons = await Hub.api('coupons').catch(() => []);

  async function load() {
    const r = await Hub.api(`cart?coupon=${encodeURIComponent(opts.coupon)}&coins=${opts.coins}`);
    if (!r.summary.coupon_code && opts.coupon && r.summary.coupon_message) Hub.toast(r.summary.coupon_message, 'error');
    if (!r.summary.coupon_code) opts.coupon = '';
    sessionStorage.setItem('hub_opts', JSON.stringify(opts));
    draw(r);
    Hub.refreshCart();
  }

  function draw({ items, summary: s }) {
    if (!items.length) {
      root.innerHTML = `<div class="empty"><div class="big">🛍️</div><h3>Your cart is empty</h3><p>Add something you love and it will show up here.</p><a class="btn btn-primary" href="products.html">Start shopping</a></div>`;
      return;
    }
    const pct = Math.min(100, Math.round(s.subtotal / 499 * 100));
    root.innerHTML = `
    <div class="cart-layout">
      <div class="card">
        <p style="font-weight:600">${s.free_delivery_left > 0 ? `Add items worth <b style="color:var(--berry)">${Hub.money(s.free_delivery_left)}</b> more for free delivery` : `<span style="color:var(--mint)">You get free delivery on this order</span>`}</p>
        <div class="progress"><div style="width:${pct}%"></div></div>
        ${items.map(it => `
        <div class="cart-item">
          <a href="product.html?id=${it.product_id}">${Hub.art(it)}</a>
          <div>
            <h4>${Hub.esc(it.name)}</h4>
            <p class="muted">${Hub.esc(it.brand)} · Size: <b>${Hub.esc(it.size)}</b></p>
            <div><span class="price">${Hub.money(it.price)}</span><span class="mrp">${Hub.money(it.mrp)}</span><span class="off">${it.discount_percent}% off</span></div>
            ${it.stock < it.qty ? `<p class="stock-low">Only ${it.stock} in stock. Reduce the quantity.</p>` : ''}
          </div>
          <div style="text-align:right">
            <div class="qty"><button data-dec="${it.id}" data-q="${it.qty}" aria-label="Less">−</button><span>${it.qty}</span><button data-inc="${it.id}" data-q="${it.qty}" aria-label="More">+</button></div>
            <p><button class="muted" data-remove="${it.id}" style="margin-top:10px;font-weight:600;text-decoration:underline">Remove</button></p>
          </div>
        </div>`).join('')}
      </div>

      <aside class="card summary">
        <h3 style="margin-bottom:8px">Price details</h3>
        <div class="coupon-input"><input id="coupon" placeholder="Coupon code" value="${Hub.esc(opts.coupon)}"><button class="btn btn-dark btn-sm" id="apply">Apply</button></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">${coupons.map(c => `<button class="chip chip-gold" data-code="${c.code}" style="cursor:pointer">${c.code}</button>`).join('')}</div>
        ${s.coupon_message && s.coupon_code ? `<p class="green" style="margin:6px 0">${Hub.esc(s.coupon_message)}</p>` : ''}
        <label class="coin-toggle"><input type="checkbox" id="coins" ${opts.coins ? 'checked' : ''}>
          <span><b><i class="coin">H</i> Use Hub Coins</b><br><small class="muted">You have ${s.coins_available} coins (₹1 each). Up to 30% of the bill.</small></span></label>
        <div class="line"><span>Price (${s.item_count} items)</span><span>${Hub.money(s.mrp_total)}</span></div>
        <div class="line green"><span>Discount on products</span><span>− ${Hub.money(s.product_savings)}</span></div>
        ${s.coupon_discount ? `<div class="line green"><span>Coupon (${s.coupon_code})</span><span>− ${Hub.money(s.coupon_discount)}</span></div>` : ''}
        ${s.coins_used ? `<div class="line green"><span>Hub Coins used</span><span>− ${Hub.money(s.coins_used)}</span></div>` : ''}
        <div class="line"><span>Delivery</span><span>${s.delivery_fee ? Hub.money(s.delivery_fee) : '<b class="green">FREE</b>'}</span></div>
        <div class="line total"><span>Total</span><span>${Hub.money(s.total)}</span></div>
        <p class="green" style="margin:6px 0 14px">You save ${Hub.money(s.product_savings + s.coupon_discount + s.coins_used)} on this order. You will earn ${s.coins_earned} Hub Coins.</p>
        <a class="btn btn-primary btn-block" href="checkout.html">Proceed to checkout</a>
      </aside>
    </div>`;

    // buttons
    const change = async (id, q) => { await Hub.api('cart/' + id, { method: 'PUT', body: { qty: q } }); load(); };
    Hub.$$('[data-inc]').forEach(b => b.onclick = () => change(b.dataset.inc, Number(b.dataset.q) + 1));
    Hub.$$('[data-dec]').forEach(b => b.onclick = () => change(b.dataset.dec, Number(b.dataset.q) - 1));
    Hub.$$('[data-remove]').forEach(b => b.onclick = async () => { await Hub.api('cart/' + b.dataset.remove, { method: 'DELETE' }); Hub.toast('Item removed'); load(); });
    Hub.$('#apply').onclick = () => { opts.coupon = Hub.$('#coupon').value.trim().toUpperCase(); load(); };
    Hub.$$('[data-code]').forEach(b => b.onclick = () => { opts.coupon = b.dataset.code; load(); });
    Hub.$('#coins').onchange = e => { opts.coins = e.target.checked ? 1 : 0; load(); };
  }
  load();
})();
