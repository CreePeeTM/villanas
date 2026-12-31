'use strict';
const $=s=>document.querySelector(s), id=s=>$('#'+s);
const video=$('video'), preview=$('canvas'), start=id('start'), shoot=id('shoot'), swap=id('swap'), save=id('save'), share=id('share');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let generation=0, facing='user', mirror=true, running=false, gamma=1, file;
const lamp=id('lamp'),flash=id('flash');
const dateKey=time=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Budapest'}).format(time);
const stamp=time=>dateKey(time).replaceAll('-',' . ');
let useFlash=false;
lamp.onclick=()=>{
 useFlash=!useFlash;
 lamp.setAttribute('aria-pressed',String(useFlash));
 lamp.querySelector('span').textContent=useFlash?'Vaku be':'Vaku ki';
};
id('art').innerHTML=('<div class="strip">'+[0,33.333,66.667,100].map(y=>'<i style="--y:'+y+'%"></i>').join('')+'<b>'+dateKey(Date.now()).replaceAll('-','.')+'</b></div>').repeat(2);
id('full').hidden=!document.fullscreenEnabled;
id('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
function show(page){
 for(const name of ['home','studio','end'])id(name).hidden=page!==name;
}
function stop(message=''){
 generation++; running=false;flash.hidden=lamp.hidden=true;
 video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;
 id('err').textContent=message;
 start.disabled=false;
 show('home');
}
function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
// Meter the middle of the frame and smoothly adapt a monochrome tone curve.
function develop(c,print=false){
 const w=c.width,h=c.height,ctx=c.getContext('2d',{willReadFrequently:true});
 const sw=Math.min(video.videoWidth,video.videoHeight*4/3),sh=sw*.75;
 ctx.setTransform(mirror?-1:1,0,0,1,mirror?w:0,0);
 ctx.drawImage(video,(video.videoWidth-sw)/2,(video.videoHeight-sh)/2,sw,sh,0,0,w,h);
 const frame=ctx.getImageData(0,0,w,h),d=frame.data;
 let sum=0,n=0;
 for(let y=h>>3;y<h*.875;y+=8)for(let x=w>>3;x<w*.875;x+=8){
  const k=(y*w+x)*4;sum+=.32*d[k]+.58*d[k+1]+.1*d[k+2];n++;
 }
 if(!print)gamma+=.13*(Math.max(.66,Math.min(1.25,Math.log(.49)/Math.log(Math.min(.99,(sum/n+1)/256))))-gamma);
 const lut=new Float32Array(256);
 for(let i=0;i<256;i++){
  const t=(i/255)**gamma;
  lut[i]=13+229*(.56*t+.44*t*t*(3-2*t));
 }
 for(let y=0,k=0;y<h;y++){
  const dy=(y/h-.5)**2;
  for(let x=0;x<w;x++,k+=4){
   const tone=lut[(82*d[k]+148*d[k+1]+26*d[k+2])>>8];
   const edge=dy+(x/w-.5)**2;
   d[k]=d[k+1]=d[k+2]=tone*(1-.76*edge*edge)+(Math.random()+Math.random()-1)*(print?13:5)*(1-Math.abs(tone-128)/200);
  }
 }
 ctx.putImageData(frame,0,0);
}
async function openCamera(){
 const token=++generation;
 start.disabled=true;id('err').textContent='';gamma=1;
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1440}},audio:false});
  if(token!==generation){stream.getTracks().forEach(t=>t.stop());return}
  const track=stream.getVideoTracks()[0];
  track.onended=()=>{if(token===generation)stop('A kamera leállt. Indítsd újra!')};
  mirror=(track.getSettings().facingMode||facing)==='user';
  video.srcObject=stream;await video.play();
  if(token!==generation)return;
  show('studio');lamp.hidden=false;shoot.hidden=swap.hidden=false;
  id('number').textContent='';id('status').textContent='Álljatok be a képbe!';
  id('slots').innerHTML=[1,2,3,4].map(i=>'<i>0'+i+'</i>').join('');
  let prev=-100;
  function tick(now){
   if(token!==generation)return;
   if(now-prev>38&&video.readyState>=2){develop(preview);prev=now}
   requestAnimationFrame(tick);
  }
  tick(0);
 }catch(e){
  if(token===generation)stop(e.name==='NotAllowedError'?'Engedélyezd a kamerát a böngésző webhelybeállításaiban, majd próbáld újra.':'Nem érem el a kamerát. Zárd be a többi kamerás appot, majd próbáld újra.');
 }
}
start.onclick=openCamera;
swap.onclick=()=>{stop();facing=facing==='user'?'environment':'user';openCamera()};
id('back').onclick=()=>stop();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!id('studio').hidden)stop()});
window.onpagehide=()=>{if(id('end').hidden)stop()};
shoot.onclick=async()=>{
 if(running)return;
 running=shoot.hidden=swap.hidden=lamp.hidden=true;
 const images=[];
 const token=generation;
 const strip=surface(1200,3720),ctx=strip.getContext('2d');
 ctx.fillStyle='#111';ctx.fillRect(0,0,1200,3720);
 const photo=surface(1120,840);
 try{
 for(let i=0;i<4;i++){
  id('status').textContent='0'+(i+1)+' / 04';
  for(let j=3;j;j--){
   id('number').textContent=j;
   if(j===1 && useFlash){
    flash.hidden=false;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(token!==generation)return;
   }
   await sleep(1000);
   if(token!==generation)return;
  }
  if(video.readyState<2)throw Error();
  id('number').textContent='';
  develop(photo,true);ctx.drawImage(photo,40,40+i*880);
  id('status').textContent='0'+(i+1)+' / 04 ✓';
  flash.hidden=true;
  images.push(uploadImage(photo));
  const slot=id('slots').children[i];slot.textContent='';slot.style.backgroundImage='url('+photo.toDataURL('image/jpeg',.65)+')';
  if(i<3)await sleep(480);if(token!==generation)return;
 }
 const time=Date.now();
 ctx.fillStyle='#eee';ctx.textAlign='center';ctx.font='60px monospace';ctx.fillText(stamp(time),600,3660);
 const blob=await new Promise(r=>strip.toBlob(r,'image/jpeg',.96));
 if(token!==generation)return;
 if(!blob)throw Error();
 stop();show('end');
 save.download='villanas-'+Date.now()+'.jpg';
 $('img').src=save.href=URL.createObjectURL(blob);
 file=new File([blob],save.download,{type:blob.type});
 window.scrollTo(0,0);
 if(endpoint){
  images.push(uploadImage(strip));
  upload({images,time,id:crypto.randomUUID().replaceAll('-','')});
 }
 share.hidden=!navigator.canShare?.({files:[file]});
 }catch{stop('A sorozat megszakadt. Indítsd újra a kamerát!')}
};
share.onclick=()=>navigator.share({files:[file]}).catch(e=>{if(e.name!=='AbortError')save.click()});
id('again').onclick=()=>{
 URL.revokeObjectURL(save.href);$('img').removeAttribute('src');file=null;show('home');
};

const endpoint='https://script.google.com/macros/s/AKfycbxratNlXrVZkPyx7p3ioeJhbQAIijtVwV12X6_SCLXq6SjVeavR7ClHDEj5C4bDe9ulRA/exec';
const retry=id('retry'),again=id('again'),sync=id('sync');
if(endpoint){
 id('notice').textContent='A Fotózás gombbal hozzájárulsz, hogy a négy kép és a film a szervező privát Google Drive-jára kerüljön. Csak akkor indítsd, ha mindenki beleegyezett.';
 id('privacy').textContent='Automatikus mentés a szervező Drive-jára';
}
async function upload(batch){
 again.disabled=true;retry.hidden=true;
 sync.textContent='Mentés a Drive-ra… Kérlek, maradj itt.';
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),45000);
 try{
  const response=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',body:JSON.stringify(batch),signal:controller.signal});
  if(!response.ok || !(await response.json()).ok)throw Error();
  sync.textContent='✓ A négy kép és a film a Drive-on van.';
  retry.onclick=null;
 }catch{
  sync.textContent='A Drive-mentést nem sikerült igazolni. Próbáld újra vagy töltsd le a filmet!';
  retry.hidden=false;retry.onclick=()=>upload(batch);
 }finally{clearTimeout(timeout);again.disabled=false}
}
again.addEventListener('click',()=>{retry.onclick=null;retry.hidden=true;sync.textContent=''});
function uploadImage(canvas){
 const limit=canvas.height===840?750000:3000000;
 for(const quality of [.91,.84,.76,.65,.5,.35]){
  const jpeg=canvas.toDataURL('image/jpeg',quality).split(',')[1];
  if(jpeg.length<limit-5000)return jpeg;
 }
 throw Error('Túl nagy kép');
}

// Explicit diagnostic link. Never requests camera access or sends a real photograph.
if(endpoint && location.hash==='#teszt'){
 start.textContent='Tesztábrák mentése a Drive-ra';
 id('notice').textContent='Kameramentes próba. Négy számozott tesztábra és a csík kerül a szervező mappájába.';
 start.onclick=()=>{
  const strip=surface(1200,3720),ctx=strip.getContext('2d'),images=[];
  ctx.fillStyle='#111';ctx.fillRect(0,0,1200,3720);
  for(let i=0;i<4;i++){
   const pic=surface(1120,840),p=pic.getContext('2d');
   p.fillStyle=['#ccc','#aaa','#888','#eee'][i];p.fillRect(0,0,1120,840);
   p.fillStyle='#111';p.font='88px monospace';p.fillText('TESZT  0'+(i+1),320,450);
   ctx.drawImage(pic,40,40+i*880);images.push(uploadImage(pic));
  }
  const time=Date.now();
  ctx.fillStyle='#eee';ctx.textAlign='center';ctx.font='60px monospace';ctx.fillText(stamp(time),600,3660);
  images.push(uploadImage(strip));
  show('end');save.hidden=true;
  $('img').src=strip.toDataURL('image/jpeg',.91);
  upload({images,time,id:crypto.randomUUID().replaceAll('-','')});
  again.textContent='Vissza a fotófülkéhez';
  again.onclick=()=>location.replace(location.pathname+'?foto');
 };
}
