'use strict';
(async()=>{
 const form=document.getElementById('cakeForm'),f=form.elements,$=id=>document.getElementById(id);
 const shop=new URLSearchParams(location.search).get('shop') || 'demo';
 const date=new Date();f.date.min=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 const steps=[...form.querySelectorAll('.step')];
 const catalog=window.cakeCatalog;
 function choice(group,value,container,caption){
   const label=document.createElement('label'),input=document.createElement('input');
   input.type='radio';input.name=group;input.value=value;input.checked=!container.children.length;
   label.append(input,caption);container.append(label);return label;
 }
 catalog.tiers.forEach((tier,i)=>choice('tiers',tier,$('tierOptions'),String(i+1)).setAttribute('title',tier));
 for(const [name,hex] of Object.entries(catalog.colors)){
   const label=choice('frosting',name,$('colorOptions'),name);
   label.style.setProperty('--swatch',hex);
 }
 function photoPath(tier,finish,color){
   const style=catalog.finishes[finish];
   const original=tier<=3 && ['pearls','plain','sprinkles'].includes(style);
   const photographicColor=original && ['Ivory','Blush','Chocolate','Lavender'].includes(color)?color:'Blush';
   return {src:'/assets/images/cake-designs/'+tier+'-'+style+'-'+photographicColor.toLowerCase()+'.webp', tint:photographicColor!==color};
 }
 for(const finish of Object.keys(catalog.finishes)){
   const label=choice('finish',finish,$('finishOptions'),finish);
   const thumb=new Image();thumb.src=photoPath(1,finish,'Blush').src;thumb.alt='';label.prepend(thumb);
 }
 catalog.toppers.forEach(value=>choice('topper',value,$('topperOptions'),value));
 for(const flavor of catalog.flavors)f.flavor.add(new Option(flavor,flavor));
 for(const look of catalog.looks){
   const button=document.createElement('button');button.type='button';
   const thumb=new Image();thumb.alt='';thumb.src=photoPath(catalog.tiers.indexOf(look.tiers)+1,look.finish,look.frosting).src;
   if(look.frosting==='Sage')thumb.style.filter='hue-rotate(125deg) saturate(.65)';
   button.dataset.look=look.name;button.append(thumb,look.name);button.onclick=()=>{
     f.shape.value='Round';
     for(const key of ['tiers','flavor','filling','frosting','finish','topper'])f[key].value=look[key];
     draw();
   };
   $('looks').append(button);
 }
 for(const filling of catalog.fillings)f.filling.add(new Option(filling,filling));
 let frame=0,lastImage='';
 function showImage(source,color,alt){
   const img=$('cake'),canvas=$('tintedCake');
   img.alt=alt;canvas.setAttribute('aria-label',alt);
   const key=source.src+'|'+color;if(key===lastImage)return;lastImage=key;
   const current=++frame;
   img.src=source.src;img.hidden=false;canvas.hidden=true;
   if(!source.tint)return;
   img.decode().then(()=>{
     if(current!==frame)return;
     canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
     const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
     const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
     const target=catalog.colors[color].slice(1).match(/../g).map(v=>parseInt(v,16));
     for(let i=0;i<data.length;i+=4){
       const r=data[i],g=data[i+1],b=data[i+2];
       const mask=Math.max(0,Math.min(1,(r-g-9)/22,(b-g+13)/15));
       if(!mask)continue;
       const light=Math.pow((.30*r+.59*g+.11*b)/175,1.1);
       for(let c=0;c<3;c++)data[i+c]=data[i+c]*(1-mask)+Math.min(255,target[c]*light)*mask;
     }
     ctx.putImageData(pixels,0,0);canvas.hidden=false;img.hidden=true;
   }).catch(()=>{if(current===frame)lastImage='';});
 }
 let step=0;
 function design(){
   const heart=f.shape.value==='Heart';
   return {shape:f.shape.value,tiers:heart?'One tier':f.tiers.value,flavor:f.flavor.value,filling:f.filling.value,frosting:f.frosting.value,finish:heart?'Piped shells':f.finish.value,inscription:f.inscription.value.trim(),ink:f.ink.value,topper:f.topper.value};
 }
 function draw(){
   const d=design(),heart=d.shape==='Heart';
   for(const [i,button] of [...$('looks').children].entries()){
     const look=catalog.looks[i];
     button.setAttribute('aria-pressed',String(!heart && ['tiers','flavor','filling','frosting','finish','topper'].every(key=>look[key]===d[key])));
   }
   $('topperPhotoNote').hidden=d.topper==='None';
   $('tierChoice').hidden=heart;$('decorationChoice').hidden=heart;$('heartFinish').hidden=!heart;
   const tier=catalog.tiers.indexOf(d.tiers)+1;
   const source=heart?{src:'/assets/images/cake-designs/'+(d.frosting==='Ivory'?'heart':'heart-blush')+'.webp',tint:!['Ivory','Blush'].includes(d.frosting)}:photoPath(tier,d.finish,d.frosting);
   showImage(source,d.frosting,[d.shape+' cake',d.tiers,d.frosting+' frosting',d.finish].join(', '));
   window.currentCakeDesign=d;window.dispatchEvent(new Event('cake-design-change'));
   $('stage').dataset.shape=d.shape;
   const writing=$('inscription');
   writing.textContent=d.inscription;
   writing.style.color={Cocoa:'#542e23',Berry:'#932349',Ivory:'#fff5db'}[d.ink];
   writing.style.fontSize=(d.inscription.length>30?'4':d.inscription.length>15?'5':'6')+'cqw';
   $('designText').textContent=[d.shape,d.tiers,d.flavor,d.frosting,d.finish,...(d.topper==='None'?[]:[d.topper])].join(' · ');
 }
 function showStep(index,focus=true){
   step=index;document.querySelector('.designer').classList.toggle('choosing',step<2);steps.forEach((el,i)=>el.hidden=i!==step);
   [...$('studioNav').children].forEach((b,i)=>b.setAttribute('aria-current',i===step?'step':'false'));
   $('back').hidden=!step;$('next').hidden=step===steps.length-1;
   $('progress').textContent='Step '+(step+1)+' of '+steps.length;
   $('next').textContent=step===2?'Review request':'Continue';
   if(step===3){
     const d=design();const review=$('review');review.replaceChildren();
     for(const [label,value] of Object.entries({Cake:$('designText').textContent,Filling:d.filling,Lettering:d.inscription?d.inscription+' ('+d.ink+')':'None','Event date':f.date.value,Servings:f.servings.value,Contact:f.namedItem('name').value+' · '+f.email.value,Photo:photo?'Attached':'None',Notes:f.notes.value||'None'})){
       const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;review.append(dt,dd);
     }
   }
   if(focus)steps[step].querySelector('h2').focus();
 }
 function advance(){
   if(typeof reading==='boolean' && reading)return;
   for(const field of steps[step].querySelectorAll('input,select,textarea'))if(!field.reportValidity())return;
   if(step<steps.length-1)showStep(step+1);
 }
 [...$('studioNav').children].forEach((button,i)=>button.onclick=()=>{
   if(reading || sending)return;
   if(i===3 && !f.date.form.checkValidity()){showStep(2);form.reportValidity();return;}
   showStep(i);
 });
 $('back').onclick=()=>showStep(step-1);$('next').onclick=advance;
 form.addEventListener('input',draw);draw();showStep(0,false);
 let photo='',revision=0,reading=false,sending=false,ready=false,direct=false,contactEmail='';
 function update(){ $('next').disabled=reading; $('sendCake').disabled=!ready || sending || reading; }
 function clearPhoto(){revision++;photo='';reading=false;$('photo').value='';$('photoPreview').removeAttribute('src');$('photoPreview').hidden=true;$('removePhoto').hidden=true;$('photoStatus').textContent='';update();}
 $('removePhoto').onclick=clearPhoto;
 $('photo').onchange=async()=>{
   const file=$('photo').files[0];clearPhoto();if(!file)return;
   const version=revision;reading=true;update();$('photoStatus').textContent='Preparing photo…';
   let bitmap;
   try{
     if(!['image/jpeg','image/png'].includes(file.type)||file.size>8*1024*1024)throw Error();
     bitmap=await createImageBitmap(file);if(version!==revision)return;
     const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
     const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(bitmap,0,0,canvas.width,canvas.height);
     const url=canvas.toDataURL('image/jpeg',.74);photo=url.split(',')[1];if(photo.length>750000)throw Error();
     $('photoPreview').src=url;$('photoPreview').hidden=false;$('removePhoto').hidden=false;$('photoStatus').textContent='Photo attached.';
   }catch{if(version===revision){clearPhoto();$('photoStatus').textContent='Photo could not be attached. Choose a smaller JPG or PNG.';}}
   finally{bitmap?.close();if(version===revision){reading=false;update();}}
 };
 try{
   const res=await fetch('/api/cake-inquiry?shop='+encodeURIComponent(shop));const cfg=await res.json();if(!res.ok)throw Error(cfg.error);
   $('shop').textContent=cfg.name;$('destination').textContent=cfg.demo?'Test inquiry goes to Violetta at Ask.Veyza. No cake order is placed.':'Your request goes to '+cfg.name+' for availability and a quote.';
   direct=cfg.enabled;contactEmail=cfg.contactEmail;ready=!!contactEmail;
   if(!direct){$('sendCake').textContent='Prepare inquiry email';$('sendStatus').textContent='Your email app will open so you can review and send. Attach your original photo there.';}
   update();
   if(cfg.license)window.AskVeyzaOrderingHelp?.attach($('liveWidget'),cfg.license);
 }catch(e){$('destination').textContent=e.message || 'Bakery unavailable.';}
 form.onsubmit=async event=>{
   event.preventDefault();if(step<3){advance();return;}if(!ready || reading || sending || !form.reportValidity())return;
   sending=true;update();$('sendStatus').textContent='Sending inquiry…';
   try{
     const payload={...Object.fromEntries(new FormData(form)),...design(),shop,photo,servings:Number(f.servings.value)};
     if(!direct){
       const fields=['shape','tiers','flavor','filling','frosting','finish','topper','inscription','ink','servings','date','name','email','notes'];
       const message=fields.map(key=>key[0].toUpperCase()+key.slice(1)+': '+payload[key]).join('\n');
       location.href='mailto:'+encodeURIComponent(contactEmail)+'?subject=Cake%20design%20inquiry&body='+encodeURIComponent(message);
       $('sendStatus').textContent='Review and send in your email app.'+(photo?' Attach your original inspiration photo there.':'');
       return;
     }
     const res=await fetch('/api/cake-inquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
     const data=await res.json();if(!res.ok || data.ok!==true)throw Error(data.error || 'Delivery could not be confirmed.');
     $('sendStatus').textContent='Your inquiry was accepted for email delivery.';form.reset();clearPhoto();draw();showStep(0);
   }catch(e){$('sendStatus').textContent=e.name==='TimeoutError'?'Delivery could not be confirmed. Your design is still here.':e.message;}
   finally{sending=false;update();}
 };
})();
