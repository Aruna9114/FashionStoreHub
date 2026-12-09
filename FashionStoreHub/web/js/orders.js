/* My orders page */
(async function () {
  await Hub.init('orders');
  if (!Hub.requireLogin()) return;
  const root = Hub.$('#orders-root');
  const orders = await Hub.api('orders');
  const fmt = d => new Date(d.replace(' ', 'T')).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  root.innerHTML = orders.length ? orders.map(o => {
    const chip = o.status_step === 0 ? 'chip-red' : o.status_step === 5 ? 'chip-green' : 'chip-gold';
    return `
    <div class="card order-card">
      <div class="order-head">
        <div><b>Order FSH${o.id}</b><br><small class="muted">Placed on ${fmt(o.created_at)}</small></div>
        <div><small class="muted">Total</small><br><b>${Hub.money(o.total)}</b></div>
        <div><small class="muted">Payment</small><br><b>${o.payment_method}</b> <small>(${Hub.esc(o.payment_status)})</small></div>
        <div><span class="chip ${chip}">${o.status}</span></div>
      </div>
      <div class="order-body">
        <div class="thumbs">${o.items.slice(0, 4).map(i => Hub.art(i)).join('')}</div>
        <div style="flex:1;min-width:200px">
          <b>${Hub.esc(o.items[0].name)}${o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}</b>
          <p class="muted">${o.status_step === 5 ? 'Delivered' : o.status_step === 0 ? 'Cancelled' : 'Expected delivery: <b>' + new Date(o.expected_delivery + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) + '</b>'}</p>
        </div>
        <a class="btn btn-primary btn-sm" href="track.html?id=${o.id}">Track order</a>
      </div>
    </div>`;
  }).join('') : `<div class="empty"><div class="big">📦</div><h3>No orders yet</h3><p>When you place an order, you can track it here.</p><a class="btn btn-primary" href="products.html">Start shopping</a></div>`;
})();
