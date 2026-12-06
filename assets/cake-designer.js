'use strict';
(async()=>{
 const form=document.getElementById('cakeForm'),f=form.elements,$=id=>document.getElementById(id);
 const shop=new URLSearchParams(location.search).get('shop') || 'demo';
 const date=new Date();f.date.min=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 const steps=[...form.querySelectorAll('.step')];
 let step=0;
 function design(){
   const heart=f.shape.value==='Heart';
   return {shape:f.shape.value,tiers:heart?'One tier':f.tiers.value,flavor:f.flavor.value,frosting:heart?'Ivory':f.frosting.value,finish:heart?'Piped shells':f.finish.value,inscription:f.inscription.value.trim(),ink:f.ink.value};
 }
 function draw(){
   const d=design(),heart=d.shape==='Heart';
   $('tierChoice').hidden=heart;$('roundFinish').hidden=heart;$('heartFinish').hidden=!heart;
   const image=heart?'heart':(f.tiers.selectedIndex+1)+'-'+d.finish.toLowerCase()+'-'+d.frosting.toLowerCase();
   $('cake').src='/assets/images/cake-designs/'+image+'.webp';
   $('cake').alt=[d.shape+' cake',d.tiers,d.frosting+' frosting',d.finish].join(', ');
   $('stage').dataset.shape=d.shape;
   const writing=$('inscription');
   writing.textContent=d.inscription;
   writing.style.color={Cocoa:'#542e23',Berry:'#932349',Ivory:'#fff5db'}[d.ink];
   writing.style.fontSize=(d.inscription.length>30?'4':d.inscription.length>15?'5':'6')+'cqw';
   $('designText').textContent=[d.shape,d.tiers,d.flavor,d.frosting,d.finish].join(' · ');
 }
 function showStep(index,focus=true){
   step=index;steps.forEach((el,i)=>el.hidden=i!==step);
   $('back').hidden=!step;$('next').hidden=step===steps.length-1;
   $('progress').textContent='Step '+(step+1)+' of '+steps.length;
   $('next').textContent=step===2?'Review request':'Continue';
   if(step===3){
     const d=design();const review=$('review');review.replaceChildren();
     for(const [label,value] of Object.entries({Cake:$('designText').textContent,Lettering:d.inscription?d.inscription+' ('+d.ink+')':'None','Event date':f.date.value,Servings:f.servings.value,Contact:f.namedItem('name').value+' · '+f.email.value,Photo:photo?'Attached':'None',Notes:f.notes.value||'None'})){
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
       const fields=['shape','tiers','flavor','frosting','finish','inscription','ink','servings','date','name','email','notes'];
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
