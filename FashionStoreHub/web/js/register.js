/* Register page: checks every field in the browser first, then the server checks again */
(async function () {
  await Hub.init('auth');
  if (Hub.user) return Hub.go('index.html');

  const demo = [{ shape: 'jacket', color: '#e8336d' }, { shape: 'watch', color: '#ffb000' }, { shape: 'tshirt', color: '#ffffff' }];
  Hub.$('#floaters').innerHTML = demo.map((p, i) => `<div style="--r:${(i - 1) * 9}deg">${Hub.art(p).replace(/style="[^"]*"/, 'style="background:none"')}</div>`).join('');

  const rules = {
    name: v => v.trim().length >= 2 ? '' : 'Enter your full name',
    email: v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? '' : 'Enter a valid email address',
    phone: v => /^[6-9]\d{9}$/.test(v) ? '' : 'Enter a 10-digit mobile number',
    password: v => v.length >= 6 ? '' : 'Use at least 6 characters',
    confirm: v => v === Hub.$('#password').value ? '' : 'Passwords do not match'
  };
  const check = id => {
    const msg = rules[id](Hub.$('#' + id).value);
    Hub.$(`[data-for="${id}"]`).textContent = msg;
    return !msg;
  };
  Object.keys(rules).forEach(id => Hub.$('#' + id).addEventListener('blur', () => check(id)));
  Hub.$('#phone').addEventListener('input', e => e.target.value = e.target.value.replace(/\D/g, ''));

  Hub.$('#register-form').onsubmit = async e => {
    e.preventDefault();
    const ok = Object.keys(rules).map(check).every(Boolean);   // check ALL fields (map, not some)
    if (!ok) return;
    const btn = Hub.$('#submit-btn'), err = Hub.$('#form-error');
    err.classList.add('hide');
    btn.disabled = true; btn.textContent = 'Creating account...';
    try {
      const r = await Hub.api('auth/register', { method: 'POST', body: {
        name: Hub.$('#name').value, email: Hub.$('#email').value, phone: Hub.$('#phone').value, password: Hub.$('#password').value } });
      Hub.setToken(r.token);
      Hub.go(Hub.param('next') || 'index.html');
    } catch (ex) {
      err.textContent = ex.message; err.classList.remove('hide');
      btn.disabled = false; btn.textContent = 'Create account';
    }
  };
})();
