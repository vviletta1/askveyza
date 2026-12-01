'use strict';

// Amounts are stored as integer cents. A paid amount comes from the owner.
const VeyzaQuotes = (() => {
  const stages = ['Awaiting reply', 'Booked', 'Paid', 'Closed'];
  const keyOf = value => value.trim().toLowerCase();
  const asDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  function cents(value) {
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(String(value).trim())) throw new Error('Enter a dollar amount with up to two decimal places.');
    return Math.round(Number(value) * 100);
  }
  function localDay(now = new Date()) {
    const pad = x => String(x).padStart(2, '0');
    return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
  }
  function validate(record) {
    const amount = value => Number.isSafeInteger(value) && value >= 0 && value < 100000000000;
    if (!record || typeof record.id !== 'string' || !/^[\w-]{1,80}$/.test(record.id)
      || typeof record.ref !== 'string' || !record.ref.trim() || record.ref.length > 60
      || !amount(record.quoted) || !asDay(record.due) || !stages.includes(record.stage)
      || (record.stage === 'Paid' ? !amount(record.paid) : record.paid !== null)
      || !Number.isSafeInteger(record.rev) || record.rev < 1) throw new Error('The quote has an invalid reference, date, status or amount.');
    return {id: record.id, ref: record.ref.trim(), key: keyOf(record.ref), due: record.due,
      stage: record.stage, quoted: record.quoted, paid: record.paid, rev: record.rev};
  }
  function totals(records, today = localDay()) {
    const total = {due: 0, open: 0, paid: 0};
    for (const record of records) {
      if (record.stage === 'Awaiting reply') {
        total.open += record.quoted;
        if (record.due <= today) total.due++;
      }
      if (record.stage === 'Paid') total.paid += record.paid;
    }
    return total;
  }
  async function open() {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('askveyza-quote-book', 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore('quotes', {keyPath: 'id'});
        store.createIndex('reference', 'key', {unique: true});
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.onversionchange = () => db.close();
    function transaction(mode, work) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction('quotes', mode);
        let value, issue;
        tx.oncomplete = () => resolve(value);
        tx.onabort = () => reject(issue || (tx.error?.name === 'ConstraintError'
          ? new Error('That quote reference is already in use.') : new Error('The change could not be saved on this device.')));
        work(tx.objectStore('quotes'), result => { value = result; }, error => { issue = error; tx.abort(); });
      });
    }
    function save(draft, expectedRevision = 0) {
      const record = validate({...draft, rev: expectedRevision + 1});
      return transaction('readwrite', (store, done, fail) => {
        const request = store.get(record.id);
        request.onsuccess = () => {
          if ((request.result?.rev || 0) !== expectedRevision) return fail(new Error('This quote changed in another tab. Reopen it before editing.'));
          const change = store.put(record);
          change.onsuccess = () => done(record);
        };
      });
    }
    function restore(backup) {
      if (backup?.format !== 'askveyza-quotes-v1' || !Array.isArray(backup.quotes) || backup.quotes.length > 10000) throw new Error('Choose an Ask.Veyza quote backup with up to 10,000 records.');
      const records = backup.quotes.map(validate);
      return transaction('readwrite', (store, done) => {
        const request = store.getAll();
        request.onsuccess = () => {
          const ids = new Set(request.result.map(r => r.id)), keys = new Set(request.result.map(r => r.key));
          let added = 0;
          for (const r of records) {
            if (ids.has(r.id) || keys.has(r.key)) continue;
            store.add(r); ids.add(r.id); keys.add(r.key); added++;
          }
          done({added, skipped: records.length - added});
        };
      });
    }
    return {save, restore, all: () => transaction('readonly', (store, done) => {
      const read = store.getAll(); read.onsuccess = () => done(read.result);
    })};
  }
  return {stages, cents, localDay, validate, totals, open};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = VeyzaQuotes;
