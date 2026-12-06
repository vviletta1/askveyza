(() => {
  'use strict';
  let installed = false;
  function attach(root, license) {
    if (!root || !license || installed) return;
    installed = true;
    const details = document.createElement('details');
    const title = document.createElement('summary');
    title.textContent = 'Get help on this ordering page';
    const info = document.createElement('p');
    info.textContent = 'Already speaking with the shop? Create a code and give it to the staff member helping you. They can point to choices while you do the clicking. End help whenever you like.';
    const start = document.createElement('button');
    const stop = document.createElement('button');
    start.type = stop.type = 'button';
    start.textContent = 'Create my help code';
    stop.textContent = 'End help';
    stop.hidden = true;
    const status = document.createElement('p');
    status.setAttribute('role','status');
    status.setAttribute('data-order-private','');
    let sdk;
    async function disconnect() {
      if (!sdk) return;
      try { const session = await sdk.currentSession; if (session) await session.end(); }
      finally { await sdk.stop(); }
    }
    start.onclick = async () => {
      start.disabled = true;
      status.textContent = 'Preparing your code…';
      try {
        sdk = (await import('https://js.cobrowse.io/CobrowseIO.mjs')).default;
        sdk.license = license;
        sdk.capabilities = ['laser','drawing'];
        sdk.redactedViews = ['input','textarea','select','iframe','[contenteditable]','[data-order-private]'];
        await sdk.start();
        const code = await sdk.createSessionCode();
        status.textContent = 'Your help code is ' + code;
        stop.hidden = false;
      } catch {
        await disconnect().catch(() => {});
        status.textContent = 'Live help could not start. Please contact the shop directly.';
        start.disabled = false;
      }
    };
    stop.onclick = async () => {
      stop.disabled = true;
      try {
        await disconnect();
        status.textContent = 'Help ended.';
        start.disabled = false;
        stop.hidden = true;
      } catch { status.textContent = 'Close this page to end help.'; }
      finally { stop.disabled = false; }
    };
    details.append(title,info,start,stop,status);
    root.append(details);
  }
  window.AskVeyzaOrderingHelp = { attach };
  document.querySelectorAll('[data-order-help]').forEach(root => attach(root,root.dataset.license));
})();
