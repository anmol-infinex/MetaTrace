;(()=>{
const $=id=>document.getElementById(id),box=$('entrance'),movie=$('trailer'),canvas=$('avatar')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
box.showModal()
if(!reduced.matches){
 movie.src='trace.mp4'
 movie.play().catch(()=>{})
}
// Project the supplied dashboard onto three angled displays. Coordinates are
// measured in the original 900 x 563 image so adjacent sections line up.
const wall=$('binary'),rig=document.createElement('div')
wall.append(rig)
function screen(parent,x,y,w,h,left=0,span=900){
 const panel=document.createElement('div')
 panel.style.cssText='left:'+100*(x-left)/span+'%;top:'+100*y/563+'%;width:'+100*w/span+'%;height:'+100*h/563+'%;background-size:'+90000/w+'% '+56300/h+'%;background-position:'+100*x/(900-w)+'% '+(h===563?0:100*y/(563-h))+'%'
 parent.append(panel)
 return panel
}
const left=screen(rig,0,0,347,563)
screen(rig,347,0,371,563)
const right=screen(rig,718,0,182,563)
for(const [i,rect] of [[5,24,95,53],[116,29,228,85],[120,206,222,111],[727,153,95,52],[787,367,95,174],[728,309,97,49]].entries()){
 const west=rect[0]<347
 const panel=screen(west?left:right,...rect,west?0:718,west?347:182)
 panel.style.animationDelay=(-i*1.7)+'s'
 panel.style.setProperty('--lift',i%2?'2.2vmin':'4vmin')
}
box.addEventListener('pointermove',e=>{
 if(reduced.matches)return
 rig.style.setProperty('--pan',(e.clientX/innerWidth-.5)*-3+'deg')
 rig.style.setProperty('--tilt',(e.clientY/innerHeight-.5)*2.6+'deg')
})
let frame,tx=0,ty=0,yaw=0,pitch=0,last=0
function enter(){
 if(!box.open)return
 box.close()
 document.querySelector('.pick')?.focus({preventScroll:true})
}
$('omit').onclick=$('enterLab').onclick=enter
function fileEvent(e){if(e.dataTransfer?.files.length||e.clipboardData?.files.length)enter()}
for(const name of ['paste','drop'])document.addEventListener(name,fileEvent,true)
function key(e){if(e.key==='Enter')enter()}
box.addEventListener('keydown',key)
box.addEventListener('close',()=>{
 cancelAnimationFrame(frame);movie.pause();movie.removeAttribute('src');movie.load()
 for(const name of ['paste','drop'])document.removeEventListener(name,fileEvent,true)
 $('binary').replaceChildren()
 canvas.width=canvas.height=1
},{once:true})
box.addEventListener('pointermove',e=>{
 tx=.52*Math.tanh((e.clientX/innerWidth-.5)*3.6);ty=.32*Math.tanh((e.clientY/innerHeight-.5)*3.6)
})
// Sculpt in portrait coordinates. Depth is positive toward the viewer.
const N=150,S=N+1,verts=new Float32Array(S*S*5),xy=new Float32Array(S*S*3)
const clamp=v=>Math.max(0,Math.min(1,v))
function sculpt(u,v){
 const x=Math.abs(u-.503),y=v
 const bump=(a,b,w,h)=>Math.exp(-((x-a)**2/w**2+(y-b)**2/h**2))
 const taper=1-.42*clamp((v-.48)/.24)
 const skull=Math.sqrt(Math.max(.02,1-(x/(.25*taper))**2-((y-.417)/.36)**2))
 const nose=.054*bump(0,.49,.033,.048)+.038*bump(0,.427,.026,.079)
 const cheeks=.028*bump(.121,.455,.064,.042)
 const sockets=.032*bump(.092,.388,.053,.031)
 const brow=.024*bump(.092,.338,.088,.039)
 const lips=.023*bump(0,.566,.095,.032)
 const chin=.041*bump(0,.652,.068,.06)
 const hood=.11*bump(.242,.444,.07,.27)+.105*bump(0,.16,.21,.121)
 return .18*skull+nose+cheeks+brow+lips+chin-sockets+hood
}
for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
 const u=i/N,v=j/N,k=(j*S+i)*5
 verts.set([u,v,sculpt(u,v),1-clamp((v-.69)/.19),1-clamp((Math.abs(u-.5)-.23)/.17)],k)
}
const tex=document.createElement('canvas'),ctx=tex.getContext('2d',{willReadFrequently:true})
const img=new Image()
let source,out,side,dest
img.onload=()=>{
 if(!box.open)return
 side=Math.min(1080,Math.max(540,Math.round(canvas.clientWidth*devicePixelRatio)))
 canvas.width=canvas.height=tex.width=tex.height=side
 ctx.drawImage(img,0,0,side,side)
 source=new Uint32Array(ctx.getImageData(0,0,side,side).data.buffer)
 dest=canvas.getContext('2d');out=dest.createImageData(side,side)
 canvas.parentElement.style.background='none'
 render(0)
}
img.src='mask.webp'
// Project each 3D vertex, then rasterize textured triangles into the transparent canvas.
function draw(){
 const data=new Uint32Array(out.data.buffer)
 data.fill(0)
 const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch)
 for(let k=0,p=0;k<verts.length;k+=5,p+=3){
 const x=verts[k]-.5,y=verts[k+1]-.43,z=verts[k+2],weight=verts[k+3]*verts[k+4]
 const a=x*ca+z*sa,b=z*ca-x*sa
 xy[p]=(x+(a-x)*weight+.5)*side
 xy[p+1]=(y+(y*cb+b*sb-y)*weight+.43)*side
 xy[p+2]=b*cb-y*sb
 }
 const unit=side/N
 function tri(i,j,k){
 const a=i*3,b=j*3,c=k*3
 const x=xy[a],y=xy[a+1],dx=xy[b]-x,dy=xy[b+1]-y,ex=xy[c]-x,ey=xy[c+1]-y
 const det=dx*ey-dy*ex
 if(det<=.001)return
 const x0=Math.max(0,Math.floor(Math.min(x,xy[b],xy[c]))),x1=Math.min(side,Math.ceil(Math.max(x,xy[b],xy[c])))
 const y0=Math.max(0,Math.floor(Math.min(y,xy[b+1],xy[c+1]))),y1=Math.min(side,Math.ceil(Math.max(y,xy[b+1],xy[c+1])))
 const u=i%S*unit,v=Math.floor(i/S)*unit,d=(j>i?unit:-unit)
 for(let py=y0;py<y1;py++){
 const fy=py+.5-y
 for(let px=x0;px<x1;px++){
 const fx=px+.5-x,l=(fx*ey-fy*ex)/det,m=(fy*dx-fx*dy)/det
 if(l<-.00001||m<-.00001||l+m>1.00001)continue
 data[py*side+px]=source[((v+d*m)|0)*side+((u+d*l)|0)]
 }
 }
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 const k=j*S+i
 tri(k,k+1,k+S);tri(k+S+1,k+S,k+1)
 }
 dest.putImageData(out,0,0)
}
function render(ms){
 if(!box.open)return
 if(!last||ms-last>=32){
 const idle=reduced.matches?0:.038*Math.sin(ms*.0015)
 const a=tx+idle-yaw,b=ty+idle*.35-pitch
 if(!last||Math.abs(a)+Math.abs(b)>.0006){
 const response=last?1-Math.exp(-(ms-last)/80):.35
 yaw+=a*response;pitch+=b*response;draw()
 }
 last=ms
 }
 frame=requestAnimationFrame(render)
}
})()
