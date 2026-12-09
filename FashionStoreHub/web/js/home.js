/* Home page: banners, categories, flash deals, coupons, product rows */
(async function () {
  await Hub.init('home');
  const d = await Hub.api('home');

  // ---------- Hero banners (auto-slide every 5 seconds) ----------
  const pieces = d.flash.slice(0, 3);
  const taglines = ['Up to 70% off', 'From ₹799', 'From ₹299', 'From ₹199'];
  Hub.$('#hero').innerHTML = d.banners.map((b, i) => `
    <div class="slide ${i === 0 ? 'active' : ''}" style="background:linear-gradient(120deg,${b.color1},${b.color2})">
      <div class="slide-text">
        <h1>${Hub.esc(b.title)}</h1>
        <p>${Hub.esc(b.subtitle.replace('Rs ', '₹'))}</p>
        <a class="btn" href="products.html${b.category_id ? '?category=' + b.category_id : '?sort=discount'}">${Hub.esc(b.button_text)}</a>
      </div>
      <div class="slide-art">
        ${[0, 1, 2].map(k => { const p = d.trending[(i * 2 + k) % d.trending.length]; return `<div class="piece" style="--r:${(k - 1) * 8}deg">${Hub.art(p).replace('class="art "', 'class="art" ').replace(/style="[^"]*"/, 'style="background:none"')}</div>`; }).join('')}
      </div>
      <div class="price-sticker">${taglines[i] || 'Big savings'}</div>
    </div>`).join('') + `<div class="dots">${d.banners.map((_, i) => `<button class="${i === 0 ? 'active' : ''}" aria-label="Banner ${i + 1}"></button>`).join('')}</div>`;

  let current = 0;
  const slides = Hub.$$('.slide'), dots = Hub.$$('.dots button');
  const show = n => {
    current = (n + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle('active', i === current));
    dots.forEach((b, i) => b.classList.toggle('active', i === current));
  };
  dots.forEach((b, i) => b.onclick = () => show(i));
  setInterval(() => show(current + 1), 5000);

  // ---------- Categories ----------
  Hub.$('#cats').innerHTML = d.categories.map(c =>
    `<a class="cat-item" href="products.html?category=${c.id}"><div class="circle">${c.icon}</div>${Hub.esc(c.name)}</a>`).join('');

  // ---------- Flash deals with countdown ----------
  if (d.flash.length) {
    Hub.$('#flash-box').classList.remove('hide');
    Hub.$('#flash').innerHTML = d.flash.slice(0, 4).map(Hub.card).join('');
    Hub.countdown(Hub.$('#timer'));
  }

  // ---------- Coupons (click to copy) ----------
  Hub.$('#coupons').innerHTML = d.coupons.map(c => `
    <div class="coupon"><b>${c.code}</b><p>${Hub.esc(c.description.replaceAll('Rs ', '₹'))}</p>
    <button class="btn btn-ghost btn-sm" data-copy="${c.code}">Copy code</button></div>`).join('');
  Hub.$$('[data-copy]').forEach(b => b.onclick = () => {
    navigator.clipboard?.writeText(b.dataset.copy);
    Hub.toast('Code ' + b.dataset.copy + ' copied. Use it in your cart.', 'ok');
  });

  Hub.$('#trending').innerHTML = d.trending.map(Hub.card).join('');
  Hub.$('#arrivals').innerHTML = d.newArrivals.map(Hub.card).join('');

  const viewed = Hub.viewed.get();
  if (viewed.length) {
    Hub.$('#viewed-box').classList.remove('hide');
    Hub.$('#viewed').innerHTML = viewed.slice(0, 4).map(Hub.card).join('');
  }

  const perks = [['truck', 'Fast delivery', 'Check your delivery date by pincode'], ['undo', '7-day returns', 'Easy returns on every order'],
                 ['shield', 'Safe payments', 'UPI, cards, net banking, wallets, COD'], ['gift', 'Hub Coins', 'Earn coins and pay with them']];
  Hub.$('#perks').innerHTML = perks.map(p => `<div class="perk"><div class="ic">${Hub.ic(p[0])}</div><div><b>${p[1]}</b><span>${p[2]}</span></div></div>`).join('');
})();
