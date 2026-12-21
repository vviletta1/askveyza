(function () {
  'use strict';
  const $ = (s) => document.querySelector(s), form = $('#inquiryForm'); if (!form) return;
  const status = $('#iqStatus'), button = $('#iqSend'), mail = $('#iqMail');
  let direct = false, busy = false;
  const v = (id) => ($('#' + id).value || '').trim();
  const picked = () => [...form.querySelectorAll('input[name=svc]:checked')].map((c) => c.value);

  // Preselect from the link, e.g. /inquiry?want=cake or ?want=screen-share,website
  const map = {website: 'A new website', redesign: 'Website redesign or updates', cake: 'Cake Studio (3D cake designer)', 'screen-share': 'Live screen-share help', review: 'Free website review', reviews: 'Google reviews help', seo: 'SEO and local visibility', security: 'Website security', quotes: 'Quote follow-up', ads: 'Ads and social content'};
  try { (new URLSearchParams(location.search).get('want') || '').split(',').forEach((k) => { const val = map[k.trim()]; if (val) { const box = form.querySelector(`input[name=svc][value="${val}"]`); if (box) box.checked = true; } }); } catch (e) {}

  function message() {
    const list = picked();
    return [
      'New inquiry from askveyza.com',
      '',
      'Interested in:',
      ...list.map((x) => '- ' + x),
      '',
      'Business: ' + v('iqBusiness'),
      'Name: ' + v('iqName'),
      'Email: ' + v('iqEmail'),
      ...(v('iqPhone') ? ['Phone: ' + v('iqPhone')] : []),
      ...(v('iqWebsite') ? ['Website: ' + v('iqWebsite')] : []),
      'Best way to reach: ' + $('#iqReach').value,
      ...(v('iqMessage') ? ['', 'Notes:', v('iqMessage')] : [])
    ].join('\n');
  }
  function updateMail() { mail.href = 'mailto:violetta@askveyza.com?subject=' + encodeURIComponent('Ask.Veyza inquiry: ' + (v('iqBusiness') || 'my business')) + '&body=' + encodeURIComponent(message()); }
  form.addEventListener('input', updateMail); form.addEventListener('change', () => { $('#svcError').hidden = picked().length > 0; updateMail(); }); updateMail();

  fetch('/api/inquiry', {signal: AbortSignal.timeout(5000)}).then((r) => (r.ok ? r.json() : null)).then((d) => {
    direct = d && d.enabled === true;
    button.textContent = direct ? 'Send my inquiry →' : 'Prepare my email →';
    if (!direct) status.textContent = 'Your email app will open with everything filled in. Just press send.';
  }).catch(() => { button.textContent = 'Prepare my email →'; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (busy) return;
    const none = picked().length === 0; $('#svcError').hidden = !none;
    if (none) { $('#svcError').scrollIntoView({block: 'center'}); return; }
    if (!form.reportValidity()) return;
    updateMail();
    if (!direct) { status.textContent = 'Your email app is opening. Review it and press send. Nothing has been sent from this page yet.'; location.href = mail.href; return; }
    busy = true; button.disabled = true; status.textContent = 'Sending your inquiry…';
    try {
      const r = await fetch('/api/inquiry', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({kind: 'service_inquiry', business: v('iqBusiness'), email: v('iqEmail'), trap: $('#iqTrap').value, message: message()}), signal: AbortSignal.timeout(15000)});
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok !== true) throw new Error(d.error || 'We couldn’t confirm delivery. Please use “Open my email app instead”.');
      status.textContent = 'Thank you! Your inquiry was sent to Ask.Veyza. We’ll reply to ' + v('iqEmail') + '.';
      form.querySelectorAll('input:not([type=checkbox]),textarea').forEach((x) => { if (x.id !== 'iqTrap') x.value = ''; });
      form.querySelectorAll('input[type=checkbox]').forEach((x) => { x.checked = false; });
    } catch (err) {
      status.textContent = err.name === 'TimeoutError' ? 'We couldn’t confirm delivery. Your answers are still here. Please use “Open my email app instead”.' : err.message;
    } finally { busy = false; button.disabled = false; }
  });
})();
