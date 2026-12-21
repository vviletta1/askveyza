(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const val = (id) => ($('#' + id).value || '').trim();
  let stars = 5, shift = 0;

  // ---- helpers ----
  const pick = (list, i) => list[(i + shift) % list.length];
  const clean = (t) => t.replace(/\s+([,.!?])/g, '$1').replace(/ {2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  const lower = (t) => t ? t.charAt(0).toLowerCase() + t.slice(1) : t;

  function replyParts() {
    const biz = val('biz') || 'our team', name = val('who'), liked = lower(val('liked')), issue = lower(val('issue'));
    const contact = val('contact'), sign = val('sign'), tone = $('#tone').value;
    const hi = name ? (tone === 'pro' ? `Dear ${name},` : `Hi ${name},`) : (tone === 'pro' ? 'Hello,' : 'Hi there,');
    const end = sign ? `\n\n${tone === 'pro' ? 'Kind regards' : 'Thank you'},\n${sign}` : '';
    return { biz, name, liked, issue, contact, tone, hi, end };
  }

  function positive(p, i) {
    const about = p.liked ? ` We're so glad you enjoyed ${p.liked}.` : '';
    const warm = [
      `${p.hi}\n\nThank you so much for the wonderful review!${about} It means a lot to everyone here at ${p.biz}, and we can't wait to see you again.${p.end}`,
      `${p.hi}\n\nThis made our day, thank you!${about} Customers like you are the reason we love what we do. See you next time!${p.end}`,
      `${p.hi}\n\nWe really appreciate you taking the time to share this.${about} Thank you for choosing ${p.biz}, and we hope to see you again soon.${p.end}`
    ];
    const pro = [
      `${p.hi}\n\nThank you for your five-star review.${p.liked ? ` We are pleased to hear you enjoyed ${p.liked}.` : ''} We appreciate your business and look forward to serving you again.${p.end}`,
      `${p.hi}\n\nThank you for sharing your experience with ${p.biz}.${p.liked ? ` We're glad ${p.liked} met your expectations.` : ''} We value your feedback and hope to work with you again.${p.end}`,
      `${p.hi}\n\nWe appreciate your kind words and your trust in ${p.biz}.${p.liked ? ` It's great to hear you were happy with ${p.liked}.` : ''} We look forward to your next visit.${p.end}`
    ];
    const short = [
      `${p.hi} Thank you so much!${p.liked ? ` Glad you loved ${p.liked}.` : ''} See you soon.${p.end}`,
      `Thank you${p.name ? ', ' + p.name : ''}! We really appreciate the review${p.liked ? ` and we're happy you enjoyed ${p.liked}` : ''}.${p.end}`,
      `${p.hi} Thanks for the kind words. It means a lot to us!${p.end}`
    ];
    return pick({ warm, pro, short }[p.tone], i);
  }

  function fourStar(p, i) {
    const about = p.liked ? ` We're happy you enjoyed ${p.liked}.` : '';
    const list = [
      `${p.hi}\n\nThank you for the great review!${about} If there's anything we could do to make your next visit a five-star one, we'd love to hear it.${p.contact ? ` You can reach us at ${p.contact}.` : ''}${p.end}`,
      `${p.hi}\n\nThanks so much for taking the time to leave a review.${about} We're always working to get better, and your feedback helps. Hope to see you again soon!${p.end}`,
      `${p.hi}\n\nWe appreciate you choosing ${p.biz} and sharing your experience.${about} Thank you, and we look forward to serving you again.${p.end}`
    ];
    if (p.tone === 'short') return pick([`${p.hi} Thank you for the review!${p.liked ? ` Glad you enjoyed ${p.liked}.` : ''} Hope to see you again soon.${p.end}`, `Thanks${p.name ? ', ' + p.name : ''}! We appreciate it and hope to see you again.${p.end}`], i);
    return pick(list, i);
  }

  function critical(p, i) {
    const what = p.issue ? ` about ${p.issue}` : '';
    const sorry = p.issue ? `We're sorry to hear ${p.issue}.` : `We're sorry your experience didn't meet your expectations.`;
    const reach = p.contact ? ` Please reach out to us directly at ${p.contact} so we can make this right.` : ` Please contact us directly so we can make this right.`;
    const mixed = stars === 3;
    const warm = [
      `${p.hi}\n\nThank you for your honest feedback. ${sorry} That isn't the experience we want for anyone, and we'd really like the chance to fix it.${reach}${p.end}`,
      `${p.hi}\n\n${sorry} Thank you for letting us know${what}. We take this seriously and are looking into it with our team.${reach}${p.end}`,
      `${p.hi}\n\nWe appreciate you taking the time to share this${mixed && p.liked ? `, and we're glad you enjoyed ${p.liked}` : ''}. ${sorry} We'd love to hear more and do better.${reach}${p.end}`
    ];
    const pro = [
      `${p.hi}\n\nThank you for your feedback. ${sorry} We hold ourselves to a high standard and have shared your comments with our team.${reach}${p.end}`,
      `${p.hi}\n\nWe appreciate you bringing this to our attention. ${sorry} We would welcome the opportunity to resolve this with you.${reach}${p.end}`,
      `${p.hi}\n\n${sorry} Your feedback helps us improve, and we would like to understand more about what happened.${reach}${p.end}`
    ];
    const short = [
      `${p.hi} ${sorry}${reach}${p.end}`,
      `${p.hi} Thank you for the feedback. ${sorry}${reach}${p.end}`
    ];
    return pick({ warm, pro, short }[p.tone], i);
  }

  function makeReplies() {
    const p = replyParts();
    const fn = stars === 5 ? positive : stars === 4 ? fourStar : critical;
    const labels = stars >= 4 ? ['Option 1', 'Option 2', 'Option 3'] : ['Option 1', 'Option 2', 'Option 3'];
    const seen = new Set(), out = [];
    for (let i = 0; i < 3; i++) { const t = clean(fn(p, i)); if (!seen.has(t)) { seen.add(t); out.push(t); } }
    render('#replies', out.map((t, i) => [labels[i], t]));
    tips();
  }

  function tips() {
    const base = ['Reply within a day or two. Customers notice quick replies.', 'Use their first name and mention something specific so it feels personal.', 'Keep it short. Most people read only the first couple of lines.'];
    const low = ['Stay calm and thank them, even if the review feels unfair.', 'Never share order details, health information or anything private in a public reply.', 'Move the conversation offline with a phone number or email.', 'If a review breaks Google\'s rules (spam, fake, or off-topic), you can report it from your Business Profile instead of arguing.'];
    $('#tips').innerHTML = (stars <= 3 ? low.concat(base.slice(0, 1)) : base).map((t) => `<li>${t}</li>`).join('');
  }

  function askMessages() {
    const biz = val('askBiz') || 'our business', name = val('askCust'), what = val('askWhat'), sign = val('askSign');
    const link = val('askLink') || '[your Google review link]';
    const hi = name ? `Hi ${name}` : 'Hi';
    const did = what ? ` with ${what}` : '';
    const s = sign ? `\n${sign}` : '';
    const s2 = sign ? ` - ${sign}` : '';
    const list = [
      ['Text message', `${hi}! Thank you for choosing ${biz}. It was a pleasure helping you${did}. If you have a minute, would you leave us a quick Google review? It really helps a small business like ours: ${link}${s2}`],
      ['Email', `Subject: Thank you from ${biz}\n\n${hi},\n\nThank you so much for choosing ${biz}. We loved helping you${did}, and we hope everything was just what you wanted.\n\nIf you have a minute, would you share your experience in a quick Google review? It helps other people in our community find us.\n\n${link}\n\nThank you again!${s || '\n' + biz}`],
      ['Follow-up (a few days later)', `${hi}, just checking in from ${biz}. We hope you're still happy with everything${did ? ' ' + did.trim() : ''}! If you get a chance, a short Google review would mean a lot to us: ${link}${s2}`]
    ];
    render('#asks', list.map(([l, t]) => [l, clean(t)]));
  }

  function render(sel, items) {
    const box = $(sel); box.innerHTML = '';
    items.forEach(([label, text]) => {
      const card = document.createElement('div'); card.className = 'rv-reply';
      const head = document.createElement('header'); const b = document.createElement('b'); b.textContent = label;
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Copy';
      head.append(b, btn);
      const ta = document.createElement('textarea'); ta.value = text; ta.rows = Math.min(14, Math.max(5, Math.ceil(text.length / 58) + text.split('\n').length)); ta.setAttribute('aria-label', label);
      const foot = document.createElement('div'); foot.className = 'rv-foot'; const count = document.createElement('span');
      const upd = () => { count.textContent = ta.value.length + ' characters'; }; upd(); ta.addEventListener('input', upd);
      const note = document.createElement('span'); note.textContent = 'You can edit before copying';
      foot.append(count, note);
      btn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand && document.execCommand('copy'); }
        btn.textContent = 'Copied'; btn.classList.add('done'); setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 1600);
      });
      card.append(head, ta, foot); box.append(card);
    });
  }

  // ---- wiring ----
  function setStars(n) {
    stars = n; shift = 0;
    document.querySelectorAll('#stars button').forEach((b) => { const s = +b.dataset.s; b.classList.toggle('on', s <= n); b.setAttribute('aria-checked', String(s === n)); });
    $('#issueBox').hidden = n >= 4; $('#contactBox').hidden = n === 5;
    $('#likedLabel').firstChild.textContent = n <= 2 ? 'Anything they liked? ' : 'What did they mention? ';
    makeReplies();
  }
  document.querySelectorAll('#stars button').forEach((b) => b.addEventListener('click', () => setStars(+b.dataset.s)));
  $('#replyForm').addEventListener('input', makeReplies);
  $('#replyForm').addEventListener('submit', (e) => e.preventDefault());
  $('#shuffle').addEventListener('click', () => { shift++; makeReplies(); });
  $('#askForm').addEventListener('input', askMessages);
  $('#askForm').addEventListener('submit', (e) => e.preventDefault());

  const tabs = [['#tabReply', '#replyPanel'], ['#tabAsk', '#askPanel']];
  tabs.forEach(([t, p]) => $(t).addEventListener('click', () => {
    tabs.forEach(([t2, p2]) => { $(t2).setAttribute('aria-selected', String(t2 === t)); $(p2).hidden = p2 !== p; });
    history.replaceState(null, '', p === '#askPanel' ? '#ask' : '#reply');
  }));
  if (location.hash === '#ask') $('#tabAsk').click();

  setStars(5); askMessages();
})();
