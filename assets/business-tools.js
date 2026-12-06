(() => {
  const customer = document.querySelector('#customer');
  const business = document.querySelector('#business');
  const buttons = [...document.querySelectorAll('[data-demo]')];
  function note(text) {
    const p = document.createElement('p');
    p.textContent = text;
    customer.append(p);
  }
  function action(text, onClick) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = text; button.onclick = onClick;
    customer.append(button);
  }
  function choice(label, options) {
    const wrapper = document.createElement('label'), select = document.createElement('select');
    wrapper.textContent = label;
    options.forEach(option => select.add(new Option(option,option)));
    wrapper.append(select); customer.append(wrapper); return select;
  }
  function start(mode) {
    customer.replaceChildren();
    buttons.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.demo === mode)));
    if (mode === 'quote') {
      const service = choice('Which lawn service do you need?', ['Weekly mowing','Seasonal cleanup']);
      const reply = choice('How should the business reply?', ['Email','Phone call']);
      business.textContent = 'Your sample inbox is empty.';
      action('Send sample quote request', () => {
        business.textContent = 'New sample inquiry from Jordan. Service requested: '+service.value+'. Preferred reply: '+reply.value+'. Your next step is to follow up with an estimate.';
        customer.replaceChildren();note('Your sample request is complete.');action('Try another request',()=>start(mode));
      });
    } else {
      note('Imagine you’re on the phone with a bakery. You want help choosing a pickup time.');
      business.textContent = 'Your staff member is waiting for the customer to ask for help.';
      action('Try asking for help', () => {
        customer.replaceChildren();note('Sample help code: 482 613. In a real session, you would read the code to the staff member on the phone.');
        business.textContent = 'The staff member uses the code to join after the customer approves.';
        action('Allow practice help', () => {
          customer.replaceChildren();const pickup=choice('The staff member points here. Which pickup time works?', ['Friday morning','Saturday afternoon']);
          business.textContent = 'Your staff member points to the pickup choices. The customer makes the selection.';
          action('Choose pickup and end help',()=>{business.textContent='Practice session ended. The customer selected '+pickup.value+'.';customer.replaceChildren();note('You ended the practice session.');action('Try again',()=>start(mode));});
        });
        action('Cancel',()=>start(mode));
      });
    }
  }
  buttons.forEach(b=>b.onclick=()=>start(b.dataset.demo));
  start(location.hash==='#live-help'?'help':'quote');
})();
