/* Wishlist page */
(async function () {
  await Hub.init('wishlist');
  if (!Hub.requireLogin()) return;
  const root = Hub.$('#wish-root');
  const r = await Hub.api('wishlist');
  root.innerHTML = r.items.length ? `<div class="grid">${r.items.map(Hub.card).join('')}</div>` : `
    <div class="empty"><div class="big">♡</div><h3>Your wishlist is empty</h3><p>Tap the heart on any product to save it here.</p>
    <a class="btn btn-primary" href="products.html">Start shopping</a></div>`;
})();
