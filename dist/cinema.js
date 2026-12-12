const reel=$('reel'),film=$('film'),motion=matchMedia('(prefers-reduced-motion: reduce)')
let frameHandle,scanStart,waiting=false,animationDone=false
const grain=document.createElement('canvas')
grain.width=grain.height=192
const grainCtx=grain.getContext('2d'),noise=grainCtx.createImageData(192,192)
for(let i=0;i<noise.data.length;i+=4){
 const v=Math.random()*255
 noise.data.set([v,v,v,255],i)
}
grainCtx.putImageData(noise,0,0)
function drawLeader(ms){
 const w=film.clientWidth,h=film.clientHeight,d=Math.min(devicePixelRatio,1.6)
 if(film.width!==Math.round(w*d)||film.height!==Math.round(h*d)){
  film.width=Math.round(w*d);film.height=Math.round(h*d)
 }
 const g=film.getContext('2d'),pi=Math.PI,r=Math.min(h*.276,w*.32),cx=w/2,cy=h/2
 const step=ms/500,phase=step%1,count=Math.max(0,7-Math.floor(step)),angle=phase*2*pi-pi/2
 g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h)
 g.save()
 g.translate(cx,cy+(Math.random()-.5)*1.4)
 const a=w*.485,b=h*.424
 g.beginPath();g.moveTo(-a,-b*.9);g.quadraticCurveTo(0,-b*1.1,a,-b*.9);g.quadraticCurveTo(a*1.05,0,a,b*.9);g.quadraticCurveTo(0,b*1.1,-a,b*.9);g.quadraticCurveTo(-a*1.05,0,-a,-b*.9);g.clip()
 const bg=g.createRadialGradient(0,0,0,0,0,Math.hypot(a,b))
 bg.addColorStop(0,'#1a1d1f');bg.addColorStop(.82,'#0b0d10');bg.addColorStop(1,'#020305')
 g.fillStyle=bg;g.fillRect(-cx,-cy,w,h)
 function line(x,y,X,Y,color,width=1){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 line(-cx,0,cx,0,'#cbd9ec40');line(0,-cy,0,cy,'#cbd9ec40')
 for(let s of [-1,1]){
  g.fillStyle='#cfd2dc30'
  for(let i=-4;i<=4;i++)g.fillRect(s*(a*.962-i*i*.001*w)-w*.005,i*b*.197-b*.031,w*.01,b*.062)
  for(let t of [-1,1]){
   const x=s*a*.843,y=t*b*.575,L=Math.min(13,w*.014)
   line(x-L,y,x+L,y,'#eeeeee6b');line(x,y-L,x,y+L,'#eeeeee6b')
   g.beginPath();g.arc(x,y,L*.62,0,pi*2);g.stroke()
  }
 }
 g.beginPath();g.moveTo(0,0);g.arc(0,0,r,-pi/2,angle);g.closePath();g.fillStyle='#d7e4ff26';g.fill()
 for(const n of [1,.84]){
  g.beginPath();g.arc(0,0,r*n,0,2*pi);g.strokeStyle=n===1?'#eeeeee9e':'#eeeeee66';g.lineWidth=n===1?2:1;g.stroke()
 }
 for(let i=0;i<60;i++){
  const x=Math.cos(i*pi/30),y=Math.sin(i*pi/30),m=i%5?1.036:1.09
  line(x*r*1.018,y*r*1.018,x*r*m,y*r*m,i%5?'#ffffff25':'#ffffff77')
 }
 line(0,0,r*Math.cos(angle),r*Math.sin(angle),'#fffefaab',2)
 g.textAlign='center';g.textBaseline='middle';g.font='bold '+r*1.27+'px Arial'
 g.shadowColor='#fff9';g.shadowBlur=17;g.fillStyle='#f6f7f6';g.fillText(count,0,r*.047);g.shadowBlur=0
 const fs=Math.max(10,Math.min(w*.015,18))
 g.font='bold '+fs+'px monospace';g.fillStyle='#d7d9dbb0'
 g.textAlign='left';g.fillText('PICTURE START',-a*.89,-b*.745);g.fillText('METATRACE',-a*.89,b*.745)
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 g.textAlign='right';g.fillText('00:00:'+pad(ms/1000)+':'+pad(ms%1000*.024),a*.89,-b*.745)
 g.fillText('REEL  01 / 01',a*.89,b*.745)
 g.globalAlpha=.085;g.translate(-cx-Math.random()*190,-cy-Math.random()*190);g.fillStyle=g.createPattern(grain,'repeat');g.fillRect(0,0,w+192,h+192)
 g.restore()
}
function endIntro(){
 stopScan();cancelAnimationFrame(frameHandle);reel.hidden=true;document.body.classList.remove('projecting')
 document.querySelector('main').inert=false;document.querySelector('header').inert=false
}
function resetIntro(){
 endIntro();document.body.classList.remove('reportMode','reveal');waiting=false;animationDone=false
}
function showReport(){
 if(!waiting)return
 waiting=false;document.body.classList.add('reportMode')
 if(!motion.matches&&!animationDone)document.body.classList.add('reveal')
 endIntro();$('results').focus({preventScroll:true})
}
function startIntro(file,animate){
 scanStart=performance.now();write('runtime','Reading file…')
 animationDone=!animate||motion.matches
 if(animationDone)return
 reel.hidden=false;document.body.classList.add('projecting')
 document.querySelector('main').inert=true;document.querySelector('header').inert=true
 write('reelName',file.name);$('skip').focus({preventScroll:true})
 const tick=()=>{
  const ms=performance.now()-scanStart
  if(ms>=3500&&ms<6900){
   if($('scanner').hidden)beginScan(file)
   scanFrame((ms-3500)/3400)
   frameHandle=requestAnimationFrame(tick);return
  }
  if(ms>=6900){
   if(waiting)showReport()
   else{animationDone=true;endIntro()}
   return
  }
  drawLeader(ms);frameHandle=requestAnimationFrame(tick)
 }
 tick()
}
function fileReady(){
 write('runtime','Indexing complete · '+((performance.now()-scanStart)/1000).toFixed(3)+' s')
 waiting=true
 if(animationDone||reel.hidden)showReport()
}
function skipFilm(){if(reel.hidden)return;animationDone=true;endIntro();showReport()}
$('skip').onclick=skipFilm
document.addEventListener('keydown',e=>{if(e.key==='Escape')skipFilm()})
motion.addEventListener('change',()=>{if(motion.matches)skipFilm()})
let lastCode=-1,scannerFile
function stopScan(){
 show('scanner',false);show('film',true);$('scanImage').replaceChildren();scannerFile=null;lastCode=-1
}
function beginScan(file){
 scannerFile=file;show('film',false);show('scanner',true)
 write('scanLabel',file.name)
}
function scanFrame(t){
 const deck=$('deck'),c=$('stream'),g=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight
 if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 const enter=1-Math.pow(1-Math.min(t*5,1),3),finish=Math.max(0,(t-.86)/.14)
 const a=1-finish*finish
 deck.style.transform='translate(-50%,-50%) rotateX('+(12-9*t)*a+'deg) rotateY('+(-43+23*enter+38*t)*a+'deg) scale('+(.57+.42*enter+.22*finish)+')'
 deck.style.opacity=Math.min(enter*2,1)*a
 deck.style.setProperty('--depth',(Math.min(w*.07,70)*enter*a)+'px')
 const y=Math.sin(Math.PI*t)**2
 deck.style.setProperty('--beam',(y*100)+'%')
 write('sweepTime',(3.4*t).toFixed(2)+' s')
 if(!$('scanImage').firstChild&&$('photo').naturalWidth){
  const preview=scaled($('photo'),1300);$('scanImage').append(preview)
  deck.style.aspectRatio=Math.min(1.85,Math.max(.72,preview.width/preview.height))
  deck.style.width='min(76vw,'+Math.min(105,Math.max(43,preview.width/preview.height*57))+'vh)'
 }
 const k=Math.floor(t*48)
 if(k===lastCode)return
 lastCode=k
 const hash=groups?.['File details']?.['SHA-256']||'00000000000000000000000000000000'
 const codes=['read(buffer)','decode(image)','sha256(file)','metadata.exif','gps.latitude','xmp.source','pixel.rgb','scan(row)','c2pa.reader','report.write']
 const idx=Math.floor(t*9.99)
 write('scanText','> '+codes[idx]+'    /    '+(scannerFile.size/1024).toFixed(1)+' KB    /    '+hash.slice(0,12))
 g.clearRect(0,0,w,h);g.font='12px monospace'
 for(let i=0;i<w/15;i++)for(let j=0;j<h/18;j++){
  const z=((j+120-k*(1+i%3)+i*i)%37+37)%37
  if(z>23)continue
  g.fillStyle=z===0?'#baffce':z<5?'#59fb97':'#1dc95e'
  g.globalAlpha=(1-z/24)*.48
  g.fillText(hash[(j*7+i*13+k)%hash.length],i*15,18*j)
 }
 g.globalAlpha=.75;g.fillStyle='#62ffa1'
 for(let j=0;j<9;j++){
  const x=(j%2?w*.78:w*.035),p=(j*.101+.08-t*.09)*h
  g.fillText('0x'+hash.slice(j,j+6)+'  '+codes[(j+idx)%10],x,p)
 }
}
