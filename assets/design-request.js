(() => {
  const form = document.querySelector('form[data-kind]');
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('[type=submit]');
  const params = new URLSearchParams(location.search);
  const setup = params.get('request') === 'setup';
  const names = {cake:'Cake designer',quote:'Customer quote form',help:'Live ordering help',walkthrough:'Business tools walkthrough'};
  const selected = [...new Set(params.getAll('tool'))].filter(key=>Object.hasOwn(names,key)).map(key=>names[key]);
  if(setup){
    document.title='Request tool setup | Ask.Veyza';
    document.querySelector('h1').textContent='Request tool setup';
    document.querySelector('.overline').textContent='Ask.Veyza business tools';
    document.querySelector('.caption').textContent='Tell us about your business. We’ll confirm your tools, subscription coverage, and next steps by email.';
    document.querySelectorAll('.caption')[1].hidden=true;
    form.elements.details.value=selected.length?'I’m interested in '+selected.join(', ')+'.':'';
    form.elements.style.closest('label').hidden=true;
    submit.textContent='Send setup request';
  }
  form.hidden = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    const data = new FormData(form);
    const field = key => String(data.get(key) || '').trim();
    const business = field('business');
    const message = [
      (setup?'Business tool setup for ':'Website design request for ') + business,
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
      status.textContent = 'Your request was accepted for delivery to Ask.Veyza. We’ll reply to the email you entered.';
    } catch (error) {
      status.textContent = (error.name === 'TimeoutError' ? 'We could not confirm delivery in time.' : error.message) + ' Your details are still here. ';
      const link = document.createElement('a');
      link.textContent = 'Email your request directly';
      link.href = 'mailto:violetta@askveyza.com?subject=' + encodeURIComponent(setup?'Business tool setup request':'Website design request') + '&body=' + encodeURIComponent(message);
      status.append(link);
    } finally { submit.disabled = false; }
  });
})();
