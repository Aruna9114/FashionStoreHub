/* Order tracking page: 5-step timeline, delivery date, event log */
(async function () {
  await Hub.init('track');
  if (!Hub.requireLogin()) return;
  const id = Hub.param('id');
  const root = Hub.$('#track-root');
  const icons = ['check', 'box', 'truck', 'pin', 'gift'];
  const times = t => new Date(t.replace(' ', 'T')).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  let order;

  async function load() {
    try { order = await Hub.api('orders/' + id); } catch (e) { root.innerHTML = `<div class="empty"><div class="big">😕</div><h3>${Hub.esc(e.message)}</h3><a class="btn btn-primary" href="orders.html">My orders</a></div>`; return; }
    draw();
  }

  function draw() {
    const o = order, step = o.status_step, cancelled = step === 0;
    const eta = new Date(o.expected_delivery + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const byStep = {}; o.tracking.forEach(t => byStep[t.step] = t);

    root.innerHTML = `
    ${Hub.param('new') ? `<div class="success-banner"><div class="tick">${Hub.ic('check').replace('<svg', '<svg width="26"')}</div>
      <div><h3>Order placed successfully!</h3><p class="muted">Thank you. We sent your order to our warehouse. You earned ${o.coins_earned} Hub Coins.</p></div></div>` : ''}
    <div class="track-hero" style="margin-top:22px">
      <div><p style="opacity:.8">Order FSH${o.id}</p><h1>${cancelled ? 'Order cancelled' : step === 5 ? 'Delivered' : o.status}</h1>
        <p style="opacity:.85">Delivering to ${Hub.esc(o.ship_name)}, ${Hub.esc(o.ship_city)} - ${o.ship_pincode}</p></div>
      <div class="eta">${cancelled ? '' : step === 5 ? '<p>Delivered</p><b>Enjoy your order</b>' : `<p>Expected delivery</p><b>${eta}</b>`}</div>
    </div>

    ${cancelled ? '' : `
    <div class="timeline">
      <div class="fill" style="width:${(step - 1) / 4 * 80}%"></div>
      ${o.steps.map((name, i) => {
        const n = i + 1, state = n < step || step === 5 ? 'done' : n === step ? 'now' : '';
        return `<div class="tstep ${state}"><div class="dot">${Hub.ic(icons[i])}</div><b>${name}</b><small>${byStep[n] ? times(byStep[n].event_time) : 'Pending'}</small></div>`;
      }).join('')}
    </div>`}

    <div class="track-grid">
      <div>
        <div class="card"><h3 style="margin-bottom:16px">Tracking updates</h3>
          <div class="log">${[...o.tracking].reverse().map(t => `
            <div class="log-item"><b>${Hub.esc(t.title)}</b><br>${Hub.esc(t.note)}<br><small>${Hub.esc(t.location)} · ${times(t.event_time)}</small></div>`).join('')}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">
            ${step >= 1 && step < 5 ? `<button class="btn btn-gold btn-sm" id="advance">Move to next stage (demo)</button>` : ''}
            ${step >= 1 && step <= 2 ? `<button class="btn btn-ghost btn-sm" id="cancel">Cancel order</button>` : ''}
          </div>
          ${step >= 1 && step < 5 ? `<p class="muted" style="font-size:12px;margin-top:10px">The demo button pretends the courier has scanned your parcel, so you can show every stage.</p>` : ''}
        </div>
        <div class="card" style="margin-top:18px"><h3 style="margin-bottom:10px">Items</h3>
          ${o.items.map(i => `<div class="cart-item" style="grid-template-columns:70px 1fr auto;padding:10px 0">${Hub.art(i)}<div><b>${Hub.esc(i.name)}</b><p class="muted">Size ${Hub.esc(i.size)} · Qty ${i.qty}</p></div><b>${Hub.money(i.price * i.qty)}</b></div>`).join('')}
        </div>
      </div>
      <div>
        <div class="card"><h3 style="margin-bottom:8px">Delivery address</h3>
          <p>${Hub.esc(o.ship_name)}<br>${Hub.esc(o.ship_address)}<br>${Hub.esc(o.ship_city)}, ${Hub.esc(o.ship_state)} - ${o.ship_pincode}<br>Phone: ${o.ship_phone}</p></div>
        <div class="card summary" style="margin-top:18px;position:static"><h3 style="margin-bottom:8px">Payment</h3>
          <div class="line"><span>Method</span><span><b>${o.payment_method}</b>${o.payment_detail ? ' · ' + Hub.esc(o.payment_detail) : ''}</span></div>
          <div class="line"><span>Status</span><span>${Hub.esc(o.payment_status)}</span></div>
          ${o.transaction_id ? `<div class="line"><span>Transaction</span><span>${o.transaction_id}</span></div>` : ''}
          <div class="line"><span>Items total</span><span>${Hub.money(o.subtotal)}</span></div>
          ${o.coupon_discount ? `<div class="line green"><span>Coupon ${o.coupon_code}</span><span>− ${Hub.money(o.coupon_discount)}</span></div>` : ''}
          ${o.coins_used ? `<div class="line green"><span>Hub Coins</span><span>− ${Hub.money(o.coins_used)}</span></div>` : ''}
          <div class="line"><span>Delivery</span><span>${o.delivery_fee ? Hub.money(o.delivery_fee) : 'FREE'}</span></div>
          ${o.cod_fee ? `<div class="line"><span>COD fee</span><span>${Hub.money(o.cod_fee)}</span></div>` : ''}
          <div class="line total"><span>Total</span><span>${Hub.money(o.total)}</span></div></div>
      </div>
    </div>`;

    Hub.$('#advance')?.addEventListener('click', async () => {
      try { order = await Hub.api(`orders/${id}/advance`, { method: 'POST' }); draw(); Hub.toast(order.status_step === 5 ? 'Order delivered!' : 'Status: ' + order.status, 'ok'); if (order.status_step === 5) confetti(); }
      catch (e) { Hub.toast(e.message, 'error'); }
    });
    Hub.$('#cancel')?.addEventListener('click', async () => {
      if (!confirm('Cancel this order?')) return;
      try { order = await Hub.api(`orders/${id}/cancel`, { method: 'POST' }); draw(); Hub.toast('Order cancelled'); }
      catch (e) { Hub.toast(e.message, 'error'); }
    });
  }

  // small confetti burst
  function confetti() {
    const colors = ['#e8336d', '#ffb000', '#12a574', '#2b1055', '#7b3fd0'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = 2 + Math.random() * 2 + 's';
      c.style.animationDelay = Math.random() * .6 + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 5000);
    }
  }

  await load();
  if (Hub.param('new') && order) confetti();
})();
