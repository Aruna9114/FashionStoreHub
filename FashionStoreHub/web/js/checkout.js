/* Checkout page: address + payment method + place order.
   PAYMENT IS A DEMO: nothing is charged and card numbers are never sent to our server.
   Only a short label such as "VISA ending 1111" is saved with the order. */
(async function () {
  await Hub.init('checkout');
  if (!Hub.requireLogin()) return;

  const opts = JSON.parse(sessionStorage.getItem('hub_opts') || '{"coupon":"","coins":0}');
  const root = Hub.$('#checkout-root');
  let pay = 'UPI';                       // selected payment method
  let bank = '', wallet = '';            // selected bank / wallet
  let summary = null;

  const methods = [
    ['UPI', 'UPI', 'upi'], ['CARD', 'Credit / Debit card', 'card'], ['NETBANKING', 'Net banking', 'bank'],
    ['WALLET', 'Wallets', 'wallet'], ['COD', 'Cash on delivery', 'cash']
  ];
  const banks = ['State Bank', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Bank', 'Canara Bank', 'Bank of Baroda', 'Union Bank'];
  const wallets = ['PhonePe', 'Paytm', 'Amazon Pay', 'MobiKwik'];
  const saved = JSON.parse(localStorage.getItem('hub_addr') || '{}');

  // ---------- load cart + price summary (the price depends on the payment method because of the COD fee) ----------
  async function loadSummary() {
    const r = await Hub.api(`cart?coupon=${encodeURIComponent(opts.coupon)}&coins=${opts.coins}&pay=${pay}`);
    if (!r.items.length) { Hub.go('cart.html'); return null; }
    summary = r.summary;
    return r;
  }
  const cart = await loadSummary();
  if (!cart) return;

  root.innerHTML = `
  <div class="cart-layout">
    <div>
      <div class="card" style="margin-bottom:20px">
        <h3 style="margin-bottom:14px">Delivery address</h3>
        <div class="row2">
          <div class="field"><label for="a-name">Full name</label><input id="a-name" value="${Hub.esc(saved.name || Hub.user.name)}"></div>
          <div class="field"><label for="a-phone">Mobile number</label><input id="a-phone" maxlength="10" value="${Hub.esc(saved.phone || Hub.user.phone)}"></div>
        </div>
        <div class="field"><label for="a-address">Address (house no, street, area)</label><textarea id="a-address" rows="2">${Hub.esc(saved.address || '')}</textarea></div>
        <div class="row3">
          <div class="field"><label for="a-pin">Pincode</label><input id="a-pin" maxlength="6" inputmode="numeric" value="${Hub.esc(saved.pincode || localStorage.getItem('hub_pin') || '')}"></div>
          <div class="field"><label for="a-city">City</label><input id="a-city" value="${Hub.esc(saved.city || '')}"></div>
          <div class="field"><label for="a-state">State</label><input id="a-state" value="${Hub.esc(saved.state || '')}"></div>
        </div>
        <div id="delivery"></div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:14px">Payment method</h3>
        <div class="pay-layout">
          <div class="pay-tabs" id="pay-tabs">${methods.map(m => `<button data-m="${m[0]}" class="${m[0] === pay ? 'on' : ''}">${Hub.ic(m[2])}${m[1]}</button>`).join('')}</div>
          <div class="pay-panel" id="pay-panel"></div>
        </div>
      </div>
    </div>

    <aside class="card summary" id="sum"></aside>
  </div>`;

  // ---------- price box on the right ----------
  function drawSummary() {
    const s = summary;
    Hub.$('#sum').innerHTML = `
      <h3 style="margin-bottom:10px">Order summary</h3>
      ${cart.items.map(i => `<div class="line"><span>${Hub.esc(i.name)} <small class="muted">× ${i.qty}</small></span><span>${Hub.money(i.price * i.qty)}</span></div>`).join('')}
      <div style="border-top:1px solid var(--line);margin:8px 0"></div>
      ${s.coupon_discount ? `<div class="line green"><span>Coupon (${s.coupon_code})</span><span>− ${Hub.money(s.coupon_discount)}</span></div>` : ''}
      ${s.coins_used ? `<div class="line green"><span>Hub Coins</span><span>− ${Hub.money(s.coins_used)}</span></div>` : ''}
      <div class="line"><span>Delivery</span><span>${s.delivery_fee ? Hub.money(s.delivery_fee) : '<b class="green">FREE</b>'}</span></div>
      ${s.cod_fee ? `<div class="line"><span>Cash on delivery fee</span><span>${Hub.money(s.cod_fee)}</span></div>` : ''}
      <div class="line total"><span>Total</span><span>${Hub.money(s.total)}</span></div>
      <p class="muted" style="margin:6px 0 14px;font-size:13px">You will earn ${s.coins_earned} Hub Coins on this order.</p>
      <button class="btn btn-primary btn-block" id="place">${pay === 'COD' ? 'Place order' : 'Pay ' + Hub.money(s.total)}</button>
      <p class="muted" style="font-size:12px;margin-top:10px;text-align:center">By placing the order you agree to our terms. 7-day easy returns.</p>`;
    Hub.$('#place').onclick = placeOrder;
  }

  // ---------- the panel that changes with the payment method ----------
  function drawPanel() {
    const p = Hub.$('#pay-panel');
    if (pay === 'UPI') {
      p.innerHTML = `<div class="demo-note">Demo mode. Type any UPI ID like <b>name@upi</b>. No money is charged.</div>
        <div class="upi-apps"><button data-s="@okaxis">Google Pay</button><button data-s="@ybl">PhonePe</button><button data-s="@paytm">Paytm</button></div>
        <div class="field"><label for="upi">UPI ID</label><input id="upi" placeholder="yourname@upi" autocomplete="off"><div class="error" id="upi-err"></div></div>`;
      Hub.$$('.upi-apps button', p).forEach(b => b.onclick = () => {
        const v = Hub.$('#upi').value.split('@')[0] || (Hub.user.name.split(' ')[0].toLowerCase());
        Hub.$('#upi').value = v + b.dataset.s;
      });
    } else if (pay === 'CARD') {
      p.innerHTML = `<div class="demo-note">Demo mode. Use test card <b>4111 1111 1111 1111</b>, any future date and any 3-digit CVV.</div>
        <div class="field"><label for="c-num">Card number</label><input id="c-num" inputmode="numeric" maxlength="19" placeholder="1234 5678 9012 3456" autocomplete="off"><div class="hint" id="c-brand"></div><div class="error" id="c-err"></div></div>
        <div class="field"><label for="c-name">Name on card</label><input id="c-name" placeholder="As printed on the card"></div>
        <div class="row2">
          <div class="field"><label for="c-exp">Expiry (MM/YY)</label><input id="c-exp" maxlength="5" placeholder="MM/YY" inputmode="numeric"></div>
          <div class="field"><label for="c-cvv">CVV</label><input id="c-cvv" maxlength="3" type="password" inputmode="numeric" placeholder="123"></div>
        </div>`;
      Hub.$('#c-num').oninput = e => {
        const d = e.target.value.replace(/\D/g, '').slice(0, 16);
        e.target.value = d.replace(/(.{4})/g, '$1 ').trim();
        Hub.$('#c-brand').textContent = cardBrand(d) ? cardBrand(d) + ' card' : '';
      };
      Hub.$('#c-exp').oninput = e => {
        let d = e.target.value.replace(/\D/g, '').slice(0, 4);
        e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
      };
    } else if (pay === 'NETBANKING') {
      p.innerHTML = `<p class="muted" style="margin-bottom:12px">Choose your bank. You would normally be taken to the bank's page.</p>
        <div class="bank-grid">${banks.map(b => `<button data-bank="${b}" class="${b === bank ? 'on' : ''}">${b}</button>`).join('')}</div>`;
      Hub.$$('[data-bank]', p).forEach(b => b.onclick = () => { bank = b.dataset.bank; drawPanel(); });
    } else if (pay === 'WALLET') {
      p.innerHTML = `<p class="muted" style="margin-bottom:12px">Pay with your wallet balance.</p>
        <div class="wallet-grid">${wallets.map(w => `<button data-wallet="${w}" class="${w === wallet ? 'on' : ''}">${w}</button>`).join('')}</div>`;
      Hub.$$('[data-wallet]', p).forEach(b => b.onclick = () => { wallet = b.dataset.wallet; drawPanel(); });
    } else {
      p.innerHTML = `<h4>Cash on delivery</h4><p class="muted" style="margin:6px 0 12px">Pay in cash or UPI to the delivery partner when your parcel arrives.</p>
        <p>A handling fee of <b>${Hub.money(40)}</b> is added to your total.</p>
        <p class="muted" style="margin-top:8px">Pay online instead to skip this fee.</p>`;
    }
  }

  const cardBrand = d => d[0] === '4' ? 'VISA' : /^5[1-5]/.test(d) ? 'Mastercard' : d[0] === '3' ? 'Amex' : d[0] === '6' ? 'RuPay' : '';
  // Luhn check: the standard way to test whether a card number is valid
  const luhn = num => {
    let sum = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) { let n = +num[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; }
    return sum % 10 === 0;
  };

  Hub.$$('#pay-tabs button').forEach(b => b.onclick = async () => {
    pay = b.dataset.m;
    Hub.$$('#pay-tabs button').forEach(x => x.classList.toggle('on', x === b));
    drawPanel();
    await loadSummary();      // COD fee appears / disappears
    drawSummary();
  });

  // ---------- delivery date for the pincode ----------
  async function checkPin() {
    const pin = Hub.$('#a-pin').value.trim();
    if (pin.length !== 6) { Hub.$('#delivery').innerHTML = ''; return; }
    try {
      const r = await Hub.api('delivery?pincode=' + pin);
      if (!Hub.$('#a-city').value && r.city !== 'Your area') Hub.$('#a-city').value = r.city;
      Hub.$('#delivery').innerHTML = `<div class="delivery-result">${Hub.ic('truck').replace('<svg', '<svg width="18" style="display:inline;vertical-align:-3px"')} Estimated delivery by <b>${r.label}</b> (${r.days} days) ${r.express ? '<span class="chip chip-green">Express</span>' : ''}</div>`;
    } catch (e) { Hub.$('#delivery').innerHTML = `<div class="delivery-result" style="background:rgba(214,40,57,.1)">${Hub.esc(e.message)}</div>`; }
  }
  Hub.$('#a-pin').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); checkPin(); };
  Hub.$('#a-phone').oninput = e => e.target.value = e.target.value.replace(/\D/g, '');

  // ---------- validate, "pay", and save the order ----------
  function fail(msg, el) { Hub.toast(msg, 'error'); el?.focus(); return null; }

  /** Returns the short label to store (never the real card number), or null if the details are wrong. */
  function paymentDetail() {
    if (pay === 'COD') return '';
    if (pay === 'UPI') {
      const v = Hub.$('#upi').value.trim();
      return /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(v) ? v : fail('Enter a valid UPI ID like name@upi', Hub.$('#upi'));
    }
    if (pay === 'CARD') {
      const num = Hub.$('#c-num').value.replace(/\s/g, ''), exp = Hub.$('#c-exp').value, cvv = Hub.$('#c-cvv').value;
      if (num.length < 15 || !luhn(num)) return fail('Card number is not valid', Hub.$('#c-num'));
      if (!Hub.$('#c-name').value.trim()) return fail('Enter the name on the card', Hub.$('#c-name'));
      const m = exp.match(/^(\d\d)\/(\d\d)$/);
      const now = new Date();
      if (!m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1]) <= now) return fail('Card expiry is not valid', Hub.$('#c-exp'));
      if (!/^\d{3}$/.test(cvv)) return fail('Enter the 3-digit CVV', Hub.$('#c-cvv'));
      return (cardBrand(num) || 'Card') + ' ending ' + num.slice(-4);
    }
    if (pay === 'NETBANKING') return bank || fail('Choose your bank');
    return wallet || fail('Choose a wallet');
  }

  async function placeOrder() {
    const addr = {
      name: Hub.$('#a-name').value.trim(), phone: Hub.$('#a-phone').value.trim(), address: Hub.$('#a-address').value.trim(),
      pincode: Hub.$('#a-pin').value.trim(), city: Hub.$('#a-city').value.trim(), state: Hub.$('#a-state').value.trim()
    };
    if (addr.name.length < 2) return fail('Enter the receiver\'s name', Hub.$('#a-name'));
    if (!/^[6-9]\d{9}$/.test(addr.phone)) return fail('Enter a valid 10-digit mobile number', Hub.$('#a-phone'));
    if (addr.address.length < 5) return fail('Enter your full address', Hub.$('#a-address'));
    if (!/^[1-9]\d{5}$/.test(addr.pincode)) return fail('Enter a valid 6-digit pincode', Hub.$('#a-pin'));
    if (!addr.city || !addr.state) return fail('Enter your city and state', Hub.$(addr.city ? '#a-state' : '#a-city'));
    const detail = paymentDetail();
    if (detail === null) return;

    localStorage.setItem('hub_addr', JSON.stringify(addr));
    document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="overlay"><div><div class="spinner"></div><h3>${pay === 'COD' ? 'Placing your order...' : 'Processing your payment...'}</h3><p>Please do not close this page</p></div></div>`);
    try {
      await new Promise(r => setTimeout(r, pay === 'COD' ? 700 : 1800));   // pretend to talk to the bank
      const r = await Hub.api('orders', { method: 'POST', body: { ...addr, payment_method: pay, payment_detail: detail, coupon: opts.coupon, use_coins: opts.coins } });
      sessionStorage.removeItem('hub_opts');
      Hub.go('track.html?new=1&id=' + r.order_id);
    } catch (e) {
      Hub.$('#overlay').remove();
      Hub.toast(e.message, 'error');
    }
  }

  drawPanel();
  drawSummary();
  checkPin();
})();
