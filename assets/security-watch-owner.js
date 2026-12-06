'use strict';
(() => {
  const panel=document.getElementById('watchResults');
  const refresh=document.getElementById('refreshWatch');
  let generation=0;
  function element(tag,text) {
    const node=document.createElement(tag);node.textContent=text;return node;
  }
  function describe(parent,row) {
    parent.append(element('h3',row.label),element('p',row.status+' · '+row.detail));
    if(row.period) parent.append(element('small','Activity date: '+row.period+' UTC. '));
    if(row.successful) parent.append(element('small','Last successful check: '+new Date(row.successful).toLocaleString()+'. '));
    if(row.approved) parent.append(element('p','Approved destination: '+row.approved));
  }
  async function load(){
    const request=++generation;
    if(document.getElementById('studio').hidden) return;
    if(['1','empty'].includes(new URLSearchParams(location.search).get('demo'))) {
      panel.textContent='Preview mode. Sign in to view enrolled businesses and real monitoring results.';return;
    }
    panel.textContent='Loading monitoring results…';
    try {
      const response=await fetch('/api/security-watch',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok) throw new Error();
      const {configured,report}=await response.json();
      if(request!==generation || document.getElementById('studio').hidden) return;
      panel.replaceChildren();
      if(!configured || !report) {panel.textContent='Needs setup. No monitoring results are available. Connect storage, enroll a business, and run the scheduler.';return;}
      const stale=Date.now()-Date.parse(report.at)>3*3600000;
      panel.append(element('p',(stale?'Overdue. Last known results from ':'Last run: ')+new Date(report.at).toLocaleString()));
      if(!report.clients.length) panel.append(element('p','No businesses enrolled.'));
      for(const client of report.clients){
        const card=document.createElement('article');card.className='panel';
        card.append(element('h2',client.name));
        if(client.error) card.append(element('p',client.error));
        else {
          if(!client.links.length) card.append(element('p','Booking and payment links: Needs setup.'));
          for(const row of [...client.links,...client.signals])describe(card,row);
          card.append(element('p','Alert delivery: '+client.delivery+' · '+client.pending+' waiting to send.'));
        }
        panel.append(card);
      }
    } catch {if(request===generation)panel.textContent='Results unavailable. Check the connection or sign in again.';}
  }
  refresh.addEventListener('click',load);
  document.querySelector('button[data-section=watch]').addEventListener('click',load);
  new MutationObserver(()=>{if(document.getElementById('studio').hidden){generation++;panel.replaceChildren();}}).observe(document.getElementById('studio'),{attributes:true,attributeFilter:['hidden']});
})();
