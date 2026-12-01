// A single-page, visitor-controlled guide. All instructions are written by the site owner.
(() => {
  'use strict';
  let active = null;
  function attach(guide) {
    const trigger = guide.querySelector('summary'), list = guide.querySelector('ol');
    if (!trigger || !list || guide.dataset.veyzaReady) return;
    guide.dataset.veyzaReady = 'true';
    function start() {
      if (!guide.open) { if (active?.guide === guide) active.stop(false); return; }
      if (active?.guide === guide) return;
      active?.stop(false);
      const steps = [...list.children].map(item => ({tip: item.textContent.trim(),
        target: document.getElementById(item.dataset.for || '')})).filter(s => s.target && s.tip && s.target.getClientRects().length);
      if (!steps.length) return; // The ordinary instructions remain readable.
      const panel = document.createElement('section'), heading = document.createElement('h3');
      const tip = document.createElement('p'), controls = document.createElement('div');
      panel.className = 'veyza-tip'; panel.setAttribute('aria-label', 'Step-by-step help');
      heading.tabIndex = -1; controls.className = 'veyza-tip-actions'; panel.append(heading, tip, controls);
      let index = 0, current = null;
      function button(label, fn) {
        const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = label;
        btn.addEventListener('click', fn); controls.append(btn); return btn;
      }
      const back = button('Back', () => show(index - 1));
      const forward = button('Next step', () => index === steps.length - 1 ? stop(true) : show(index + 1));
      button('End guide', () => stop(true));
      function show(n) {
        current?.classList.remove('veyza-step-current'); index = n; current = steps[n].target;
        current.before(panel); current.classList.add('veyza-step-current');
        heading.textContent = 'Step ' + (n + 1) + ' of ' + steps.length;
        tip.textContent = steps[n].tip;
        heading.setAttribute('aria-label', heading.textContent + '. ' + tip.textContent);
        back.disabled = n === 0; forward.textContent = n === steps.length - 1 ? 'Finish guide' : 'Next step';
        heading.focus({preventScroll: true}); panel.scrollIntoView({block: 'center', behavior: 'instant'});
      }
      function escape(event) { if (event.key === 'Escape') stop(true); }
      function stop(restoreFocus) {
        document.removeEventListener('keydown', escape); current?.classList.remove('veyza-step-current');
        list.hidden = false; panel.remove(); guide.open = false; active = null;
        if (restoreFocus && trigger.isConnected) trigger.focus();
      }
      list.hidden = true; active = {guide, stop}; document.addEventListener('keydown', escape); show(0);
    }
    guide.addEventListener('toggle', start);
    if (guide.open) start();
  }
  function init() { document.querySelectorAll('details[data-veyza-guide]').forEach(attach); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true}); else init();
})();
