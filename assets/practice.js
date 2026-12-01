'use strict';
(() => {
  const $ = id => document.getElementById(id);
  document.querySelectorAll('button[data-size]').forEach(button => button.addEventListener('click', () => {
    $('device').dataset.size = button.dataset.size;
    document.querySelectorAll('button[data-size]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  }));
  function review() {
    const values = [$('service').value, $('reply').value].filter(Boolean);
    $('practiceReview').textContent = values.length ? values.join(' · ') : 'Your choices will appear here.';
  }
  $('practiceForm').addEventListener('change', review);
  $('practiceForm').addEventListener('submit', event => {
    event.preventDefault();
    const guide = document.querySelector('details[data-veyza-guide]'); guide.open = false;
    $('practiceStatus').textContent = 'Practice complete. You chose ' + $('service').value.toLowerCase() + ' and a reply by ' + $('reply').value.toLowerCase() + '. No request was sent.';
    $('practiceForm').hidden = true; guide.hidden = true; $('restart').hidden = false; $('restart').focus();
  });
  $('restart').addEventListener('click', () => {
    $('practiceForm').reset(); review(); $('practiceStatus').textContent = ''; $('restart').hidden = true; $('practiceForm').hidden = false;
    const guide = document.querySelector('details[data-veyza-guide]'); guide.hidden = false; guide.querySelector('summary').focus();
  });
  $('copyEmbed').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('embedCode').textContent); $('embedStatus').textContent = 'Installation example copied.'; }
    catch { const range = document.createRange(); range.selectNodeContents($('embedCode')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range); $('embedStatus').textContent = 'Example selected. Use your browser’s Copy command.'; }
  });
})();
