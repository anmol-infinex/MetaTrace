;(()=>{
const el=id=>document.getElementById(id)
const globe=el('sphere'),sky=el('space'),view=el('tracks'),host=el('orbital')
const pi=Math.PI,tau=pi*2,rad=pi/180,cos=Math.cos,sin=Math.sin
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let paused=motion.matches, running=false,raf=0,last=-1,prev=-100,t=paused?5:0,pixels,coords,size,day,clouds,night,r,dx=0,dy=0,mx=0,my=0
function texture(src,w){
 return new Promise((resolve,reject)=>{
 const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=w;c.height=w/2
 const g=c.getContext('2d');g.drawImage(img,0,0,w,w/2);resolve(g.getImageData(0,0,w,w/2).data)}
 img.onerror=reject;img.src=src
 })
}
function surface(){
 size=Math.max(2,Math.min(850,Math.round(globe.clientWidth*Math.max(devicePixelRatio,1.35))))
 globe.width=globe.height=size
 pixels=globe.getContext('2d').createImageData(size,size)
 coords=new Float32Array(size*size*6)
 const tilt=18*rad
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
 const x=(i+.5)*2/size-1,y=(j+.5)*2/size-1,q=1-x*x-y*y
 if(q<0)continue
 const z=Math.sqrt(q),a=y*cos(tilt)-z*sin(tilt),b=z*cos(tilt)+y*sin(tilt)
 const p=(j*size+i)*6
 coords[p]=(.5+Math.atan2(x,b)/tau)*4096
 coords[p+1]=Math.min(2047,Math.floor((.5+Math.asin(a)/pi)*2048))
 const light=-.815*x-.39*y+.29*z
 coords[p+2]=.052+1.25*Math.sqrt(Math.max(0,light))
 coords[p+3]=Math.max(0,Math.min(1,.38-light*5))
 coords[p+4]=(1-z)**3*(.52+Math.max(0,light))
 coords[p+5]=z
 }
}
function spin(lon){
 if(!day||!coords)return
 const out=pixels.data
 for(let i=0,p=0;i<out.length;i+=4,p+=6){
 if(!coords[p+5])continue
 const x=(coords[p]+lon)&4095,y=coords[p+1],idx=(y*4096+x)*4,small=((y>>1)*2048+(x>>1))*4
 const haze=coords[p+4],sun=coords[p+2],lights=night[small]*coords[p+3]*2.5,cl=clouds[small]*.84
 const dr=day[idx],dg=day[idx+1],db=day[idx+2]
 out[i]=sun*(dr*.76+cl)+lights+72*haze+1
 out[i+1]=sun*(dg*.89+cl+10)+lights*.78+164*haze+5
 out[i+2]=sun*(db*.94+cl+31)+lights*.46+255*haze+13
 out[i+3]=255
 }
 globe.getContext('2d').putImageData(pixels,0,0)
}
function prepare(c){
 const d=Math.min(2,Math.max(1,devicePixelRatio)),w=c.clientWidth,h=c.clientHeight
 c.width=Math.round(w*d);c.height=Math.round(h*d)
 const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);return g
}
function background(){
 const g=prepare(sky),w=sky.clientWidth,h=sky.clientHeight
 const bg=g.createRadialGradient(.73*w,.41*h,0,.73*w,.41*h,.6*w)
 bg.addColorStop(0,'#07213d');bg.addColorStop(.53,'#06101e');bg.addColorStop(1,'#02060d')
 g.fillStyle=bg;g.fillRect(0,0,w,h)
 const step=Math.max(42,Math.round(w/25))
 g.lineWidth=.7;g.strokeStyle='#79b3ef1f';g.beginPath()
 for(let x=w/2%step;x<w;x+=step){g.moveTo(x,0);g.lineTo(x,h)}
 for(let y=0;y<h;y+=step*.72){g.moveTo(0,y);g.lineTo(w,y)}
 g.stroke()
 let seed=14;const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<w*h/2200;i++){
 g.fillStyle='rgba(172,209,252,'+rand()*.54+')'
 const s=rand()*1.55;g.fillRect(rand()*w,rand()*h,s,s)
 }
 const shade=g.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#02071022');shade.addColorStop(.58,'#02071000');shade.addColorStop(.82,'#020710ac');shade.addColorStop(1,'#020710e8');g.fillStyle=shade;g.fillRect(0,0,w,h)
}
const scene=el('scene'),planet=el('planet')
const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x))
let g,cx,cy,base,frameW,frameH
function layout(){
 const box=host.getBoundingClientRect(),small=innerWidth<=760
 frameW=view.clientWidth;frameH=view.clientHeight
 base=globe.clientWidth/2
 cx=box.left+box.width*(small?.5:.55)
 cy=box.top+box.height*.5
 scene.style.setProperty('--fade',box.bottom-box.height*.19+'px')
 scene.style.setProperty('--end',box.bottom+(small?6:12)+'px')
}
function resize(){
 if(!host.clientWidth)return
 background();surface();g=prepare(view);layout();prev=-100;draw()
}
function circle(x,y,s,color,fill=false){
 g.beginPath();g.arc(x,y,s,0,tau);if(fill){g.fillStyle=color;g.fill()}else{g.strokeStyle=color;g.stroke()}
}
function draw(){
 if(!g||!base)return
 const phase=(a,b)=>ease((t-a)/(b-a))
 const close=phase(11,16)*(1-phase(16,21)),detail=phase(18,22)*(1-phase(39,43)),title=phase(41,44)*(1-phase(51,54))
 const lattice=1-phase(6,9)+phase(51,54)
 const ang=58*rad+tau*phase(0,54)+dx*.15
 const w=frameW,h=frameH,small=w<=760
 const x=cx+dx*12,y=cy+dy*8+close*base*3.25
 r=base*(1+3.4*close+.22*detail-.61*title)
 planet.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+(2*r/globe.clientWidth)+')'
 globe.style.opacity=(.08+.92*phase(0,3))*(1-title)*(1-.40*close)*(1-.92*phase(51,54))
 globe.style.filter=close?"blur("+(close*.58)+"px)":"none"

 if(t-prev>.065||prev<0){spin(ang/tau*4096);prev=t}
 g.clearRect(0,0,w,h);g.save();g.lineWidth=.85
 const left=small?12:w*.465,right=w-(small?12:w*.036)
 const top=cy-host.clientHeight*.44,bottom=cy+(host.clientHeight*.44)
 const line=(x,y,u,v,c)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.stroke()}
 g.font='11px monospace';g.fillStyle='#9fbad2'
 const label=t<7?'01   ORBITAL GRID':t<12?'02   COORDINATE INDEX':t<21?'03   EARTH VIEW':t<40?'04   SIGNAL TRACKING':t<48?'05   LONGITUDE':'06   IMAGE LAB'
 if(!small){
 g.fillText(label,left,top)
 g.textAlign='right';g.fillText('SIMULATION   /   MT–01',right,top);g.textAlign='left'
 for(let j=0;j<=20;j++){
 const v=top+22+(bottom-top-54)*j/20
 line(right-5,v,right,v,'#709ac489')
 if(j%5===0)g.fillText(String(10-j),right-30,v+4)
 }
 for(let j=0;j<100;j++){
 const u=left+j*(right-left)/100
 line(u,bottom-3,u,bottom+(j%5?1:6),'#70a1cb77')
 }
 g.beginPath()
 for(let j=0;j<=400;j++){
 const u=j/400
 g.lineTo(left+u*(right-left),bottom-11-(5+4*cos(19*u+t*tau/9))*sin(40*u+t*tau/6)+2*cos(93*u))
 }
 g.strokeStyle='#7facd4a6';g.stroke()
 const cursor=left+(right-left)*t/54
 line(cursor,bottom-28,cursor,bottom+5,'#ff7363')
 }
 g.save();g.translate(x,y)
 g.globalAlpha=lattice
 for(let i=0;i<6;i++){
 g.beginPath();g.ellipse(0,0,r*1.32,r* Math.abs(sin(t*tau*3/54+i*pi/6)),t*tau/54,0,tau);g.strokeStyle='#9fc6ed66';g.stroke()
 }
 g.globalAlpha=(.24+.76*lattice)*(1-close)*(1-title)

 const accent='#85caff',hot='#ff604e'
 circle(0,0,r*1.32,'#99c9ef78')
 g.setLineDash([2,5]);circle(0,0,r*1.37,'#9bbedd73');g.setLineDash([])
 for(let i=0;i<120;i++){
 const a=i*tau/120,l=r*1.32
 g.strokeStyle=i%10?'#7ab0dd54':'#bedcfbc9'
 g.beginPath();g.moveTo(l*cos(a),l*sin(a));g.lineTo((l+(i%10?3:9))*cos(a),(l+(i%10?3:9))*sin(a));g.stroke()
 }
 function ring(major,ratio,rotation,color,index,speed){
 const a=rotation*rad+dy*.055+dx*.04
 function point(u){
 const x=major*r*cos(u),y=major*r*ratio*sin(u)
 return [x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),sin(u)]
 }
 g.strokeStyle=color;g.beginPath()
 let pen=false
 for(let j=0;j<=240;j++){
 const [x,y,z]=point(j*tau/240)
 if(z<0&&x*x+y*y<r*r){pen=false;continue}
 if(pen)g.lineTo(x,y);else g.moveTo(x,y)
 pen=true
 }
 g.stroke()
 if(!speed)return
 const u=t*tau/54*Math.round(speed*54/tau)+index*1.87
 const [x,y,z]=point(u)
 if(z<0&&x*x+y*y<r*r)return
 const c=index===2?'#65fdba':hot
 circle(x,y,2.3,c,true);circle(x,y,5,c+'9b')
 circle(x,y,6+8*((t*.65+index*.4)%1),c+'49')
 if(detail>.5&&index===1){
 const side=x>0?-1:1
 g.strokeStyle='#ff6b59';g.strokeRect(x-11,y-11,22,22)
 line(x,y+11,x+side*30,y+41,'#ff6b59')
 g.fillStyle='#ff927f';g.font='11px monospace';g.textAlign=side>0?'left':'right'
 g.fillText('TRACK 0'+index,x+side*33,y+46);g.textAlign='left'
 }
 if(r>130){g.fillStyle=c;g.font='10px monospace';g.fillText('0'+index,x+10,y-6)}
 }
 ring(1.32,.47,79,'#c1d8f271',0,0)
 ring(1.32,.42,-14,'#c1d8f277',0,0)
 g.globalAlpha=(1-close)*(1-title)
 ring(2.24,.18,-9,'#ff645878',1,.21)
 ring(2.18,.23,28,'#69b4f57d',2,-.16)
 ring(1.87,.24,-38,'#ff605476',3,.29)
 g.globalAlpha=(1-title)*(.3+.7*phase(0,3))
 const sweep=(t*.23)%tau
 g.save();g.beginPath();g.arc(0,0,r,0,tau);g.clip()
 const band=g.createLinearGradient(-r,0,r,0)
 const pos=(sin(sweep)+1)/2
 band.addColorStop(Math.max(0,pos-.16),'#53deff00');band.addColorStop(pos,'#53deff14');band.addColorStop(Math.min(1,pos+.002),'#53deff00')
 g.fillStyle=band;g.fillRect(-r,-r,r*2,r*2)
 const locations=[[22.3,73.2],[35.7,139.7],[51.5,-.12],[1.35,103.8],[30,31],[-1.3,36.8],[48.8,2.3],[-33.8,151.2],[40.7,-74],[37.8,-122],[-23,-46]]
 for(const [lat,lon] of locations){
 const b=lat*rad,a=lon*rad-ang,x=r*cos(b)*sin(a),z=cos(b)*cos(a)
 if(z*cos(18*rad)+sin(b)*sin(18*rad)<.18)continue
 const y=r*(z*sin(18*rad)-sin(b)*cos(18*rad))
 const c=lat===22.3?'#52ffbd':'#b2e5ff'
 circle(x,y,2,c,true);circle(x,y,4+(t*5+lon+180)%9,c+'85')
 }
 g.restore()
 if(r>105&&!close&&lattice>.1){
 g.font='10px monospace';g.fillStyle='#a0caeb';g.textAlign='center'
 g.fillText('N',0,-r*1.32-15);g.fillText('S',0,r*1.32+21)
 g.textAlign='left';g.fillStyle=accent;g.fillText('ORBIT  /  SIM',r*.99,r*1.17)
 }
 g.restore()
 const index=phase(6,8)*(1-phase(11,13))
 if(index&&!small){
 g.globalAlpha=index;g.font='11px monospace';g.fillStyle='#95b9d9'
 for(let i=0;i<8;i++){
 const v=top+54+i*(bottom-top-100)/8
 g.fillText('MT / 0'+i+'   '+(90-i*21.25).toFixed(4)+'°',left,v)
 }
 }
 if(title){
 g.globalAlpha=title;g.textAlign='center'
 const next=phase(46,48)
 g.globalAlpha=title*(1-next);g.fillStyle='#fc7467'
 g.font='300 '+base*(.54+1.1*(1-phase(41,45)))+'px Arial'
 g.fillText(((ang/rad)%360).toFixed(3)+'°',cx,cy+base*.18,small?w*.95:w*.49)
 g.globalAlpha=title*next;g.fillStyle='#deeeff';g.font='500 '+base*.39+'px Arial'
 g.fillText('META / TRACE',cx,cy+base*.05)
 g.font='11px monospace';g.fillText('I M A G E    F O R E N S I C S',cx,cy+base*.32)
 }
 g.restore()
}
function tick(ms){
 if(last<0)last=ms
 if(ms-last>32){
 t=(t+(ms-last)/1000)%54;if(t<prev)prev=-1;last=ms
 dx+=(mx-dx)*.06;dy+=(my-dy)*.06;draw()
 }
 raf=requestAnimationFrame(tick)
}
function update(){
 cancelAnimationFrame(raf);last=-1
 if(el('entrance').open||!running||document.hidden||document.body.classList.contains('projecting'))return
 resize();if(!paused)raf=requestAnimationFrame(tick)
}
window.addEventListener('scroll',()=>{if(running){layout();if(paused)draw()}},{passive:true})
document.addEventListener('pointermove' ,e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5})
new ResizeObserver(resize).observe(host)
new IntersectionObserver(([e])=>{running=e.isIntersecting;update()}).observe(host)
new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']})
el('entrance').addEventListener('close',update)
document.addEventListener('visibilitychange',update);motion.addEventListener('change',()=>{paused=motion.matches;update()})
window.addEventListener('resize',resize)
Promise.all([texture('day.jpg',4096),texture('clouds.jpg',2048),texture('night.jpg',2048)]).then(arr=>{[day,clouds,night]=arr;resize()}).catch(()=>{globe.style.background='url(world.svg) center/cover #082641'})
})()
