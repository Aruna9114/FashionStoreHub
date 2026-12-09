/* Login page */
(async function () {
  await Hub.init('auth');
  if (Hub.user) return Hub.go('index.html');

  const next = Hub.param('next');
  if (next) Hub.$('#reg-link').href = 'register.html?next=' + encodeURIComponent(next);

  // decorative pictures on the left
  const demo = [{ shape: 'dress', color: '#ffb000' }, { shape: 'shoe', color: '#12a574' }, { shape: 'bag', color: '#ffffff' }];
  Hub.$('#floaters').innerHTML = demo.map((p, i) => `<div style="--r:${(i - 1) * 9}deg">${Hub.art(p).replace(/style="[^"]*"/, 'style="background:none"')}</div>`).join('');

  Hub.$('#show-pw').onclick = e => {
    const pw = Hub.$('#password');
    pw.type = pw.type === 'password' ? 'text' : 'password';
    e.target.textContent = pw.type === 'password' ? 'Show' : 'Hide';
  };

  Hub.$('#login-form').onsubmit = async e => {
    e.preventDefault();
    const err = Hub.$('#form-error'), btn = Hub.$('#submit-btn');
    err.classList.add('hide');
    const email = Hub.$('#email').value.trim(), password = Hub.$('#password').value;
    if (!email || !password) { err.textContent = 'Enter your email and password'; err.classList.remove('hide'); return; }
    btn.disabled = true; btn.textContent = 'Logging in...';
    try {
      const r = await Hub.api('auth/login', { method: 'POST', body: { email, password } });
      Hub.setToken(r.token);
      Hub.go(next || 'index.html');
    } catch (ex) {
      err.textContent = ex.message; err.classList.remove('hide');
      btn.disabled = false; btn.textContent = 'Login';
    }
  };
})();
