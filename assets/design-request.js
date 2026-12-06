(() => {
  const form = document.querySelector('form[data-kind]');
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('[type=submit]');
  form.hidden = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    const data = new FormData(form);
    const field = key => String(data.get(key) || '').trim();
    const business = field('business');
    const message = [
      'Website design request for ' + business,
      'Contact: ' + field('contact'),
      'Existing website or profile: ' + (field('website') || 'None supplied'),
      'Customer goal: ' + field('details'),
      'Design direction: ' + (field('style') || 'Open to suggestions'),
      'Source: Ask.Veyza design request form'
    ].join('\n');
    const payload = {kind:form.dataset.kind,business,email:field('email'),message,trap:field('trap')};
    submit.disabled = true;
    status.textContent = 'Sending…';
    try {
      const response = await fetch('/api/inquiry', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload),signal:AbortSignal.timeout(18000)});
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error(result.error || 'Delivery could not be confirmed.');
      form.reset();
      status.textContent = 'Your design request was accepted for delivery to Violetta. She’ll reply to the email you entered.';
    } catch (error) {
      status.textContent = (error.name === 'TimeoutError' ? 'We could not confirm delivery in time.' : error.message) + ' Your details are still here. ';
      const link = document.createElement('a');
      link.textContent = 'Email your request directly';
      link.href = 'mailto:violetta@askveyza.com?subject=' + encodeURIComponent('Website design request') + '&body=' + encodeURIComponent(message);
      status.append(link);
    } finally { submit.disabled = false; }
  });
})();
