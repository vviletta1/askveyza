import * as T from '/api/cake-engine';

const byId = id => document.getElementById(id);
const stage = byId('modelStage');
const photo = byId('stage');
const controls = byId('viewControls');
const tau = Math.PI * 2;
const ink = { Cocoa:'#542e23', Berry:'#932349', Ivory:'#fff5db' };
const sponge = { Chocolate:'#67402e', Lemon:'#f2cf77', Vanilla:'#e0ba85', 'Red velvet':'#993a44', Strawberry:'#df98a0', Almond:'#d8ad78' };
const fillings = { 'Chocolate ganache':'#623d33', 'Raspberry preserves':'#ae3d56', 'Lemon curd':'#e5bb4b', 'Salted caramel':'#b27742', 'Strawberry cream':'#e7a1ad' };

function start(){
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-2,2,2,-2,.1,60);
  const cake = new T.Group(); scene.add(cake);
  scene.add(new T.HemisphereLight(0xfffaf0,0xbb9a93,2.15));
  const sun = new T.DirectionalLight(0xfff5e7,2.45);sun.position.set(-4,7,4);scene.add(sun);
  const sphere = new T.SphereGeometry(1,10,8);
  // A fine, repeatable surface grain catches the light as the cake turns.
  const grainCanvas=document.createElement('canvas');grainCanvas.width=grainCanvas.height=192;
  const brush=grainCanvas.getContext('2d'),grain=brush.createImageData(192,192);
  let seed=29;
  for(let i=0;i<192*192;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const tone=110+(seed>>>27)+12*Math.sin(Math.floor(i/192)*.26+Math.sin(i%192*.04));
    grain.data.set([tone,tone,tone,255],i*4);
  }
  brush.putImageData(grain,0,0);
  const surface=new T.CanvasTexture(grainCanvas);surface.wrapS=surface.wrapT=T.RepeatWrapping;
  let cut=false, close=false, photographic=false, angle=.18, elevation=.43, size=4, center=1;
  let previous='', drag=null;
  function render(){
    if(photographic || !stage.clientWidth)return;
    const w=stage.clientWidth,h=stage.clientHeight;
    renderer.setSize(w,h,false);
    const v=size/(close?1.38:1);
    camera.left=-v*w/h/2;camera.right=-camera.left;camera.top=v/2;camera.bottom=-v/2;
    camera.updateProjectionMatrix();
    camera.position.set(10*Math.sin(angle)*Math.cos(elevation),center+10*Math.sin(elevation),10*Math.cos(angle)*Math.cos(elevation));
    camera.lookAt(0,center,0);renderer.render(scene,camera);
  }
  function rebuild(){
    const d=window.currentCakeDesign;if(!d)return;
    const signature=JSON.stringify([d,cut]);if(signature===previous)return;previous=signature;
    for(const obj of [...cake.children]){
      cake.remove(obj);if(obj.geometry!==sphere)obj.geometry.dispose();
      obj.material.map?.dispose();obj.material.dispose();obj.dispose?.();
    }
    const count=window.cakeCatalog.tiers.indexOf(d.tiers)+1, heart=d.shape==='Heart';
    const height=.66, radius=1.36;
    function mesh(geo,color){
      const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.83,bumpMap:geo.attributes.uv?surface:null,bumpScale:.024,side:T.DoubleSide}));
      cake.add(mesh);return mesh;
    }
    const board=mesh(new T.LatheGeometry([[.001,-.09],[.68,-.09],[1.50,-.062],[1.61,-.024],[1.62,.003],[1.59,.018],[1.49,-.004],[.001,-.004]].map(([x,y])=>new T.Vector2(x,y)),100),'#e7d6c6');
    const foot=mesh(new T.LatheGeometry([[.001,-.43],[.72,-.43],[.74,-.39],[.45,-.33],[.31,-.14],[.45,-.09]].map(([x,y])=>new T.Vector2(x,y)),72),'#e1cbbb');
    const dots=new Map();
    function bead(color,x,y,z,sx,sy=sx,sz=sx,rotation=0){
      if(!dots.has(color))dots.set(color,[]);
      const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rotation;o.updateMatrix();dots.get(color).push(o.matrix);
    }
    function point(a,r){
      if(!heart)return [r*Math.cos(a),r*Math.sin(a)];
      return [r*Math.sin(a)**3,-r*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/17];
    }
    const first=cut?(heart ? .65 : 1.95):0, arc=cut?tau-1.05:tau;
    let topRadius=radius;
    for(let t=0;t<count;t++){
      const r=radius*(1-.64*t/Math.max(count-1,2)), y=t*height;topRadius=r;
      const edge=Array.from({length:97},(_,i)=>point(first+arc*i/96,r));
      const shape=new T.Shape();
      if(cut)shape.moveTo(0,0);else shape.moveTo(edge[0][0],-edge[0][1]);
      for(const [x,z] of edge)shape.lineTo(x,-z);shape.closePath();
      const recipe=d.recipe?.[t]||d;
      const frosting=window.cakeCatalog.colors[recipe.frosting];
      function layer(base,depth,color){
        const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:12});
        geo.rotateX(-Math.PI/2);mesh(geo,color).position.y=y+base;
      }
      if(cut){
        const crumb=sponge[recipe.flavor]||sponge.Vanilla, filling=fillings[recipe.filling]||'#fff0d8';
        layer(0,.195,crumb);layer(.195,.05,filling);layer(.245,.16,crumb);layer(.405,.05,filling);layer(.455,.175,crumb);layer(.63,.03,frosting);
        const coords=[];
        for(let i=1;i<edge.length;i++){
          const [x,z]=edge[i-1],[u,v]=edge[i];
          coords.push(x,y,z,u,y,v,x,y+height,z,u,y,v,u,y+height,v,x,y+height,z);
        }
        const outer=new T.BufferGeometry();outer.setAttribute('position',new T.Float32BufferAttribute(coords,3));outer.computeVertexNormals();mesh(outer,frosting).scale.set(1.004,1,1.004);
      }else layer(0,height,frosting);
      const n=Math.ceil(96*r/radius);
      for(let i=0;i<n;i++){
        const a=first+arc*i/n,[x,z]=point(a,r*1.006);
        if(d.finish==='Pearls'||heart)bead('#fff3d8',x,y+.037,z,.035);
        if(heart)bead(frosting,x,y+height,z,.078,.055,.065);
        if(d.finish==='Sprinkles'){
          const palette=['#ffd269','#7eb49d','#e696aa','#8a658a'];
          bead(palette[i%4],x,y+.08+(i*37%49)/100,z,.015,.033,.016,i*.8);
        }
        if(d.finish==='Icing swags'){
          bead('#fff0d4',x,y+height-.1-.135*Math.abs(Math.sin(a*6)),z,.035);
        }
      }
      if(d.finish==='Garden flowers'){
        for(let j=0;j<4;j++){
          const a=first+.24+(cut ? .65 : 1.0)+j*.24+t*.06,[x,z]=point(a,r*1.015),cy=y+.14+j*.12;
          for(let k=0;k<7;k++){
            const p=k*tau/7,dx=.078*Math.cos(p);
            bead('#fff6e4',x+dx*Math.sin(a),cy+.078*Math.sin(p),z-dx*Math.cos(a),.057,.057,.049);
          }bead('#ddae50',x*1.035,cy,z*1.035,.045);
        }
      }
    }
    // Set toppers along the back edge so the customer's inscription stays legible.
    const top=count*height;
    for(let i=0;i<3;i++){
      const a=-Math.PI/2+(i-1)*.72,x=Math.cos(a)*topRadius*.63,z=Math.sin(a)*topRadius*.63;
      if(d.topper==='Birthday candles'){
        const candleHeight=.34+.09*(i%2);
        const wax=mesh(new T.CylinderGeometry(.029,.033,candleHeight,14),['#d57f98','#80ada5','#e1bb76'][i]);
        wax.position.set(x,top+candleHeight/2,z);
        const wick=mesh(new T.CylinderGeometry(.007,.007,.034,8),'#584337');
        wick.position.set(x,top+candleHeight+.014,z);
      }else if(d.topper==='Macaron trio'){
        const shell=['#c4867f','#b69bc0','#92ac82'][i];
        bead(shell,x,top+.047,z,.126,.055,.116);
        bead('#fff1d7',x,top+.092,z,.113,.025,.105);
        bead(shell,x,top+.134,z,.126,.052,.116);
      }else if(d.topper==='Summer berries'){
        bead('#a63c50',x,top+.09,z,.094,.113,.085);
        bead('#72884f',x,top+.193,z,.055,.016,.052);
        bead('#404764',x+.079,top+.045,z+.055,.056);
        for(let n=0;n<5;n++)bead('#e9b283',x+.079*Math.sin(n),top+.07+.023*(n%3),z+.073*Math.cos(n),.006,.01,.006);
      }
    }
    for(const [color,matrices] of dots){
      const instances=new T.InstancedMesh(sphere,new T.MeshStandardMaterial({color}),matrices.length);
      matrices.forEach((m,i)=>instances.setMatrixAt(i,m));cake.add(instances);
    }
    if(d.inscription){
      const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384;
      const ctx=canvas.getContext('2d');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink[d.ink];
      ctx.font='italic 84px Georgia';const lines=d.inscription.match(/.{1,18}(?:\s|$)|.{1,18}/gu)||[];
      lines.forEach((line,i)=>ctx.fillText(line.trim(),384,192+(i-(lines.length-1)/2)*85,730));
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
      const label=new T.Mesh(new T.PlaneGeometry(topRadius*1.46,topRadius*.73),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
      label.rotation.x=-Math.PI/2;label.position.set(0,count*height+.015,cut?-.17*topRadius:0);cake.add(label);
    }
    center=count*height*.48;size=Math.max(3.65,count*height+1.4);render();
  }
  function view(){
    stage.hidden=photographic;photo.hidden=!photographic;
    byId('mode').textContent=photographic?'3D view':'Photo view';
    for(const id of ['rotate','zoom','slice'])byId(id).hidden=photographic;
    render();
  }
  stage.append(renderer.domElement);stage.hidden=false;photo.hidden=true;controls.hidden=false;
  byId('mode').onclick=()=>{photographic=!photographic;view()};
  byId('rotate').onclick=()=>{angle+=Math.PI/4;render()};
  byId('zoom').onclick=()=>{close=!close;byId('zoom').textContent=close?'Zoom out':'Zoom in';render()};
  byId('slice').onclick=()=>{cut=!cut;angle=0;byId('slice').setAttribute('aria-pressed',String(cut));byId('slice').textContent=cut?'Whole cake':'Show layers';rebuild()};
  stage.onpointerdown=e=>{drag=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId)};
  stage.onpointermove=e=>{if(!drag)return;angle+=(drag[0]-e.clientX)*.012;elevation=T.MathUtils.clamp(elevation+(e.clientY-drag[1])*.006,.12,1.25);drag=[e.clientX,e.clientY];render()};
  stage.onlostpointercapture=()=>{drag=null};
  renderer.domElement.addEventListener('webglcontextlost',()=>{stage.hidden=true;photo.hidden=false;controls.hidden=true});
  window.addEventListener('cake-design-change',rebuild);new ResizeObserver(render).observe(stage);rebuild();
}
try{start()}catch{stage.hidden=true;photo.hidden=false;controls.hidden=true}
