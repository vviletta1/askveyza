(function () {
 'use strict';
 const M = window.VeyzaModel, $ = id => document.getElementById(id);
 const KEY = 'askveyza-owner-encrypted-v1';
 const preview = new URLSearchParams(location.search).get('demo');
 const demo = preview === '1' || preview === 'empty';
 const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const number = value => value === '' || value == null || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('en-US',{maximumFractionDigits:1}).format(Number(value));
 const money = value => value === '' || value == null || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(value));
 const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + money(Math.abs(value));
 const date = value => { const d = new Date(value); return Number.isNaN(d.valueOf()) ? 'Not recorded' : d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); };
 const safeUrl = value => { try { const u = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value); return ['http:','https:'].includes(u.protocol) && !u.username && !u.password && u.hostname.includes('.') ? u.href : ''; } catch { return ''; } };
 let state = null, vaultKey = null, salt = null, view = 'overview', month = new Date().toISOString().slice(0,7), editId = null, saveQueue = Promise.resolve(), lastActive = Date.now(), sessionEnds = 0, scanning = false, locking = false, incoming = null;
 let activeSection = 'businesses';
 function section(name) {
  activeSection = ['businesses','workspace','backups','setup','watch'].includes(name) ? name : 'businesses';
  $('businessesPage').hidden = activeSection !== 'businesses';
  $('backupsPage').hidden = activeSection !== 'backups';
  $('watchPage').hidden = activeSection !== 'watch';
  $('setupPage').hidden = activeSection !== 'setup';
  $('workspace').hidden = activeSection !== 'workspace';
  $('skipOwner').href = activeSection === 'workspace' ? '#workspace' : '#' + activeSection + 'Page';
  $('skipOwner').textContent = 'Skip to dashboard content';
  document.querySelectorAll('.studio-nav [data-section]').forEach(b => { if(b.dataset.section === activeSection) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
 }
 document.querySelectorAll('[data-section]').forEach(b => b.addEventListener('click', () => section(b.dataset.section)));
 const current = () => state?.companies.find(c => c.id === state.selected);
 const latest = c => c.scans[c.scans.length - 1];
 const firstFindings = c => latest(c)?.pages?.[0]?.findings || [];
 const counts = c => { const rows = firstFindings(c); return { total: rows.length, found: rows.filter(f => f.status === 'detected').length, review: rows.filter(f => f.status === 'review').length }; };
 const notify = text => { $('notice').textContent = text; };
 const go = name => {
  view = name;
  render();
  const heading = $('view').querySelector('h2');
  if (heading) {
   heading.tabIndex = -1;
   heading.focus();
  }
 };
 function persist() {
  if (demo) { $('saveStatus').textContent = 'Example changes are not saved'; return Promise.resolve(true); }
  if (!state || !vaultKey) return Promise.resolve(false);
  const snapshot = structuredClone(state), key = vaultKey, currentSalt = salt;
  $('saveStatus').textContent = 'Saving encrypted records…';
  saveQueue = saveQueue.then(async () => {
   try { const data = await M.encrypt(snapshot, key, currentSalt); localStorage.setItem(KEY, JSON.stringify(data)); $('saveStatus').textContent = 'Saved on this device · ' + new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}); return true; }
   catch { $('saveStatus').textContent = 'Not saved — export a backup now'; notify('Your browser could not save these changes. Export a backup before leaving.'); return false; }
  });
  return saveQueue;
 }
 function showWorkspace() { $('gate').hidden = true; $('studio').hidden = false; $('demoBanner').hidden = !demo; $('storageLabel').textContent = demo ? 'Preview · changes are not saved' : 'Encrypted on this device'; if (preview === 'empty') { $('demoBanner').querySelector('strong').textContent = 'Empty workspace preview'; $('demoBanner').querySelector('span').textContent = 'This is how a new workspace starts. Practice changes are not saved.'; } lastActive = Date.now(); section('businesses'); render(); }
 function metric(label,value,note,icon='↗') { return `<article class="metric"><div class="metric-top"><span>${label}</span><span class="metric-icon" aria-hidden="true">${icon}</span></div><strong>${value}</strong><small>${note}</small></article>`; }
 function monthlyControl() { return `<div class="month-select"><label for="recordMonth">Reporting month</label><input type="month" id="recordMonth" value="${esc(month)}" required></div>`; }
 function record(c) { return c.records[month] || {}; }
 function empty(title,text,button='',action='') { return `<div class="empty"><div class="empty-mark" aria-hidden="true">◈</div><h2>${title}</h2><p>${text}</p>${button ? `<button class="button primary" data-action="${action}">${button}</button>` : ''}</div>`; }
 function render() {
  if (!state) return;
  if (!current()) state.selected = state.companies[0]?.id || '';
  const backupNotice = document.getElementById('backupNotice');
  if (backupNotice) backupNotice.hidden = demo || !state.companies.length;
  const c = current(), query = $('companySearch').value.trim().toLowerCase();
  const matches = state.companies.filter(x => x.name.toLowerCase().includes(query));
  $('businessCount').textContent = query ? matches.length + ' of ' + state.companies.length + ' shown' : state.companies.length + (state.companies.length === 1 ? ' business' : ' businesses');
  $('companyList').innerHTML = matches.map(x => `<button class="business-card" data-company="${esc(x.id)}"><span class="business-card-top"><span class="company-initials">${esc(x.name.split(' ').slice(0,2).map(t=>t[0]).join(''))}</span><span class="tag">${esc(x.profile?.stage || 'New prospect')}</span></span><strong>${esc(x.name)}</strong><span class="business-card-meta">${esc(x.industry)}${x.area ? ' · ' + esc(x.area) : ''}</span><span class="business-card-goal">${esc(x.goal || 'Add a goal to focus your next steps.')}</span><span class="business-card-bottom"><span>${x.tasks.filter(t => t.status !== 'Done').length} open actions</span><b>Open workspace ↗</b></span></button>`).join('') || '<div class="empty directory-empty"><h2>' + (query ? 'No matching businesses.' : 'Your first business starts here.') + '</h2><p>' + (query ? 'Try another business name.' : 'Choose Add business to keep its website review, action plan, and notes in one place.') + '</p></div>';
  $('companyTitle').textContent = c?.name || 'Business overview';
  $('breadcrumbCompany').textContent = c?.name || 'Get started';
  $('companyEyebrow').textContent = demo ? 'EXAMPLE COMPANY WORKSPACE' : 'COMPANY WORKSPACE';
  $('companySubtitle').textContent = c ? [c.industry, c.area, c.goal].filter(Boolean).join(' · ') : 'Add your first business to begin.';
  $('editCompany').disabled = !c; $('scanCompany').disabled = !c || scanning;
  $('scanCompany').textContent = scanning ? 'Reviewing website…' : 'Review website ↗';
  document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('active',b.dataset.view === view); if (b.dataset.view === view) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
  if (!c) { $('view').innerHTML = empty('No companies added yet.','Start by adding one business. Website findings appear after a review; customer and revenue figures stay blank until you enter them.','Add your first company','add'); return; }
  $('view').innerHTML = ({overview, profile, audit, twin, growth, actions, notes}[view] || overview)(c);
  if (view === 'twin') { updateScenario(); updateOperations(); }
 }
 function overview(c) {
  const r = record(c), n = counts(c), pending = c.tasks.filter(t => t.status !== 'Done');
  const priorities = pending.slice(0,3);
  const reviewed = latest(c);
  return `<div class="intro-row"><div><h2>Business overview</h2><p>Check your website, follow up on tasks, and see the figures you entered for this month.</p></div>${monthlyControl()}</div>
   <section class="next-step" aria-label="Suggested next step">
    <div><strong>${!c.site ? 'Add the business website' : !reviewed ? 'Check the website' : pending.length ? 'Follow up on an open task' : !r.source ? 'Add this month’s numbers' : 'Read the latest website review'}</strong>
    <p>${!c.site ? 'Save the website address so you can check the pages customers see.' : !reviewed ? 'Start with a review of the public pages. Each finding shows what to check next.' : pending.length ? esc(priorities[0].title) : !r.source ? 'Use your sales or booking records. Leave any unknown totals blank.' : 'Open a finding to see its source and decide whether it needs a task.'}</p></div>
    <button class="button primary" data-action="${!c.site ? 'edit' : !reviewed ? 'scan' : pending.length ? 'actions' : !r.source ? 'growth' : 'audit'}">${!c.site ? 'Add website' : !reviewed ? 'Review website' : pending.length ? 'View tasks' : !r.source ? 'Enter monthly totals' : 'View review'}</button>
   </section>
   <div class="metric-grid">${metric('Website features found',n.total ? `${n.found}<small> / ${n.total}</small>` : '—',n.total ? 'Features found on the first page checked' : 'Run a website review','◈')}${metric('Open tasks',number(pending.length),`${c.tasks.filter(t=>t.status==='Done').length} completed`,'☷')}${metric('Customer inquiries',number(r.inquiries),r.inquiries == null ? 'No monthly record yet' : esc(month),'↗')}${metric('Recorded revenue',money(r.revenue),r.revenue == null ? 'Add figures you can verify' : 'Owner-entered monthly figure','$')}</div>
   <div class="overview-grid"><section class="panel"><div class="panel-heading"><div><span class="mini">THE BUSINESS MODEL</span><h2>How customers reach this business</h2></div><span class="tag">${demo ? 'Sample model' : 'Your entries and website checks'}</span></div><p class="helper">Follow the steps from a website visit to a completed job.</p><div class="system-card"><div class="system-top"><div class="system-mark" aria-hidden="true">◈</div><div><h3>${esc(c.name)}</h3><p>${esc(c.industry)} · ${esc(c.area || 'Add a service area')}</p></div></div><div class="system-grid"><div class="system-item"><strong>01 / Get found</strong><small>${reviewed ? n.review + ' website signals to review' : 'Website not reviewed yet'}</small></div><div class="system-item"><strong>02 / Get an inquiry</strong><small>${number(r.inquiries)} recorded this month</small></div><div class="system-item"><strong>03 / Complete the work</strong><small>${number(r.jobs)} completed jobs recorded</small></div><div class="system-item"><strong>04 / Learn & improve</strong><small>${pending.length} actions to work on</small></div></div><p class="system-note">Website checks + figures you enter. Live booking, sales, and analytics accounts are not connected.</p></div><div class="snapshot-actions"><button class="text-button" data-action="profile">View business details</button><button class="text-button" data-action="twin">Try the what-if calculator</button></div></section>
   <section class="panel"><div class="panel-heading"><div><span class="mini">FOCUS YOUR EFFORT</span><h2>Open tasks</h2></div><span class="tag amber">${pending.length} open</span></div><div class="priority-list">${priorities.length ? priorities.map((t,i)=>`<div class="priority"><span class="priority-number">${i+1}</span><div><h3>${esc(t.title)}</h3><p>${esc(t.detail || t.category || 'Owner action')} · ${esc(t.status)}</p></div></div>`).join('') : '<p class="muted">No open actions. Review the website or add your next priority.</p>'}</div><div class="next-note"><strong>Your business goal</strong><br>${esc(c.goal || 'Add a goal in Edit company to keep your work focused.')}</div><button class="text-button" data-action="actions">Manage tasks</button></section></div>
   <section class="panel wide-panel"><div class="panel-heading"><div><span class="mini">FROM ATTENTION TO COMPLETED WORK</span><h2>Visits, inquiries, and jobs</h2></div><button class="text-button" data-action="growth">Update monthly figures →</button></div><div class="funnel"><div><span>Website visits</span><strong>${number(r.visits)}</strong><small>From your analytics report</small></div><div><span>Recorded inquiries</span><strong>${number(r.inquiries)}</strong><small>From your inquiry records</small></div><div><span>Completed jobs</span><strong>${number(r.jobs)}</strong><small>From your booking or sales records</small></div></div><p class="helper source-note">${r.source ? 'Record source: ' + esc(r.source) + ' · updated ' + date(r.updatedAt) : 'Unknown figures stay blank. Add a source and month when you enter your records.'} These totals do not establish that each job came from a website visit.</p></section>
   <section class="panel"><h2>Tools to share with the business</h2><p class="helper">Owners can check their homepage protections, track quotes on their device, or guide customers through a form.</p><div class="snapshot-actions"><a class="text-button" href="https://www.askveyza.com/cybersecurity" target="_blank" rel="noopener noreferrer">Open cybersecurity tools</a><a class="text-button" href="https://www.askveyza.com/quotes" target="_blank" rel="noopener noreferrer">Open quote follow-up ↗</a><a class="text-button" href="https://www.askveyza.com/guide" target="_blank" rel="noopener noreferrer">Open guided practice</a><a class="text-button" href="https://www.askveyza.com/guide#live-help" target="_blank" rel="noopener noreferrer">Open live screen help</a></div></section>`;
 }
 function profile(c) {
  const scan = latest(c), pages = scan?.pages || [], details = c.profile;
  const unique = key => [...new Set(pages.flatMap(p=>p[key] || []))];
  const contacts = unique('contacts'), socials = unique('social').filter(u=>safeUrl(u));
  const headings = unique('headings').slice(0,12);
  const link = (url,label) => safeUrl(url) ? `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : esc(label);
  return `<div class="intro-row"><div><h2>The company, all in one place.</h2><p>A working file with clear sources for what you know.</p></div><span class="tag">${esc(details.stage)}</span></div>
  <div class="profile-layout"><section class="panel company-snapshot"><div class="panel-heading"><div><span class="mini">${scan?.sample?'FICTIONAL WEBSITE EXAMPLE':'PUBLIC WEBSITE SNAPSHOT'}</span><h2>${esc(c.name)}</h2></div><span class="snapshot-mark" aria-hidden="true">◈</span></div>
  <p class="snapshot-url">${c.site?link(c.site,c.site):'No website added yet'}</p>
  <dl class="company-facts"><div><dt>Business type</dt><dd>${esc(c.industry)}</dd></div><div><dt>Service area</dt><dd>${esc(c.area || 'Not recorded')}</dd></div><div class="full"><dt>Owner’s goal</dt><dd>${esc(c.goal || 'Not recorded')}</dd></div></dl>
  ${scan?`<div class="snapshot-description"><span class="mini">DESCRIPTION ON THE REVIEWED PAGE</span><p>${esc(pages[0]?.description || 'No description was captured. Older reviews may need to be refreshed.')}</p></div><div class="snapshot-columns"><div><h3>Page headings</h3><p class="helper">Clues about the offer; confirm services with the owner.</p>${headings.length?`<ul>${headings.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:'<p class="muted">No headings captured.</p>'}</div><div><h3>Contact routes</h3>${contacts.length?`<ul>${contacts.map(h=>`<li>${esc(h.replace(/^(mailto:|tel:)/i,''))}</li>`).join('')}</ul>`:'<p class="muted">No contact details captured.</p>'}<h3>Social profiles</h3>${socials.length?`<ul>${socials.map(u=>`<li>${link(u,new URL(safeUrl(u)).hostname.replace(/^www\./,''))}</li>`).join('')}</ul>`:'<p class="muted">No supported social links captured.</p>'}</div></div><details class="snapshot-sources"><summary>Sources · ${pages.length} reviewed page${pages.length===1?'':'s'} · ${date(scan.scannedAt)}</summary><ul>${pages.map(p=>`<li>${link(p.url,p.title || p.url)}</li>`).join('')}</ul><p class="helper">${esc(scan.scope)} Contact details and profile ownership have not been verified.</p></details>`:`<div class="empty-inline"><h3>Pull in the public website.</h3><p>Review the company’s site to collect its description, page headings, contact links, and social links here.</p><button class="button secondary" data-action="scan">Review website</button></div>`}</section>
  <section class="panel"><span class="mini">YOUR RELATIONSHIP WITH THE BUSINESS</span><h2>Keep the next step clear.</h2><form id="profileForm"><label for="profileStage">Company stage</label><select id="profileStage">${M.stages.map(s=>`<option ${details.stage===s?'selected':''}>${s}</option>`).join('')}</select><label for="profileOffer">Confirmed services / offer</label><textarea id="profileOffer" maxlength="1000" rows="4" placeholder="What the owner says they offer">${esc(details.offer)}</textarea><label for="profileReview">Next review date (optional)</label><input type="date" id="profileReview" value="${esc(details.nextReview)}"><p class="helper">A planning date only; reminders are not sent.</p><button class="button primary" type="submit">Save company details</button></form><div class="next-note"><strong>Website facts + your context</strong><p>Review what the website shows, confirm the offer, then choose the first improvement together.</p><button class="text-button" data-action="actions">Manage tasks</button></div></section></div>`;
 }
 function reviewChanges(previous,scan) {
  const result=M.compareScans(previous,scan);
  if(!result.compared) return '<p class="helper">No matching page addresses and checks in these snapshots. Run another review of the same pages to compare changes.</p>';
  if(!result.changes.length) return `<p class="helper">No detected/review status changes across ${result.compared} matching checks. Text and layout may still have changed.</p>`;
  return `<div class="review-changes"><h3>What changed in matching checks</h3>${result.changes.map(f=>`<article><span class="tag ${f.after==='detected'?'green':'amber'}">${f.after==='detected'?'Now detected':'Needs review'}</span><div><strong>${esc(f.label)}</strong><p>${esc(f.evidence)}</p><small>${esc(f.url)}</small></div></article>`).join('')}</div><p class="helper">Compared ${result.compared} checks with matching page addresses. Pages or checks missing from either review are excluded.</p>`;
 }
 function protectionCard(scan) {
  const page = scan.pages[0], report = page.protections;
  if (!report) return '<section class="panel"><h2>Website security basics</h2><p>This older review has no protection results. Review the site again to collect them.</p><button class="button secondary" data-action="scan">Check again</button></section>';
  const checks = VeyzaProtections.checks, passed = checks.filter(c => report[c.id] === 'passed').length;
  const unknown = checks.filter(c => report[c.id] === 'unknown').length;
  const first = checks.find(c => report[c.id] === 'review') || checks.find(c => report[c.id] === 'unknown');
  const label = {passed:'Passed',review:'Needs review',unknown:'Couldn’t verify'};
  const brief = VeyzaProtections.brief(page, scan.scannedAt, scan.sample);
  return `<section class="panel" aria-label="Website security basics"><h2>Website security basics</h2>
    <p><strong>${passed} of ${checks.length} checks passed</strong>${unknown ? ' · ' + unknown + ' unverified' : ''}</p>
    <p class="helper">${scan.sample ? 'Fictional example' : 'Main page response'} · ${esc(page.url)} · ${date(scan.scannedAt)}</p>
    <ul>${checks.map(c => `<li>${esc(c.label)} · <strong>${esc(label[report[c.id]])}</strong></li>`).join('')}</ul>
    <p>${first ? '<strong>Ask your web designer or hosting provider</strong><br>' + esc(first.fix) : 'All four settings were observed on this page.'}</p>
    <p class="helper">Covers these public-page settings only. Accounts, payments and breach history require separate review.</p>
    <div class="snapshot-actions"><button class="button secondary" data-action="copyProtections">Copy for my web designer</button><button class="text-button" data-action="scan">Check again</button></div>
    <details id="protectionText"><summary>Read the shareable report</summary><textarea id="protectionBrief" aria-label="Website protection report" readonly rows="8">${esc(brief)}</textarea></details></section>`;
 }
 function audit(c) {
  const scan = latest(c);
  if (!scan) return empty('Start with the website.','Check up to four public pages for details customers use, such as page titles and contact links. Each result shows the page checked and the date.','Review this website','scan');
  const n = counts(c), previous = c.scans.length > 1 ? c.scans[c.scans.length-2] : null;
  return `${protectionCard(scan)}<section class="panel"><div class="panel-heading"><div><span class="mini">${scan.sample ? 'ILLUSTRATIVE REVIEW' : 'OBSERVED WEBSITE SIGNALS'}</span><h2>What the website review found</h2><p>${scan.sample ? 'Fictional findings for the example company.' : 'Reviewed ' + date(scan.scannedAt)} · ${scan.pages.length} page${scan.pages.length===1?'':'s'}</p></div><button class="button secondary" data-action="scan">Review again</button></div><div class="audit-summary"><div class="audit-count">${n.found}<small> / ${n.total}</small></div><div><strong>Features found on the first page</strong><p>${n.review} items to review. This count is not a ranking, performance, or SEO score.</p></div></div>${scan.pages.map((p,i)=>`<details ${i===0?'open':''}><summary>${esc(p.title || 'Untitled page')} · ${esc(p.url)}</summary><div class="table-wrap"><table><thead><tr><th>Website feature</th><th>Observation & next step</th><th>Status</th><th>Action</th></tr></thead><tbody>${p.findings.map((f,j)=>`<tr><td><strong>${esc(f.label)}</strong><p>${esc(f.category)}</p></td><td><p>${esc(f.evidence)}</p><p><strong>Next:</strong> ${esc(f.action)}</p></td><td><span class="tag ${f.status==='detected'?'green':'amber'}">${f.status==='detected'?'Detected':'Review'}</span></td><td><button class="text-button" data-add-finding="${i}:${j}">Add to plan</button></td></tr>`).join('')}</tbody></table></div></details>`).join('')}<p class="source-note">${esc(scan.scope)} A missing signal may exist elsewhere or load after JavaScript runs. Check the page before making changes.</p>${(scan.warnings||[]).map(w=>`<p class="helper">${esc(w.url)} — ${esc(w.message)}</p>`).join('')}</section>
  <section class="panel"><span class="mini">BEFORE & AFTER</span><h2>What changed since the last review?</h2>${previous ? `<div class="compare-grid"><div class="compare-box"><span>Previous main page</span><strong>${previous.pages[0]?.findings.filter(f=>f.status==='detected').length || 0} detected</strong><p>${date(previous.scannedAt)} · ${esc(previous.pages[0]?.url)}</p></div><div class="compare-box after"><span>Latest main page</span><strong>${n.found} detected</strong><p>${date(scan.scannedAt)} · ${esc(scan.pages[0]?.url)}</p></div></div>${reviewChanges(previous,scan)}<p class="helper source-note">Compare the source pages and individual findings. A higher signal count alone does not show more customers or better rankings.</p>` : '<p class="muted">Your next successful review will create a comparison. Keep this first review as your starting point.</p>'}</section>`;
 }
 function field(id,label,value,extra='') { return `<div><label for="${id}">${label}</label><input id="${id}" name="${id}" type="number" min="0" ${extra.includes('max=')?'':'max="1000000000000"'} step="any" value="${esc(value ?? '')}" ${extra}></div>`; }
 function twin(c) {
  const s = c.scenario;
  return `<div class="intro-row"><div><h2>What if more visitors booked a job?</h2><p>Enter your estimates to see how bookings, income, and costs could change.</p></div><a class="button secondary" href="#operationsModel">Test team capacity &amp; costs ↓</a></div><div class="two-columns"><section class="panel"><span class="mini">YOUR ASSUMPTIONS</span><h2>What would you like to test?</h2><form id="scenarioForm"><div class="field-grid">${field('visits','Monthly website visits',s.visits,'max="100000000" required')}${field('currentRate','Share of visitors who book a job now (%)',s.currentRate,'max="100" required')}${field('targetRate','Share of visitors you hope will book (%)',s.targetRate,'max="100" required')}${field('capacity','Most jobs you can take from these visits',s.capacity,'max="100000000" required')}${field('value','Revenue per completed job ($)',s.value,'max="1000000000" required')}${field('cost','Direct cost per job ($)',s.cost,'max="1000000000" required')}${field('spend','Additional monthly spend ($)',s.spend,'max="1000000000" required')}</div><button class="button primary" type="submit">Save assumptions</button></form><p class="helper source-note">Use a rate you can support with linked records. A total monthly job count does not tell you the website conversion rate.</p></section><section class="panel scenario-result"><span class="mini">BASED ONLY ON YOUR INPUTS</span><h2>Estimated monthly results</h2><div class="scenario-jobs"><div><span>Current jobs</span><strong id="currentJobs">—</strong></div><div><span>Scenario jobs</span><strong id="targetJobs">—</strong></div></div><div class="scenario-metric"><span>Change in revenue</span><strong id="revenueChange">—</strong></div><div class="scenario-metric"><span>Change after direct costs & extra spend</span><strong id="contributionChange">—</strong></div><p class="limit-note" id="capacityMessage"></p><p class="helper">Jobs = visits × entered rate, capped at your available capacity. Fractional jobs are planning averages. Fixed overhead, tax, refunds, seasonality, and extra staffing are not included.</p><p class="helper">This is a scenario, not a forecast or guaranteed result.</p></section></div>${operationsPanel(c)}`;
 }
 function updateScenario() {
  if (!$('scenarioForm')) return;
  const values = Object.fromEntries(new FormData($('scenarioForm')).entries()), result = M.scenario(values);
  $('currentJobs').textContent = result ? number(result.current) : '—'; $('targetJobs').textContent = result ? number(result.target) : '—';
  $('revenueChange').textContent = result ? signed(result.revenue) : '—'; $('contributionChange').textContent = result ? signed(result.contribution) : '—';
  $('capacityMessage').textContent = !result ? 'Enter valid numbers in every field to compare the scenarios.' : result.limited ? 'Capacity limits this scenario. More demand would need more available job slots.' : 'This scenario fits within the capacity you entered.';
 }
 function operationsPanel(c) {
  const labels = [['demand','Current monthly job demand'],['targetDemand','Monthly job demand to test'],['hours','Current available team hours'],['targetHours','Available team hours to test'],['hoursPerJob','Team hours needed per job'],['price','Revenue per completed job ($)'],['directCost','Direct cost per job ($)'],['overhead','Fixed monthly costs ($)'],['extraCost','Extra monthly cost of the change ($)']];
  return `<section class="operations-section" id="operationsModel"><div class="intro-row"><div><span class="mini">THE OPERATING SIDE OF YOUR BUSINESS TWIN</span><h2>Can the team deliver the extra work?</h2><p>Compare demand, available time, and costs in a separate monthly scenario.</p></div></div><div class="two-columns"><section class="panel"><form id="operationsForm"><div class="field-grid">${labels.map(([key,label])=>field('op-'+key,label,c.operations[key],'max="1000000000" required')).join('')}</div><button class="button primary" type="submit">Save operating assumptions</button></form><p class="helper source-note">Use whole jobs for demand. Enter hours after travel, admin, and time off. Team hours are total labor hours: two people working one hour use two team hours. Include labor in direct costs; avoid counting it again in extra costs.</p></section><section class="panel operations-results"><span class="mini">CAPACITY + COSTS</span><h2>See where the limit is.</h2><div class="table-wrap"><table><caption>Monthly operating comparison</caption><thead><tr><th>Measure</th><th>Current</th><th>What if</th></tr></thead><tbody>${[['capacity','Job capacity'],['jobs','Jobs served'],['unserved','Demand beyond capacity'],['revenue','Revenue'],['afterCosts','After entered costs']].map(([key,label])=>`<tr><th scope="row">${label}</th><td id="op-current-${key}">—</td><td id="op-target-${key}">—</td></tr>`).join('')}</tbody></table></div><div class="operations-change"><span>Change after entered costs</span><strong id="operatingChange">—</strong></div><p id="operatingNote" class="limit-note" role="status"></p><p class="helper">Capacity = available team hours ÷ hours per job, rounded down. Jobs served cannot exceed demand or capacity. Costs include your direct costs, fixed costs, and the extra cost of the proposed change. Tax, refunds, and unentered costs are excluded.</p><p class="helper">A planning estimate using your inputs. It does not predict demand or pull staffing and booking records.</p></section></div></section>`;
 }
 function updateOperations() {
  if(!$('operationsForm'))return;
  const values=Object.fromEntries([...new FormData($('operationsForm')).entries()].map(([k,v])=>[k.slice(3),v])), result=M.operations(values);
  for(const side of ['current','target'])for(const key of ['capacity','jobs','unserved','revenue','afterCosts'])$('op-'+side+'-'+key).textContent=result?(['revenue','afterCosts'].includes(key)?money(result[side][key]):number(result[side][key])):'—';
  $('operatingChange').textContent=result?signed(result.change):'—';
  $('operatingNote').textContent=!result?'Complete every field. Use whole numbers for jobs and at least 0.01 hours per job.':result.target.unserved?`${number(result.target.unserved)} jobs exceed the available team hours in this scenario.`:`The team hours you entered cover all ${number(result.target.jobs)} jobs in this scenario.`;
 }
 function growth(c) {
  const r=record(c), rows=c.channels.filter(x=>x.month===month);
  return `<div class="intro-row"><div><h2>Monthly results</h2><p>Enter numbers from your booking, sales, or website reports. Choose the month they belong to.</p></div>${monthlyControl()}</div><div class="two-columns"><section class="panel"><span class="mini">MONTHLY BUSINESS RECORD</span><h2>Enter monthly totals</h2><form id="metricsForm"><div class="field-grid">${field('metricVisits','Website visits',r.visits)}${field('metricInquiries','Recorded inquiries',r.inquiries)}${field('metricJobs','Completed jobs',r.jobs)}${field('metricRevenue','Recorded revenue ($)',r.revenue)}${field('metricSpend','Marketing spend ($)',r.spend)}<div class="full"><label for="metricSource">Source / report name</label><input id="metricSource" required maxlength="240" value="${esc(r.source || '')}" placeholder="e.g. September booking report and analytics export"></div></div><button class="button primary" type="submit">Save monthly record</button></form><p class="helper source-note">Leave unknown fields blank. Enter 0 only when the recorded total is zero. Records are manual; no accounts are syncing.</p></section><section class="panel"><span class="mini">CAMPAIGN LINK BUILDER</span><h2>Create a link for a promotion</h2><p class="helper">Add a label to a link you share. If your website uses analytics, the report can show which promotion brought visitors.</p><form id="campaignForm"><label for="campaignUrl">Landing page</label><input id="campaignUrl" required type="url" placeholder="https://yourbusiness.com/service" value="${esc(safeUrl(c.site))}"><div class="field-grid"><div><label for="campaignSource">Source</label><input id="campaignSource" required maxlength="80" placeholder="instagram"></div><div><label for="campaignMedium">Medium</label><select id="campaignMedium"><option value="social">Social</option><option value="email">Email</option><option value="cpc">Paid ad</option><option value="referral">Referral</option><option value="qr">QR / print</option></select></div></div><label for="campaignName">Campaign name</label><input id="campaignName" required maxlength="100" placeholder="fall-cleanup"><button class="button secondary" type="submit">Build campaign link</button></form><label for="campaignOutput">Your tagged link</label><textarea id="campaignOutput" readonly rows="3" placeholder="Build a link above"></textarea><button class="text-button" data-action="copyCampaign">Copy link →</button><p class="helper">Use campaign labels only. Keep customer names, emails, and other personal information out of URLs.</p></section></div>
  <section class="panel wide-panel"><div class="panel-heading"><div><span class="mini">RECORDED CUSTOMER SOURCES</span><h2>Which channels brought customers?</h2></div><span class="tag">${esc(month)}</span></div><div class="table-wrap"><table><thead><tr><th>Recorded source</th><th>Inquiries</th><th>New customers</th><th>Revenue</th><th>Spend</th><th>Cost / customer</th></tr></thead><tbody>${rows.length ? rows.map(x=>`<tr><td>${esc(x.source)}</td><td>${number(x.inquiries)}</td><td>${number(x.customers)}</td><td>${money(x.revenue)}</td><td>${money(x.spend)}</td><td>${Number(x.customers)>0 && x.spend !== null ? money(Number(x.spend)/Number(x.customers)) : '—'}</td></tr>`).join('') : '<tr><td colspan="6">No channel records for this month.</td></tr>'}</tbody></table></div><details><summary>Add or update a source for this month</summary><form id="channelForm" class="growth-form"><div><label for="channelName">Source name</label><input id="channelName" required maxlength="100" placeholder="Google, Instagram, Referral, Unknown"></div>${field('channelInquiries','Inquiries','')}${field('channelCustomers','New customers','')}${field('channelRevenue','Revenue ($)','')}${field('channelSpend','Spend ($)','')}<div class="full"><button class="button secondary" type="submit">Save source</button></div></form></details><p class="helper source-note">Assign one recorded source per new customer. Use “Unknown” when a source is missing. Saving the same source name updates its monthly row. These records do not prove that a campaign caused a sale.</p></section>`;
 }
 function actions(c) {
  return `<div class="intro-row"><div><h2>Tasks for this business</h2><p>Track work you agree with the business owner.</p></div><span class="tag green">${c.tasks.filter(t=>t.status==='Done').length} / ${c.tasks.length} complete</span></div><div class="two-columns"><section class="panel"><h2>Your action list</h2><div class="task-list">${c.tasks.length ? c.tasks.map(t=>`<article class="task ${t.status==='Done'?'done':''}"><div><span class="task-meta">${esc(t.category || 'Owner action')}${t.due ? ' · Due ' + esc(t.due) : ''}</span><h3>${esc(t.title)}</h3><p>${esc(t.detail || '')}</p></div><label class="sr-only" for="task-${esc(t.id)}">Status: ${esc(t.title)}</label><select id="task-${esc(t.id)}" data-task="${esc(t.id)}">${['To do','In progress','Done'].map(s=>`<option ${s===t.status?'selected':''}>${s}</option>`).join('')}</select></article>`).join('') : '<p class="muted">Add your first action or turn a website finding into a task.</p>'}</div></section><section class="panel"><span class="mini">KEEP IT SPECIFIC</span><h2>Add the next useful step.</h2><form id="taskForm"><label for="taskTitle">Action</label><input id="taskTitle" required maxlength="240" placeholder="e.g. Test the quote form on mobile"><div class="field-grid"><div><label for="taskCategory">Area</label><select id="taskCategory"><option>Website</option><option>Search</option><option>Social</option><option>Inquiries</option><option>Measurement</option><option>Operations</option></select></div><div><label for="taskDue">Due date (optional)</label><input type="date" id="taskDue"></div></div><label for="taskDetail">What needs to happen?</label><textarea id="taskDetail" maxlength="1200" rows="3"></textarea><button class="button primary" type="submit">Add to action plan</button></form></section></div>`;
 }
 function brief(c) {
  const n=counts(c), r=record(c);
  return `${c.name} — working business brief\n${demo ? 'FICTIONAL SAMPLE DATA\n' : ''}Business: ${c.industry}\nArea: ${c.area || 'Not recorded'}\nWebsite: ${c.site || 'Not recorded'}\nGoal: ${c.goal || 'Not recorded'}\nStage: ${c.profile.stage}\nConfirmed offer: ${c.profile.offer || 'Not recorded'}\nNext review: ${c.profile.nextReview || 'Not set'}\n\nWebsite review: ${n.total ? `${n.found} of ${n.total} main-page signals detected; ${n.review} to review. ${date(latest(c).scannedAt)}.` : 'Not reviewed.'}\n\n${month} — owner-entered records\nVisits: ${number(r.visits)}\nInquiries: ${number(r.inquiries)}\nCompleted jobs: ${number(r.jobs)}\nRevenue: ${money(r.revenue)}\nSource: ${r.source || 'Not recorded'}\n\nOpen actions\n${c.tasks.filter(t=>t.status!=='Done').map(t=>'• '+t.title+' — '+t.status).join('\n') || 'None added.'}\n\nNotes\n${c.notes || 'None added.'}\n\nThis brief contains observations and owner-entered records. It is not a ranking, sales forecast, or guarantee. No messages have been sent.`;
 }
 function notes(c) {
  return `<div class="intro-row"><div><h2>The context behind the numbers.</h2><p>Keep the business owner’s priorities and your research together.</p></div><button class="button secondary" data-action="copyBrief">Copy company brief ↗</button></div><div class="note-grid"><section class="panel"><form id="notesForm"><h2>Company notes</h2><label for="ownerNotes">Services, customer questions, owner conversations, and decisions</label><textarea id="ownerNotes" rows="8" maxlength="12000">${esc(c.notes)}</textarea><label for="competitorNotes">Competitor observations</label><textarea id="competitorNotes" rows="5" maxlength="12000" placeholder="Public URL · date checked · what you observed. Rankings, traffic, and sales remain unknown without a source.">${esc(c.competitors)}</textarea><button class="button primary" type="submit">Save notes</button></form></section><section class="panel"><span class="mini">DATA & CONNECTIONS</span><h2>Know your sources.</h2><div class="connection"><span>Website review<small>Public HTML pages, on request</small></span><span class="tag ${latest(c)?'green':'gray'}">${latest(c)?'Reviewed':'Not reviewed'}</span></div><div class="connection"><span>Search Console<small>Account integration needed</small></span><span class="tag gray">Not connected</span></div><div class="connection"><span>Social platforms<small>No posting or message access</small></span><span class="tag gray">Not connected</span></div><div class="connection"><span>Bookings & sales<small>Enter authorized report totals</small></span><span class="tag gray">Manual</span></div><div class="connection"><span>Company storage<small>Export backups regularly</small></span><span class="tag">${demo?'Sample':'This device'}</span></div><p class="helper source-note">Customer outreach stays with you. This workspace does not send messages, publish content, or modify business accounts.</p></section></div><details class="wide-panel"><summary>Preview company brief</summary><textarea class="report-text" id="briefOutput" readonly>${esc(brief(c))}</textarea></details>`;
 }
 function openCompany(c=null) {
  editId=c?.id||null; $('companyFormTitle').textContent=c?'Edit company':'Add a company';
  for(const [id,key] of [['companyName','name'],['companySite','site'],['companyIndustry','industry'],['companyArea','area'],['companyGoal','goal']]) $(id).value=c?.[key] || (key==='industry'?'Home services':'');
  $('companyError').textContent=''; $('companyDialog').showModal();
 }
 async function runScan() {
  if(scanning) return;
  const c=current(); if(!c) return;
  if(demo) { go('audit'); notify('This is a fictional example. Unlock the owner workspace to review a real website.'); return; }
  if(!safeUrl(c.site)) { openCompany(c); $('companyError').textContent='Add a public website first.'; return; }
  scanning=true; notify('Reviewing up to four public pages. This can take about 30 seconds.'); render();
  try {
   const response=await fetch('/api/scan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:c.site}),signal:AbortSignal.timeout(35000)});
   const data=await response.json(); if(!response.ok) throw new Error(data.error || 'The review could not be completed.');
   c.scans.push(data); c.scans=c.scans.slice(-12); await persist();
   if(current()?.id===c.id) go('audit'); notify(`Review saved for ${c.name}. Check the findings before adding work to the plan.`);
  } catch(error) { notify(error.name==='TimeoutError' ? 'The review timed out. Your previous findings are unchanged.' : error.message); }
  finally { scanning=false; render(); }
 }
 async function copy(text,message) { if(!text) return notify('Create something to copy first.'); try { await navigator.clipboard.writeText(text); notify(message); } catch { notify('Copy was unavailable. Select the text in the field and copy it manually.'); } }
 async function lock() {
  if(demo) { location.href='/owner'; return; }
  if(locking || !state) return; locking=true;
  const saved=await persist();
  if(!saved && !window.confirm('Some changes could not be saved. Export a backup first. Lock anyway?')) {locking=false;return;}
  $('skipOwner').href='#accessKey'; $('skipOwner').textContent='Skip to sign-in';
  state=null; vaultKey=null; salt=null; incoming=null; $('view').replaceChildren(); $('companyList').replaceChildren(); $('companyDialog').close(); $('importDialog').close(); $('studio').hidden=true; $('gate').hidden=false; $('accessKey').value=''; $('loginStatus').textContent='Workspace locked.';
  try { await fetch('/api/owner-session',{method:'DELETE'}); } catch { /* Private records are still cleared from memory. */ } finally {locking=false;}
 }
 $('loginForm').addEventListener('submit',async event=>{
  event.preventDefault(); $('unlock').disabled=true; $('loginStatus').textContent='Unlocking…';
  let password=$('accessKey').value;
  try {
   const response=await fetch('/api/owner-session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
   const data=await response.json(); if(!response.ok) throw new Error(data.error||'Sign-in could not be completed.');
   const raw=localStorage.getItem(KEY), stored=raw?M.envelope(JSON.parse(raw)):null;
   const nextSalt=stored?.salt||M.salt(), nextKey=await M.derive(password,nextSalt);
   let opened;
   try { opened=stored?await M.decrypt(stored,nextKey):{version:1,selected:'',companies:[]}; } catch { throw new Error('Sign-in worked, but this browser’s records use a different key or are damaged. Nothing was overwritten. Restore the original key before opening these records.'); }
   salt=nextSalt; vaultKey=nextKey; state=opened; sessionEnds=Date.now()+data.expiresIn*1000; $('accessKey').value=''; password=''; showWorkspace();
  } catch(error) { $('loginStatus').textContent=error.message || 'Sign-in failed. Try again.'; }
  finally { password=''; $('accessKey').value=''; $('unlock').disabled=false; }
 });
 $('companySearch').addEventListener('input',render);
 $('companyList').addEventListener('click',event=>{const b=event.target.closest('[data-company]');if(!b)return;state.selected=b.dataset.company;view='overview';notify('');render();section('workspace');persist();});
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{notify('');go(b.dataset.view);}));
 $('addCompany').addEventListener('click',()=>openCompany()); $('editCompany').addEventListener('click',()=>openCompany(current())); $('scanCompany').addEventListener('click',runScan); $('lockWorkspace').addEventListener('click',lock);
 document.querySelectorAll('.close-dialog').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
 $('companyForm').addEventListener('submit',async event=>{
  event.preventDefault(); const name=$('companyName').value.trim(), website=$('companySite').value.trim();
  if(!name) { $('companyError').textContent='Enter a business name.'; return; }
  if(website&&!safeUrl(website)) { $('companyError').textContent='Enter a valid public HTTP or HTTPS website.'; return; }
  if(!editId&&state.companies.length>=200){$('companyError').textContent='This workspace supports up to 200 companies.';return;}
  const values={name,site:website?safeUrl(website):'',industry:$('companyIndustry').value,area:$('companyArea').value.trim(),goal:$('companyGoal').value.trim()};
  const c=editId?state.companies.find(x=>x.id===editId):M.company(); Object.assign(c,values); if(!editId)state.companies.push(c); state.selected=c.id; if(!editId) view='overview'; $('companyDialog').close(); render(); section('workspace'); await persist();
 });
 $('view').addEventListener('input',event=>{if(event.target.closest('#scenarioForm'))updateScenario();if(event.target.closest('#operationsForm'))updateOperations();});
 $('view').addEventListener('change',event=>{
  if(event.target.id==='recordMonth'){if(event.target.value){month=event.target.value;render();}return;}
  if(event.target.dataset.task){const t=current().tasks.find(t=>t.id===event.target.dataset.task);if(t){t.status=event.target.value;persist();render();}}
 });
 $('view').addEventListener('click',async event=>{
  const b=event.target.closest('button');if(!b)return;
  if(b.dataset.addFinding){const [i,j]=b.dataset.addFinding.split(':').map(Number),f=latest(current())?.pages[i]?.findings[j];if(!f)return;if(current().tasks.some(t=>t.title===f.action)){notify('This action is already in the plan.');return;}current().tasks.push({id:M.uid(),title:f.action,detail:`${f.label} · ${latest(current()).pages[i].url} · ${date(latest(current()).scannedAt)}`,category:f.category,status:'To do',due:''});await persist();notify('Added to the action plan.');return;}
  const action=b.dataset.action;if(!action)return;
  if (action === 'copyProtections') { $('protectionText').open = true; $('protectionBrief').select(); await copy($('protectionBrief').value, 'Website checks copied for your web designer.'); return; }
  if(['overview','profile','audit','twin','growth','actions','notes'].includes(action))go(action);
  else if(action==='edit')openCompany(current());else if(action==='add')openCompany();else if(action==='scan')runScan();else if(action==='copyCampaign')await copy($('campaignOutput').value,'Campaign link copied.');else if(action==='copyBrief')await copy(brief(current()),'Company brief copied. Review it before sharing.');
 });
 $('view').addEventListener('submit',async event=>{
  event.preventDefault();const c=current(),id=event.target.id;if(!c)return;
  const val=name=>$(name).value.trim(), num=name=>val(name)===''?null:Number(val(name));
  if(id==='scenarioForm'){const data=Object.fromEntries(new FormData(event.target).entries());if(!M.scenario(data))return notify('Enter valid assumptions in every field.');c.scenario=data;await persist();notify('Scenario assumptions saved.');}
  if(id==='profileForm'){const stage=val('profileStage');if(!M.stages.includes(stage))return; c.profile={stage,offer:val('profileOffer'),nextReview:val('profileReview')};if(await persist()){render();notify('Company details saved.');}}
  if(id==='operationsForm'){const data=Object.fromEntries([...new FormData(event.target).entries()].map(([k,v])=>[k.slice(3),v]));if(!M.operations(data))return notify('Complete the operating assumptions with valid numbers.');c.operations=data;if(await persist())notify('Operating assumptions saved.');}
  if(id==='metricsForm'){c.records[month]={visits:num('metricVisits'),inquiries:num('metricInquiries'),jobs:num('metricJobs'),revenue:num('metricRevenue'),spend:num('metricSpend'),source:val('metricSource'),updatedAt:new Date().toISOString()};await persist();notify('Monthly record saved.');}
  if(id==='campaignForm'){const address=safeUrl(val('campaignUrl'));if(!address)return notify('Enter a valid HTTP or HTTPS landing page.');const u=new URL(address);u.searchParams.set('utm_source',val('campaignSource'));u.searchParams.set('utm_medium',val('campaignMedium'));u.searchParams.set('utm_campaign',val('campaignName'));$('campaignOutput').value=u.href;notify('Link created. Your analytics must be configured to record visits and conversions.');}
  if(id==='channelForm'){const name=val('channelName');if(!name)return notify('Enter a source name.');const item={id:M.uid(),month,source:name,inquiries:num('channelInquiries'),customers:num('channelCustomers'),revenue:num('channelRevenue'),spend:num('channelSpend')};const idx=c.channels.findIndex(x=>x.month===month&&x.source.toLowerCase()===name.toLowerCase());if(idx>=0)c.channels[idx]=item;else c.channels.push(item);await persist();render();notify('Monthly source record saved.');}
  if(id==='taskForm'){const title=val('taskTitle');if(!title)return notify('Enter an action.');c.tasks.push({id:M.uid(),title,category:val('taskCategory'),due:val('taskDue'),detail:val('taskDetail'),status:'To do'});await persist();render();notify('Action added.');}
  if(id==='notesForm'){c.notes=val('ownerNotes');c.competitors=val('competitorNotes');await persist();notify('Company notes saved.');}
 });
 function download(value) { const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='AskVeyza-encrypted-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
 $('exportData').addEventListener('click',async()=>{if(demo)return notify('Backups are available in the private workspace. Example changes are not saved.');try{await saveQueue;download(await M.encrypt(state,vaultKey,salt));notify('Encrypted backup prepared. Keep your access key to unlock it.');}catch{notify('Could not create the backup. Please keep this page open and try again.');}});
 $('importData').addEventListener('click',()=>{if(demo)return notify('Import is available in the private workspace.');$('importFile').click();});
 $('importFile').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>8e6)throw new Error('This backup is too large.');incoming=M.envelope(JSON.parse(await file.text()));$('backupKey').value='';$('importStatus').textContent='Existing companies are kept. Only new company IDs are imported.';$('importDialog').showModal();}catch(error){notify(error.message);}event.target.value='';});
 $('importForm').addEventListener('submit',async event=>{event.preventDefault();$('importConfirm').disabled=true;try{const key=await M.derive($('backupKey').value,incoming.salt);const data=await M.decrypt(incoming,key);const added=data.companies.filter(c=>!state.companies.some(x=>x.id===c.id));if(state.companies.length+added.length>200)throw new Error('This would exceed the 200-company limit.');state.companies.push(...added);await persist();$('importDialog').close();render();notify(`${added.length} companies imported. Existing company records were kept.`);incoming=null;}catch{$('importStatus').textContent='The backup could not be opened. Check its original access key and file. Existing records were kept.';}finally{$('backupKey').value='';$('importConfirm').disabled=false;}});
 for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{lastActive=Date.now();},{passive:true});
 setInterval(()=>{if(!demo&&state&&(Date.now()-lastActive>15*60*1000||Date.now()>sessionEnds))lock();},30000);
 if(demo){state=preview === 'empty' ? {version:1,selected:'',companies:[]} : M.sampleData();if(preview === '1')month='2026-09';showWorkspace();}
 else fetch('/api/owner-session',{cache:'no-store'}).then(r=>r.json()).then(data=>{$('setupNote').hidden=data.configured;$('loginStatus').textContent=data.configured?'Use your owner key. Company records stay on this device.':'Owner sign-in needs its one-time setup. Explore the example below.';$('unlock').disabled=!data.configured;}).catch(()=>{$('loginStatus').textContent='Sign-in service is unavailable. You can still explore the example workspace.';});
})();
