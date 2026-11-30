'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const money = cents => (cents / 100).toLocaleString('en-US', {style: 'currency', currency: 'USD'});
  const namedDay = day => new Date(day + 'T12:00:00').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
  const message = text => { $('quoteStatus').textContent = text; };
  let db, records = [], editing = null;
  function element(tag, text, cls) {
    const node = document.createElement(tag); node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function paymentField() {
    const paid = $('stage').value === 'Paid';
    $('paymentField').hidden = !paid; $('received').required = paid;
  }
  function reset() {
    editing = null; $('quoteForm').reset(); $('due').value = VeyzaQuotes.localDay();
    $('formTitle').textContent = 'Add a quote'; $('saveQuote').textContent = 'Save quote';
    $('cancelEdit').hidden = true; paymentField();
  }
  function edit(record) {
    editing = {...record}; $('reference').value = record.ref; $('due').value = record.due;
    $('quoted').value = (record.quoted / 100).toFixed(2); $('stage').value = record.stage;
    $('received').value = record.paid == null ? '' : (record.paid / 100).toFixed(2);
    $('formTitle').textContent = 'Edit quote'; $('saveQuote').textContent = 'Save changes';
    $('cancelEdit').hidden = false; paymentField(); $('reference').focus();
  }
  function draw() {
    const today = VeyzaQuotes.localDay(), selected = $('filter').value;
    const due = r => r.stage === 'Awaiting reply' && r.due <= today;
    const total = VeyzaQuotes.totals(records, today);
    $('dueCount').textContent = total.due; $('openAmount').textContent = money(total.open); $('paidAmount').textContent = money(total.paid);
    const showing = records.filter(r => selected === 'all' || (selected === 'due' ? due(r) : r.stage === selected))
      .sort((a, b) => Number(due(b)) - Number(due(a)) || a.due.localeCompare(b.due) || a.ref.localeCompare(b.ref));
    const list = $('quoteList'); list.replaceChildren();
    if (!showing.length) {
      const blank = element('div', '', 'empty-list');
      blank.append(element('strong', records.length ? 'No quotes match this view.' : 'Your first quote goes here.'),
        element('p', records.length ? 'Choose another view to see your other quotes.' : 'Enter an estimate you already sent. Its follow-up date will appear here.'));
      list.append(blank); return;
    }
    for (const r of showing) {
      const row = element('article', '', 'quote-row'), left = element('div', ''), right = element('div', '', 'quote-numbers');
      left.append(element('h3', r.ref), element('p', r.stage === 'Awaiting reply' ? 'Follow up ' + namedDay(r.due) : r.stage));
      if (due(r)) left.append(element('span', r.due < today ? 'Past due' : 'Due today', 'due-tag'));
      right.append(element('strong', money(r.stage === 'Paid' ? r.paid : r.quoted)),
        element('small', r.stage === 'Paid' ? 'Received' : 'Quoted'));
      const button = element('button', 'Edit', 'secondary small'); button.type = 'button'; button.setAttribute('aria-label', 'Edit ' + r.ref);
      button.addEventListener('click', () => edit(r)); row.append(left, right, button); list.append(row);
    }
  }
  async function refresh() { records = await db.all(); draw(); }
  $('stage').addEventListener('change', paymentField);
  $('cancelEdit').addEventListener('click', () => { reset(); $('reference').focus(); });
  $('filter').addEventListener('change', draw);
  $('quoteForm').addEventListener('submit', async event => {
    event.preventDefault(); if (!db || $('saveQuote').disabled) return;
    $('saveQuote').disabled = true;
    try {
      const record = {id: editing?.id || crypto.randomUUID(), ref: $('reference').value,
        quoted: VeyzaQuotes.cents($('quoted').value), due: $('due').value, stage: $('stage').value,
        paid: $('stage').value === 'Paid' ? VeyzaQuotes.cents($('received').value) : null};
      await db.save(record, editing?.rev || 0); $('filter').value = 'all'; reset(); await refresh(); message(record.ref.trim() + ' saved on this device.');
    } catch (error) { message(error.message); await refresh(); }
    finally { $('saveQuote').disabled = false; }
  });
  $('backup').addEventListener('click', async () => {
    if (!db) return;
    try {
      const data = JSON.stringify({format: 'askveyza-quotes-v1', quotes: await db.all()}, null, 2);
      const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
      const link = document.createElement('a'); link.href = url; link.download = 'askveyza-quotes-' + VeyzaQuotes.localDay() + '.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); message('Backup prepared. Keep it somewhere private.');
    } catch { message('Could not prepare a backup. Try again on this device.'); }
  });
  $('restore').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!db || !file) return;
    try {
      if (file.size > 4e6) throw new Error('Choose a backup smaller than 4 MB.');
      const report = await db.restore(JSON.parse(await file.text())); await refresh();
      message('Restored ' + report.added + ' quotes. Skipped ' + report.skipped + ' existing or duplicate records.');
    } catch { message('This backup could not be restored. Your saved quotes are still here.'); }
    finally { event.target.value = ''; }
  });
  window.addEventListener('focus', () => { if (db) refresh().catch(() => message('Could not refresh saved quotes.')); });
  async function start() {
    try { db = await VeyzaQuotes.open(); reset(); await refresh(); $('saveQuote').disabled = false; }
    catch { message('Browser storage is unavailable here. Open this tool in a regular browser window to save quotes.'); }
  }
  start();
})();
