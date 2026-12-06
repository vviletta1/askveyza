'use strict';
(async()=>{
 const form=document.getElementById('cakeForm'),f=form.elements,$=id=>document.getElementById(id);
 const shop=new URLSearchParams(location.search).get('shop') || 'demo';
 const ctx=$('cake').getContext('2d'), colors={Ivory:'#ffedca',Blush:'#f2aeb9',Lavender:'#c5afe3',Chocolate:'#926951'};
 const date=new Date();f.date.min=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
 function draw(){
   const count=f.tiers.selectedIndex+1;ctx.clearRect(0,0,640,470);
   ellipse(320,377,216,32,'#d6bbb1');ellipse(320,366,213,28,'#fff9ee');
   for(let tier=0;tier<count;tier++){
     const radius=175-tier*38,y=342-tier*76,height=77;
     const shade=ctx.createLinearGradient(320-radius,0,320+radius,0);shade.addColorStop(0,colors[f.frosting.value]);shade.addColorStop(.63,colors[f.frosting.value]);shade.addColorStop(1,'#aa8376');
     ellipse(320,y,radius,25,shade);ctx.fillStyle=shade;ctx.fillRect(320-radius,y-height,radius*2,height);
     ellipse(320,y-height,radius,25,colors[f.frosting.value]);
     if(f.finish.value==='Pearls')for(let i=0;i<=24;i++){const angle=Math.PI*i/24;ellipse(320+radius*Math.cos(angle),y+24*Math.sin(angle),5,5,'#fff9ef');}
     if(f.finish.value==='Sprinkles')for(let i=0;i<45;i++){const x=320-radius+10+(i*47)%(radius*2-20);const yy=y-height+18+(i*23)%50;ctx.save();ctx.translate(x,yy);ctx.rotate(i%3-.8);ctx.fillStyle=['#ab345d','#fbca50','#5a99a3'][i%3];ctx.fillRect(-2,-4,4,9);ctx.restore();}
   }
   $('designText').textContent=[f.tiers.value,f.flavor.value,f.frosting.value+' frosting',f.finish.value].join(' · ');
 }
 form.addEventListener('change',draw);draw();
 let photo='',revision=0,reading=false,sending=false,ready=false,direct=false,contactEmail='';
 function update(){ $('sendCake').disabled=!ready || sending || reading; }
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
   event.preventDefault();if(!ready || reading || sending || !form.reportValidity())return;
   sending=true;update();$('sendStatus').textContent='Sending inquiry…';
   try{
     const payload={...Object.fromEntries(new FormData(form)),shop,photo,servings:Number(f.servings.value)};
     if(!direct){
       const fields=['tiers','flavor','frosting','finish','servings','date','name','email','notes'];
       const message=fields.map(key=>key[0].toUpperCase()+key.slice(1)+': '+payload[key]).join('\n');
       location.href='mailto:'+encodeURIComponent(contactEmail)+'?subject=Cake%20design%20inquiry&body='+encodeURIComponent(message);
       $('sendStatus').textContent='Review and send in your email app.'+(photo?' Attach your original inspiration photo there.':'');
       return;
     }
     const res=await fetch('/api/cake-inquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
     const data=await res.json();if(!res.ok || data.ok!==true)throw Error(data.error || 'Delivery could not be confirmed.');
     $('sendStatus').textContent='Your inquiry was accepted for email delivery.';form.reset();clearPhoto();draw();
   }catch(e){$('sendStatus').textContent=e.name==='TimeoutError'?'Delivery could not be confirmed. Your design is still here.':e.message;}
   finally{sending=false;update();}
 };
})();
