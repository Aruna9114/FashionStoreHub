/* Product detail page: sizes, quantity, delivery date by pincode, add to cart, reviews */
(async function () {
  await Hub.init('product');
  const id = Hub.param('id');
  let data;
  try { data = await Hub.api('products/' + id); }
  catch (e) { Hub.$('#page').innerHTML = `<div class="empty"><div class="big">😕</div><h3>Product not found</h3><a class="btn btn-primary" href="products.html">Back to shop</a></div>`; return; }

  const p = data.product;
  Hub.viewed.add(p);
  document.title = p.name + ' | Fashion Store Hub';
  let size = p.sizes.split(',').length === 1 ? p.sizes : '';   // "Free Size" is chosen automatically
  let qty = 1;
  const coupons = await Hub.api('coupons').catch(() => []);
  const savings = p.mrp - p.price;

  Hub.$('#page').innerHTML = `
  <p class="muted" style="margin-top:20px"><a href="index.html">Home</a> / <a href="products.html?category=${p.category_id}">${Hub.esc(p.category_name)}</a> / ${Hub.esc(p.name)}</p>
  <div class="detail">
    <div class="gallery">${Hub.art(p)}</div>
    <div>
      <span class="muted" style="font-weight:600">${Hub.esc(p.brand)}</span>
      <h1>${Hub.esc(p.name)}</h1>
      <div><span class="rate">${p.rating} ★</span> <span class="muted">${p.rating_count.toLocaleString('en-IN')} ratings</span></div>
      <div class="price-big"><span class="now">${Hub.money(p.price)}</span><span class="mrp" style="font-size:18px">${Hub.money(p.mrp)}</span><span class="off" style="font-size:17px">${p.discount_percent}% off</span></div>
      <p class="muted">You save ${Hub.money(savings)}. Inclusive of all taxes.</p>
      ${p.stock <= 8 ? `<p class="stock-low" style="margin-top:6px">Hurry! Only ${p.stock} left in stock</p>` : ''}

      <h4 style="margin-top:20px">Select size</h4>
      <div class="sizes" id="sizes">${p.sizes.split(',').map(s => `<button class="size ${s === size ? 'on' : ''}" data-size="${s}">${s}</button>`).join('')}</div>

      <h4>Quantity</h4>
      <div class="qty" style="margin-top:8px"><button id="minus" aria-label="Less">−</button><span id="qty">1</span><button id="plus" aria-label="More">+</button></div>

      <div class="buy-row">
        <button class="btn btn-primary" id="add">${Hub.ic('bag').replace('<svg', '<svg width="20"')} Add to cart</button>
        <button class="btn btn-dark" id="buy">Buy now</button>
        <button class="btn btn-ghost heart-btn" data-wish="${p.id}" style="flex:0 0 auto;min-width:0;position:static" aria-label="Wishlist">${Hub.ic('heart').replace('<svg', '<svg width="22"')}</button>
      </div>

      <div class="card" style="padding:16px">
        <b>${Hub.ic('pin').replace('<svg', '<svg width="18" style="display:inline;vertical-align:-3px"')} Check delivery date</b>
        <div class="pin-box"><input id="pin" inputmode="numeric" maxlength="6" placeholder="Enter pincode"><button class="btn btn-dark btn-sm" id="check">Check</button></div>
        <div id="delivery"></div>
        <p class="muted" style="font-size:13px;margin-top:10px">Free delivery above ₹499 · 7-day easy returns · Cash on delivery available</p>
      </div>

      <h4 style="margin:22px 0 8px">Offers for you</h4>
      ${coupons.slice(0, 3).map(c => `<p style="margin:5px 0">${Hub.ic('tag').replace('<svg', '<svg width="16" style="display:inline;vertical-align:-3px;color:var(--berry)"')} <b>${c.code}</b> <span class="muted">${Hub.esc(c.description.replaceAll('Rs ', '₹'))}</span></p>`).join('')}

      <h4 style="margin:22px 0 6px">About this product</h4>
      <p class="muted">${Hub.esc(p.description)}</p>
    </div>
  </div>

  <section class="section">
    <div class="section-head"><h2>Ratings and reviews</h2></div>
    <div class="row2" style="align-items:start;gap:30px">
      <div id="reviews"></div>
      <div class="card"><h4 style="margin-bottom:10px">Write a review</h4>
        <div class="stars-input" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" aria-label="${n} stars">★</button>`).join('')}</div>
        <div class="field" style="margin-top:10px"><textarea id="comment" rows="3" placeholder="How was the product?"></textarea></div>
        <button class="btn btn-dark btn-sm" id="send-review">Submit review</button>
      </div>
    </div>
  </section>

  <section class="section"><div class="section-head"><h2>Similar products</h2></div>
    <div class="grid">${data.similar.map(Hub.card).join('')}</div></section>`;

  // the heart button on this page is a big button, so give it the "on" look when saved
  const hb = Hub.$('.heart-btn');
  const paintHeart = () => hb.style.color = Hub.wish.has(p.id) ? 'var(--berry)' : '';
  paintHeart();
  hb.addEventListener('click', () => setTimeout(paintHeart, 400));

  // sizes + quantity
  Hub.$$('.size').forEach(b => b.onclick = () => { size = b.dataset.size; Hub.$$('.size').forEach(x => x.classList.toggle('on', x === b)); });
  Hub.$('#minus').onclick = () => Hub.$('#qty').textContent = qty = Math.max(1, qty - 1);
  Hub.$('#plus').onclick = () => Hub.$('#qty').textContent = qty = Math.min(10, qty + 1);

  const needSize = () => { if (!size) { Hub.toast('Please select a size first', 'error'); return true; } return false; };
  Hub.$('#add').onclick = async () => {
    if (needSize()) return;
    if (await Hub.addToCart(p.id, size, qty)) Hub.toast('Added to your cart', 'ok');
  };
  Hub.$('#buy').onclick = async () => {
    if (needSize()) return;
    if (await Hub.addToCart(p.id, size, qty)) Hub.go('cart.html');
  };

  // delivery date by pincode
  async function checkPin() {
    const pin = Hub.$('#pin').value.trim(), box = Hub.$('#delivery');
    try {
      const r = await Hub.api('delivery?pincode=' + pin);
      localStorage.setItem('hub_pin', pin);
      box.innerHTML = `<div class="delivery-result">${Hub.ic('truck').replace('<svg', '<svg width="18" style="display:inline;vertical-align:-3px"')}
        Delivery to <b>${Hub.esc(r.city)}</b> by <b>${r.label}</b> (${r.days} days)${r.express ? ' · <span class="chip chip-green">Express</span>' : ''}</div>`;
    } catch (e) { box.innerHTML = `<div class="delivery-result" style="background:rgba(214,40,57,.1)">${Hub.esc(e.message)}</div>`; }
  }
  Hub.$('#check').onclick = checkPin;
  Hub.$('#pin').onkeydown = e => { if (e.key === 'Enter') checkPin(); };
  const saved = localStorage.getItem('hub_pin');
  if (saved) { Hub.$('#pin').value = saved; checkPin(); }

  // reviews
  const drawReviews = () => Hub.$('#reviews').innerHTML = data.reviews.length ? data.reviews.map(r => `
    <div class="review"><b>${Hub.esc(r.name)}</b> <span class="rate">${r.rating} ★</span>
    <p>${Hub.esc(r.comment)}</p><small class="muted">${r.created_at.slice(0, 10)}</small></div>`).join('')
    : '<p class="muted">No reviews yet. Be the first to review this product.</p>';
  drawReviews();

  let stars = 0;
  Hub.$$('#stars button').forEach(b => b.onclick = () => { stars = Number(b.dataset.n); Hub.$$('#stars button').forEach(x => x.classList.toggle('on', Number(x.dataset.n) <= stars)); });
  Hub.$('#send-review').onclick = async () => {
    if (!Hub.requireLogin()) return;
    try {
      await Hub.api(`products/${p.id}/reviews`, { method: 'POST', body: { rating: stars, comment: Hub.$('#comment').value } });
      Hub.toast('Thanks for your review', 'ok');
      data = await Hub.api('products/' + id);
      drawReviews(); Hub.$('#comment').value = '';
    } catch (e) { Hub.toast(e.message, 'error'); }
  };
})();
