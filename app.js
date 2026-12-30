'use strict';
const $=s=>document.querySelector(s), id=s=>$('#'+s);
const video=$('video'), preview=$('canvas'), start=id('start'), shoot=id('shoot'), swap=id('swap'), save=id('save'), share=id('share');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let generation=0, facing='user', mirror=true, running=false, gamma=1, file;
id('art').innerHTML=('<div class="strip">'+[0,33.333,66.667,100].map(y=>'<i style="--y:'+y+'%"></i>').join('')+'<b>Villanás</b></div>').repeat(2);
id('full').hidden=!document.fullscreenEnabled;
id('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
function show(page){
 for(const name of ['home','studio','end'])id(name).hidden=page!==name;
}
function stop(message=''){
 generation++; running=false;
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
  lut[i]=5+246*(.65*t+.35*t*t*(3-2*t));
 }
 for(let y=0,k=0;y<h;y++){
  const dy=(y/h-.5)**2;
  for(let x=0;x<w;x++,k+=4){
   const tone=lut[(82*d[k]+148*d[k+1]+26*d[k+2])>>8];
   const edge=dy+(x/w-.5)**2;
   d[k]=d[k+1]=d[k+2]=tone*(1-.55*edge*edge)+(print?(Math.random()-.5)*6:0);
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
  show('studio');shoot.hidden=swap.hidden=false;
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
 running=shoot.hidden=swap.hidden=true;
 const token=generation;
 const strip=surface(1200,3940),ctx=strip.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,3940);
 const photo=surface(1120,840);
 try{
 for(let i=0;i<4;i++){
  id('status').textContent='0'+(i+1)+' / 04';
  for(let j=3;j;j--){
   id('number').textContent=j;await sleep(1000);
   if(token!==generation)return;
  }
  if(video.readyState<2)throw Error();
  id('number').textContent='';
  develop(photo,true);ctx.drawImage(photo,40,40+i*880);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)id('flash').animate([{opacity:.85},{opacity:0}],300);
  const slot=id('slots').children[i];slot.textContent='';slot.style.backgroundImage='url('+photo.toDataURL('image/jpeg',.65)+')';
  await sleep(480);if(token!==generation)return;
 }
 ctx.fillStyle='#141414';ctx.textAlign='center';ctx.font='italic bold 165px Georgia,serif';ctx.fillText('Villanás',600,3760);
 ctx.font='44px monospace';ctx.fillText(new Date().toLocaleDateString('hu-HU'),600,3860);
 const blob=await new Promise(r=>strip.toBlob(r,'image/jpeg',.96));
 if(token!==generation)return;
 if(!blob)throw Error();
 stop();show('end');
 save.download='villanas-'+Date.now()+'.jpg';
 $('img').src=save.href=URL.createObjectURL(blob);
 file=new File([blob],save.download,{type:blob.type});
 share.hidden=!navigator.canShare?.({files:[file]});
 }catch{stop('A sorozat megszakadt. Indítsd újra a kamerát!')}
};
share.onclick=()=>navigator.share({files:[file]}).catch(e=>{if(e.name!=='AbortError')save.click()});
id('again').onclick=()=>{
 URL.revokeObjectURL(save.href);$('img').removeAttribute('src');file=null;show('home');
};
