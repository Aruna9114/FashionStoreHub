/* Products page: filters (category, price, flash) + sort + search. The filters live in the URL. */
(async function () {
  await Hub.init('products');

  const prices = [['', 'Any price', ''], ['0-499', 'Under ₹500', ''], ['500-999', '₹500 - ₹999', ''], ['1000-1999', '₹1,000 - ₹1,999', ''], ['2000-', '₹2,000 and above', '']];
  const state = {
    category: Hub.param('category') || '',
    q: Hub.param('q') || '',
    sort: Hub.param('sort') || 'popular',
    price: Hub.param('price') || '',
    flash: Hub.param('flash') === '1'
  };

  // ----- draw the filter panel -----
  Hub.$('#f-cats').innerHTML = [{ id: '', name: 'All categories' }, ...Hub.categories].map(c =>
    `<label><input type="radio" name="cat" value="${c.id}" ${String(c.id) === state.category ? 'checked' : ''}> ${Hub.esc(c.name)}</label>`).join('');
  Hub.$('#f-price').innerHTML = prices.map(p =>
    `<label><input type="radio" name="price" value="${p[0]}" ${p[0] === state.price ? 'checked' : ''}> ${p[1]}</label>`).join('');
  Hub.$('#f-flash').checked = state.flash;
  Hub.$('#sort').value = state.sort;

  async function load() {
    // keep the URL in sync so the page can be shared / refreshed
    const url = new URLSearchParams();
    Object.entries({ category: state.category, q: state.q, sort: state.sort === 'popular' ? '' : state.sort, price: state.price, flash: state.flash ? '1' : '' })
      .forEach(([k, v]) => v && url.set(k, v));
    history.replaceState(null, '', 'products.html' + (url.toString() ? '?' + url : ''));

    const api = new URLSearchParams({ sort: state.sort });
    if (state.category) api.set('category', state.category);
    if (state.q) api.set('q', state.q);
    if (state.flash) api.set('flash', '1');
    if (state.price) { const [min, max] = state.price.split('-'); if (min) api.set('min', min); if (max) api.set('max', max); }

    Hub.$('#list').innerHTML = '<div class="skeleton"></div>'.repeat(4);
    const list = await Hub.api('products?' + api);

    const cat = Hub.categories.find(c => String(c.id) === state.category);
    Hub.$('#title').textContent = state.q ? `Results for "${state.q}"` : state.flash ? 'Flash deals' : cat ? cat.name : 'All products';
    Hub.$('#count').textContent = list.length + ' products';
    Hub.$('#list').innerHTML = list.length ? list.map(Hub.card).join('') :
      `<div class="empty" style="grid-column:1/-1"><div class="big">🔍</div><h3>No products found</h3><p>Try a different word or clear the filters.</p><button class="btn btn-primary" id="empty-clear">Clear filters</button></div>`;
    Hub.$('#empty-clear')?.addEventListener('click', clear);
  }

  function clear() {
    Object.assign(state, { category: '', q: '', price: '', flash: false, sort: 'popular' });
    Hub.$$('input[name=cat]')[0].checked = true;
    Hub.$$('input[name=price]')[0].checked = true;
    Hub.$('#f-flash').checked = false;
    Hub.$('#sort').value = 'popular';
    const s = Hub.$('#search-input'); if (s) s.value = '';
    load();
  }

  Hub.$$('input[name=cat]').forEach(r => r.onchange = () => { state.category = r.value; state.q = ''; load(); });
  Hub.$$('input[name=price]').forEach(r => r.onchange = () => { state.price = r.value; load(); });
  Hub.$('#f-flash').onchange = e => { state.flash = e.target.checked; load(); };
  Hub.$('#sort').onchange = e => { state.sort = e.target.value; load(); };
  Hub.$('#clear').onclick = clear;
  Hub.$('#ftoggle').onclick = () => Hub.$('#filters').classList.toggle('open');
  load();
})();
