'use strict';
(() => {
  const safeguards = [
    {id:'email', label:'Two-step sign-in for email', question:'Does everyone who uses business email need a second sign-in step?',
      action:'Turn on two-step sign-in for the owner email account, then for staff accounts.',
      verify:'Ask your email administrator which business accounts still allow a password alone.'},
    {id:'payments', label:'Changes to payment details', question:'Do you call a known number before changing where you send a supplier’s money?',
      action:'Agree on one rule with whoever pays invoices. Call the supplier using the number already on file before changing payment details.',
      verify:'Ask the person who pays invoices to walk you through the last change of bank details.'},
    {id:'backups', label:'A backup you can restore', question:'Have you opened a test copy of a file restored from a recent backup?',
      action:'Back up an important business folder. Restore one file to a separate location and check that it opens.',
      verify:'Ask whoever manages backups to show you a restored copy of one recent file.'},
    {id:'updates', label:'Software updates', question:'Does someone keep your work devices and website software up to date?',
      action:'Turn on automatic updates on work devices where available. Agree with your web host on who updates the site.',
      verify:'Check the update setting on a work device and ask your host who handles website updates.'},
    {id:'access', label:'Access when someone leaves', question:'Do you remove old staff or contractor access to the website, email and payment tools?',
      action:'Review who has access to those three services. Remove accounts that no longer need access.',
      verify:'Ask the owners of those three services for their current lists of users.'},
    {id:'recovery', label:'Recovery contacts', question:'Could you reach your bank, email provider and web host if your usual inbox stopped working?',
      action:'Keep trusted support numbers and your provider recovery instructions somewhere you can reach without your usual inbox.',
      verify:'Try finding the official contact details without opening your business email.'}
  ];
  const answerLabels = {yes:'In place', no:'Not yet', unsure:'Not sure'};
  function buildPlan(answers) {
    if (!answers || !safeguards.every(item => Object.hasOwn(answerLabels, answers[item.id]))) return null;
    const count = state => safeguards.filter(item => answers[item.id] === state).length;
    const actions = safeguards.filter(item => answers[item.id] !== 'yes').map(item => ({
      label:item.label, detail:answers[item.id] === 'no' ? item.action : item.verify
    }));
    if (!actions.length) actions.push({label:'Keep your safeguards current', detail:'Review these answers when you change providers, add staff or update how you accept payments.'});
    return {inPlace:count('yes'), toSetUp:count('no'), toConfirm:count('unsure'), total:safeguards.length, actions};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {buildPlan, safeguards};
  if (typeof document === 'undefined') return;

  const byId = id => document.getElementById(id);
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function download(name, lines) {
    const url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], {type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const websiteForm = byId('domain-form');
  const address = byId('domain');
  const websiteReport = byId('website-report');
  const websiteStatus = byId('domain-status');
  const websiteButton = websiteForm.querySelector('button');
  const measuredLabels = {passed:'Observed', review:'Needs review', unknown:'Couldn’t verify'};
  const observed = {
    https:'The homepage opened over an encrypted connection.',
    hsts:'The site tells browsers to use HTTPS on return visits.',
    nosniff:'The site tells browsers to respect the file types it sends.',
    frame:'The page limits which sites can display it inside a frame.'
  };
  let websiteLines = [];
  function showWebsite(report) {
    if (!VeyzaProtections.valid(report.protections) || typeof report.host !== 'string' ||
        !Number.isFinite(Date.parse(report.checkedAt))) throw new Error('The result was incomplete. Please try again.');
    const results = VeyzaProtections.checks.map(check => {
      const state = report.protections[check.id];
      return {label:check.label, state, detail:state === 'passed' ? observed[check.id] : check.fix};
    });
    const count = results.filter(item => item.state === 'passed').length;
    const title = count + ' of ' + results.length + ' homepage protections observed';
    const when = report.host + ' · ' + new Date(report.checkedAt).toLocaleString(undefined, {dateStyle:'medium',timeStyle:'short'});
    byId('web-score').textContent = title;
    byId('web-when').textContent = when;
    byId('web-findings').replaceChildren(...results.map(item => {
      const row = document.createElement('li');
      const status = element('span', measuredLabels[item.state]);
      status.className = 'result-state';
      status.dataset.state = item.state;
      row.append(status, element('strong',item.label), element('p',item.detail));
      return row;
    }));
    websiteLines = ['Ask.Veyza website protection check',when,title,'',
      ...results.map(item => item.label + ' — ' + measuredLabels[item.state] + '. ' + item.detail),
      '', websiteReport.querySelector('.scope').textContent];
    websiteReport.hidden = false;
    byId('web-score').focus();
  }
  address.addEventListener('input', () => {
    websiteReport.hidden = true;
    websiteStatus.textContent = '';
    address.removeAttribute('aria-invalid');
    websiteLines = [];
  });
  websiteForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (websiteButton.disabled) return;
    websiteReport.hidden = true;
    websiteLines = [];
    let homepage;
    try {
      homepage = VeyzaProtections.homepageAddress(address.value);
    } catch {
      address.setAttribute('aria-invalid','true');
      websiteStatus.textContent = 'Enter only your website domain, such as yourbusiness.com. Leave out page links, email addresses and passwords.';
      address.focus();
      return;
    }
    websiteButton.disabled = true;
    address.readOnly = true;
    websiteStatus.textContent = 'Checking your homepage…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch('/api/homepage-check', {
        method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit',
        body:JSON.stringify({domain:homepage}), signal:controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The check is temporarily unavailable. Try again in a moment.');
      showWebsite(data);
      websiteStatus.textContent = '';
    } catch (error) {
      const expected = error instanceof TypeError || error.name === 'AbortError';
      websiteStatus.textContent = expected ? 'The check could not finish. Check your connection and try again.' : error.message;
    } finally {
      clearTimeout(timer);
      websiteButton.disabled = false;
      address.readOnly = false;
    }
  });
  byId('save-website').addEventListener('click', () => download('askveyza-website-check.txt', websiteLines));
  websiteForm.hidden = false;

  const readinessForm = byId('readiness-form');
  const readinessReport = byId('readiness-report');
  let planLines = [];
  for (const item of safeguards) {
    const field = document.createElement('div');
    field.className = 'safeguard';
    const label = element('label',item.label);
    label.htmlFor = 'answer-' + item.id;
    const question = element('p',item.question);
    question.id = 'question-' + item.id;
    const select = document.createElement('select');
    select.id = label.htmlFor;
    select.name = item.id;
    select.required = true;
    select.setAttribute('aria-describedby',question.id);
    select.add(new Option('Choose an answer',''));
    for (const [value,text] of Object.entries(answerLabels)) select.add(new Option(text,value));
    field.append(label,question,select);
    byId('safeguard-questions').append(field);
  }
  function showPlan() {
    const plan = buildPlan(Object.fromEntries(new FormData(readinessForm)));
    if (!plan) { readinessReport.hidden = true; planLines = []; return; }
    const title = plan.inPlace + ' of ' + plan.total + ' safeguards in place';
    const summary = plan.toSetUp + ' to set up · ' + plan.toConfirm + ' to confirm. Based on your answers.';
    byId('plan-score').textContent = title;
    byId('plan-summary').textContent = summary;
    byId('plan-actions').replaceChildren(...plan.actions.map(item => {
      const li = document.createElement('li');
      li.append(element('strong',item.label),document.createTextNode(item.detail));
      return li;
    }));
    planLines = ['Ask.Veyza business cybersecurity self-assessment',new Date().toLocaleDateString(),title,summary,'',
      ...plan.actions.map((item,index) => (index + 1) + '. ' + item.label + ' — ' + item.detail)];
    readinessReport.hidden = false;
  }
  readinessForm.addEventListener('submit', event => {
    event.preventDefault();
    showPlan();
    if (!readinessReport.hidden) byId('plan-score').focus();
  });
  readinessForm.addEventListener('change', () => { if (!readinessReport.hidden) showPlan(); });
  byId('save-plan').addEventListener('click', () => download('askveyza-security-action-plan.txt', planLines));
  readinessForm.hidden = false;
})();
