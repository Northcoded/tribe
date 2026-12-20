import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const $=id=>document.getElementById(id), scene=new T.Scene(), cam=new T.PerspectiveCamera(39,1,.1,140), r=new T.WebGLRenderer({antialias:true}), canvas=r.domElement
document.body.append(canvas);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
const controls=new OrbitControls(cam,canvas)
controls.target.set(0,0,0);cam.position.set(5,15,21);controls.minDistance=6;controls.maxDistance=36;controls.maxPolarAngle=1.43;controls.enablePan=false
onresize=()=>{r.setPixelRatio(Math.min(devicePixelRatio,1.5));r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};onresize()
const sun=new T.DirectionalLight(0xffdfaa,2.25),ambient=new T.HemisphereLight(0xfff9e6,0x838d98,1.65)
sun.position.set(-15,17,-8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24});sun.shadow.normalBias=.026;scene.add(sun,ambient)
scene.background=new T.Color(0xe1e4cd);scene.fog=new T.FogExp2(0xe1e4cd,.015)
let seed=928
const rand=()=> (seed=seed*16807%2147483647)/2147483647, pick=a=>a[Math.floor(rand()*a.length)], {sin,cos,abs,max,min,hypot}=Math
const river=z=>-6+1.3*sin(z*.34),H=(x,z)=>{let d=abs(x-river(z));return min(.25, (d-2.3)*.58)+(.07*sin(x)+.08*cos(z*.7))*min(1,abs(d-2.3)) + max(0,hypot(x,z)-10)*(.22+.13*sin(x*.44)*cos(z*.28))}
const ground=new T.PlaneGeometry(100,100,180,180).rotateX(-Math.PI/2),p=ground.attributes.position,col=[]
for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i),y=H(x,z);p.setY(i,y);let c=new T.Color(y<.11?0xc1ac78:hypot(x,z)<2.25+rand()*.4?0x99714a:0x879447).lerp(new T.Color(0x345d38),max(0,.32+.28*sin(z*1.3+x)+rand()*.19));col.push(c.r,c.g,c.b)}
ground.setAttribute('color',new T.Float32BufferAttribute(col,3));ground.computeVertexNormals()
const land=new T.Mesh(ground,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));land.receiveShadow=true;scene.add(land)
let parts=[]
const rock=new T.IcosahedronGeometry(1,0),cone=new T.ConeGeometry(1,1,8).toNonIndexed(),box=new T.BoxGeometry().toNonIndexed()
function shape(g,c,x,y,z,w,h,d,a=0,b=0,parent=null){
if(parent){let m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,flatShading:true}));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(0,b,a);m.castShadow=true;parent.add(m);return m}
let q=g.clone().scale(w,h,d).rotateZ(a).rotateY(b).translate(x,y,z),color=new T.Color(c),v=[]
for(let i=0;i<q.attributes.position.count;i++)v.push(color.r,color.g,color.b)
q.setAttribute('color',new T.Float32BufferAttribute(v,3));parts.push(q)}
function flush(){let m=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}));m.castShadow=m.receiveShadow=true;scene.add(m);parts=[]}
for(let i=0;i<850;i++){
let x=rand()*68-34,z=rand()*68-34,y=H(x,z),s=.55+rand()*1.12
if(y<.1||hypot(x,z)<9||z>0&&z<15&&abs(x)<10)continue
shape(box,0x543c2b,x,y+s,z,.31*s,2.5*s,.31*s)
if(rand()<.68)for(let j=0;j<4;j++)shape(cone,[0x123e33,0x20553e,0x326642,0x518044][j],x,y+(1.65+j*.75)*s,z,(1.45-j*.22)*s,2.4*s,(1.45-j*.22)*s,0,rand())
else{let c=pick([0xc37a28,0x92a232,0x658734]);for(let j=0;j<6;j++)shape(rock,c,x+sin(j*4)*s,y+(2.3+j*.26)*s,z+cos(j*4)*s,1.25*s,1.32*s,1.25*s,rand())}
}
flush()
for(let i=0;i<480;i++){let z=rand()*44-22,x=i<300?river(z)+(rand()<.5?-1:1)*(1.65+rand()*1.2):rand()*44-22,s=rand()**3*.65+.06;if(hypot(x,z)<7)s*=.26;shape(rock,pick([0x747269,0x887e6d,0xa39d89]),x,H(x,z),z,s,s*.77,s*1.4,rand(),rand())}
const blade=new T.BufferGeometry();blade.setAttribute("position",new T.Float32BufferAttribute([-1,-.5,0,1,-.5,0,0,.5,0,0,-.5,1,0,-.5,-1,0,.5,0],3));blade.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(12),2));blade.computeVertexNormals()
for(let i=0;i<5200;i++){let x=rand()*34-17,z=rand()*34-17,y=H(x,z);if(y<.1||hypot(x,z)<2.5)continue
let s=.1+rand()*.4,c=pick([0x799339,0xa9b748,0x547436,0xb3ac49])
for(let j=-1;j<=1;j++)shape(blade,c,x+j*.06,y+s*.29,z,.05,s,.045,-j*.44)
if(rand()<.08)shape(rock,pick([0xffcf42,0xfff4ce,0xa790d9]),x,y+s*.86,z,.078,.06,.078)}
for(let i=0;i<13;i++){let x=cos(i*.483)*.88,z=sin(i*.483)*.88;shape(rock,0x766d65,x,H(x,z)+.09,z,.28,.22,.28,0,i)}
flush()
const water=new T.Mesh(new T.PlaneGeometry(100,100).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{time:{value:0},light:{value:1}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;uniform float time,light;void main(){float x=v.x,z=v.z,d=abs(x+6.-1.3*sin(z*.34));float a=sin(17.*z-time*2.+sin(x*4.+time)+sin(z*4.))+sin(x*8.+z*13.-time*3.);vec3 c=mix(vec3(.022,.155,.17),vec3(.21,.61,.49),smoothstep(.5,2.45,d));gl_FragColor=vec4((c+.017*a+.31*smoothstep(1.89,2.,a))*light,1.);
#include <colorspace_fragment>
}`}))
scene.add(water)
function human(x,z,color){
let g=new T.Group();scene.add(g);g.position.set(x,H(x,z),z)
const add=(geo,c,x,y,z,w,h,d,a=0)=>shape(geo,c,x,y,z,w,h,d,a,0,g)
let skin=0xb66c42
add(rock,skin,0,1.12,0,.42,.46,.32);add(cone,color,0,.87,0,.49,.85,.44)
add(box,color,0,1.22,.24,.19,.73,.09,-.57)
add(rock,skin,0,1.72,0,.36,.42,.37);add(rock,0x2c1914,0,1.92,-.06,.42,.38,.4)
add(rock,0x42251b,0,1.55,.22,.31,.25,.21)
let limbs=[]
for(let j of [-1,1]){add(box,0x281619,j*.13,1.77,.338,.055,.06,.04);limbs.push(add(box,skin,j*.17,.33,0,.2,.66,.24),add(box,skin,j*.41,1.08,0,.18,.69,.21,j*.18))}
g.userData.limbs=limbs;return g}
const man=human(1.7,1,0x784225),friend=human(4,-9,0x8b3422);friend.visible=false
let logs=[],wood=0,lit=false,joined=false,dusk=false,target=null,t=0
for(let [x,z] of [[-1.6,-3],[4,-2],[3.4,4],[-1.3,3.6],[6,1]]){
let g=new T.Group();g.position.set(x,H(x,z),z);scene.add(g)
for(let j=-1;j<=1;j++)shape(box,0x613620,0,.15+j*.045,j*.23,1.45,.22,.22,j*.12,.32*j,g)
let mark=shape(new T.OctahedronGeometry(.2),0xffcd60,0,1,0,1,1,1,0,0,g);mark.material.emissive.set(0xffa421)
logs.push({g,mark,x,z})}
function ui(){
$('count').textContent=lit?(joined?'2 people':'1 person'):'Wood  '+wood+' / 3'
$('stage').textContent=joined?'Tribe founded':lit?'Smoke on the wind':wood===3?'Spark':'The first night'
$('goal').textContent=joined?'Two people share the first fire.':lit?'Someone saw your smoke…':wood===3?'Return to the stone circle':'Gather three bundles of wood'
$('act').textContent=joined?'Play again':wood===3?'Light fire':'Gather'
$('act').hidden=lit&&!joined
}
ui()
const flame=new T.PointLight(0xff721c,0,10);flame.position.y=1.35;scene.add(flame)
let sparks=[]
for(let i=0;i<50;i++){let m=new T.Mesh(i<9?cone:rock,new T.MeshBasicMaterial({color:i<5?0xff7220:0xffdc67}));scene.add(m);m.visible=false;sparks.push(m)}
function sunset(v){dusk=v;sun.intensity=v?.27:2.25;ambient.intensity=v?.55:1.65;ambient.color.set(v?0x7492e1:0xfff9e6);scene.background.set(v?0x5c6083:0xe1e4cd);scene.fog.color.copy(scene.background);water.material.uniforms.light.value=v?.22:1;$('sky').textContent=v?'Daylight':'Sunset'}
$('sky').onclick=()=>sunset(!dusk);$('reset').onclick=()=>location.reload()
const distance=o=>hypot(o.x-man.position.x,o.z-man.position.z)
$('act').onclick=()=>{if(joined)return location.reload();target=wood===3?{x:1.1,z:.6,fire:true}:logs.filter(o=>o.g.visible).sort((a,b)=>distance(a)-distance(b))[0]}
let start,ray=new T.Raycaster()
canvas.onpointerdown=e=>start=[e.clientX,e.clientY]
canvas.onpointerup=e=>{
if(!start||hypot(e.clientX-start[0],e.clientY-start[1])>5)return
ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
if(!lit&&wood<3)for(let o of logs)if(o.g.visible&&ray.intersectObject(o.g).length){target=o;return}
let hit=ray.intersectObject(land)[0];if(!hit)return
let {x,z}=hit.point
if(!lit&&wood===3&&hypot(x,z)<1.5){$('act').click();return}
if(abs(z)>7||x>8||x<river(z)+2.8){$('goal').textContent='Stay in the clearing on this bank';setTimeout(ui,1700);return}
target={x,z}}
function walk(g,o,dt){
let p=g.position,dx=o.x-p.x,dz=o.z-p.z,d=hypot(dx,dz),step=min(d,dt*3.5)
if(d>.1){g.rotation.y=Math.atan2(dx,dz);p.z+=dz/d*step;p.x=max(river(p.z)+2.77,p.x+dx/d*step);p.y=H(p.x,p.z)}
g.userData.limbs.forEach((m,i)=>m.rotation.x=d>.1?sin(t*13)*.54*[1,-1,-1,1][i]:0)
return d<=.1}
let last=performance.now()
function draw(now){
let dt=min(.1,(now-last)/1000);last=now;t+=dt;water.material.uniforms.time.value=t
for(let o of logs){o.mark.position.y=1+sin(t*3+o.x)*.1;o.mark.visible=wood<3}
if(target&&walk(man,target,dt)){
if(target.g){target.g.visible=false;shape(box,0x48271b,0,.46+wood*.13,0,1.22,.2,.25,0,wood*2,scene);wood++}
if(target.fire){lit=friend.visible=true;sunset(true)}
target=null;ui()}
if(lit){
if(!joined&&walk(friend,{x:-1.28,z:-.8},dt)){joined=true;ui()}
flame.intensity=18+2*sin(t*12)+sin(t*25)
sparks.forEach((m,i)=>{m.visible=true;let f=(i*.314+t*.66)%1,s=i<9?.21:.036*(1-f);m.position.set(sin(i*7)*.29+(i<9?0:f*f),i<9?1.13+sin(t*7+i)*.13:.93+f*3,cos(i)*.3);m.scale.set(s,i<9?1+.5*sin(t*11+i):s,s);m.rotation.z=.18*sin(t*6+i)})}
controls.update();r.render(scene,cam);requestAnimationFrame(draw)}
draw(last)
