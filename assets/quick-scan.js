(function () {
  'use strict';
  const form = document.getElementById('quickScanForm'); if (!form) return;
  const out = document.getElementById('quickScanResult'), btn = form.querySelector('button'), input = document.getElementById('quickScanUrl');
  const plain = {
    https: ['Secure address (https)', 'Your site should open with https so browsers don’t warn visitors.'],
    title: ['Clear page title for Google', 'Add a title with your service and city, like “Custom Cakes in Cypress | Your Bakery”.'],
    description: ['Google search description', 'Add a one-sentence description so Google shows what you do.'],
    heading: ['Main headline on the page', 'Add one clear headline that says what you offer.'],
    mobile: ['Set up for phones', 'Your page needs a phone setting so it fits small screens.'],
    contact: ['Tap-to-call or email link', 'Add a phone or email link customers can tap on their phone.'],
    action: ['A way to book or ask for a quote', 'Add a clear button or form for booking or requesting a quote.'],
    share: ['Picture when shared on social media', 'Set a share image so links look good on Facebook and in texts.']
  };
  const ES = document.documentElement.lang === 'es';
  const T = ES ? {checking:'Revisando…',again:'Revisar mi sitio',wait:'Leyendo tu página principal. Tarda unos segundos…',fail:'La revisión no funcionó. Inténtalo de nuevo en un minuto.',good:'cosas básicas están bien en',resp:'primera respuesta en',helpFix:'¿Quieres ayuda para arreglarlas? Te envío una revisión personal gratis con lo más importante primero.',helpOk:'¡Buen comienzo! Una revisión personal gratis va más a fondo: tus servicios, fotos y qué tan fácil es reservar.',cta:'Quiero mi revisión gratis',scope:'Revisamos una página pública sin ejecutar sus scripts. No medimos posiciones en Google, visitas, velocidad en teléfonos ni formularios.'} : {checking:'Checking…',again:'Check my website',wait:'Reading your homepage. This takes a few seconds…',fail:'The check didn’t work. Try again in a minute.',good:'basics look good on',resp:'first response in',helpFix:'Want help fixing these? I’ll send you a free personal review with the most important fix first.',helpOk:'Great start! A free personal review looks deeper: your services, photos and how easy it is to book.',cta:'Get my free personal review',scope:''};
  if (ES) Object.assign(plain, {https:['Dirección segura (https)','Tu sitio debe abrir con https para que el navegador no muestre avisos.'],title:['Título claro para Google','Agrega un título con tu servicio y ciudad, como “Pasteles personalizados en Cypress | Tu Pastelería”.'],description:['Descripción para Google','Agrega una frase que diga lo que haces para que Google la muestre.'],heading:['Titular principal de la página','Agrega un titular claro que diga lo que ofreces.'],mobile:['Preparado para teléfonos','Tu página necesita un ajuste para que se vea bien en pantallas pequeñas.'],contact:['Enlace para llamar o escribir','Agrega un teléfono o correo que los clientes puedan tocar desde su celular.'],action:['Una forma de reservar o pedir cotización','Agrega un botón o formulario claro para reservar o pedir una cotización.'],share:['Imagen al compartir en redes','Agrega una imagen para que tu enlace se vea bien en Facebook y en mensajes.']});
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = input.value.trim(); if (!url) return input.focus();
    btn.disabled = true; btn.textContent = T.checking;
    const pv = document.getElementById('quickScanPreview'); if (pv) pv.hidden = true;
    out.hidden = false; out.innerHTML = `<p class="qs-wait">${T.wait}</p>`;
    try {
      const r = await fetch('/api/quick-scan', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({url})});
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((ES && r.status !== 429 ? '' : data.error) || T.fail);
      const good = data.findings.filter((f) => f.status === 'detected'), fix = data.findings.filter((f) => f.status !== 'detected');
      const host = (() => { try { return new URL(data.url).hostname; } catch { return url; } })();
      out.innerHTML = `<div class="qs-score"><b>${data.passed} ${ES ? 'de' : 'of'} ${data.total}</b><span>${T.good} <strong>${esc(host)}</strong>${data.loadMs ? ` · ${T.resp} ${(data.loadMs / 1000).toFixed(1)} s` : ''}</span></div>
        <ul class="qs-list">${fix.map((f) => `<li class="fix"><i aria-hidden="true">!</i><div><b>${esc((plain[f.id] || [f.label])[0])}</b><span>${esc((plain[f.id] || [, f.action])[1])}</span></div></li>`).join('')}
        ${good.map((f) => `<li class="ok"><i aria-hidden="true">✓</i><div><b>${esc((plain[f.id] || [f.label])[0])}</b></div></li>`).join('')}</ul>
        <div class="qs-next"><p>${fix.length ? T.helpFix : T.helpOk}</p><a class="btn primary" href="${ES ? '#contacto' : '#contact'}" data-page-link="contact" id="qsReview">${T.cta}</a></div>
        <p class="qs-scope">${esc(T.scope || data.scope)}</p>`;
      const link = document.getElementById('qsReview');
      link.addEventListener('click', () => { const w = document.getElementById('website'); if (w && !w.value) w.value = data.url; });
    } catch (err) {
      out.innerHTML = `<p class="qs-error">${esc(err.message)}</p>`;
    } finally { btn.disabled = false; btn.textContent = T.again; }
  });
})();
