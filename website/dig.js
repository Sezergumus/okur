/* SPDX-License-Identifier: AGPL-3.0-only */
(function(){
"use strict";
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var root=document.documentElement,NS="http://www.w3.org/2000/svg";root.classList.add("js");
var still=matchMedia("(prefers-reduced-motion: reduce)").matches,narrow=matchMedia("(max-width:820px)");
var scene=$("#scene"),ground=$("#ground"),earth=$("#earth"),burrow=$("#burrow"),rock=$("#rock"),line=$("#line"),lamp=$("#lamp"),stick=$(".lampstick"),track=$(".track"),turf=$("#turf"),lampBody=$(".lampbody");
var g={},INK="#14110d",CREAM="#f8ecd4";

/* ---------- Drawing helpers ---------- */
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function wave(x,k){return Math.sin(x*.0061+k*2.1)*15+Math.sin(x*.017+k*4.7)*6+Math.sin(x*.053+k)*2.2+Math.sin(x*.131+k*3)*1.1}
function n(v){return v.toFixed(1)}
function el(svg,name,a){var e=document.createElementNS(NS,name);for(var k in a)e.setAttribute(k,a[k]);svg.appendChild(e);return e}
function noise1(seed){var r=rng(seed),v=[];for(var i=0;i<512;i++)v.push(r()*2-1);return function(x){var i=Math.floor(x),f=x-i;f=f*f*(3-2*f);return v[i&511]*(1-f)+v[(i+1)&511]*f}}

function wallAt(y,right){var s=right?9:1;return g.half+(Math.sin(y*.021+s)*5+Math.sin(y*.067+s*2)*2.6+Math.sin(y*.19+s*5)*1.2)*g.k}

/* Hand-dug outline: a rounded box walked at even steps and pushed around by noise */
function dug(x,y,w,h,seed,rough){
  var nz=noise1(seed),R=Math.min(w,h)*.2,p=[],s,step=7,q,a=w-2*R,b=h-2*R,c=Math.PI*R/2,segs=[a,c,b,c,a,c,b,c],per=2*(a+b)+4*c;
  function pt(d){
    var i=0;while(i<7&&d>segs[i]){d-=segs[i];i++}
    var t=d/R,S=Math.sin(t),C=Math.cos(t);
    switch(i){
      case 0:return[x+R+d,y,0,-1];case 1:return[x+w-R+S*R,y+R-C*R,S,-C];
      case 2:return[x+w,y+R+d,1,0];case 3:return[x+w-R+C*R,y+h-R+S*R,C,S];
      case 4:return[x+w-R-d,y+h,0,1];case 5:return[x+R-S*R,y+h-R+C*R,-S,C];
      case 6:return[x,y+h-R-d,-1,0];default:return[x+R-C*R,y+R-S*R,-C,-S]}
  }
  for(s=0;s<per-step;s+=step){
    q=pt(s);var fade=Math.min(1,s/60,(per-s)/60),o=(nz(s*.007)*15+nz(s*.024+90)*7+nz(s*.085+200)*3+nz(s*.21+300)*1.4)*rough*fade;
    p.push(n(q[0]+q[2]*o)+" "+n(q[1]+q[3]*o))}
  return "M"+p.join("L")+"Z";
}
/* from(y) is the wall the tunnel opens on, so the mouth follows it. Only the two long sides get an outline. */
function tunnel(from,x1,y0,y1,half,seed){
  var nz=noise1(seed),a=[],b=[],i,yy,mouth="",N=Math.max(4,Math.round(Math.abs(x1-from(y0))/7));
  for(i=0;i<=N;i++){var t=i/N,y=y0+(y1-y0)*(t*t*(3-2*t)),f=half*(1+.35*Math.pow(Math.abs(t-.5)*2,3)),u=y-f+nz(i*.4)*4,l=y+f+nz(i*.4+50)*4;
    a.push(n(from(u)+(x1-from(u))*t)+" "+n(u));b.push(n(from(l)+(x1-from(l))*t)+" "+n(l));if(!i)for(yy=l;yy>u;yy-=5)mouth+="L"+n(from(yy))+" "+n(yy)}
  return{fill:"M"+a.join("L")+"L"+b.slice().reverse().join("L")+mouth+"Z",sides:"M"+a.join("L")+"M"+b.join("L")};
}
/* Where a dug outline crosses x (axis 0) or y (axis 1), on its near (-1) or far (1) side */
function crossing(path,axis,v,side){
  var p=path._p||(path._p=path.d.slice(1,-1).split("L").map(function(q){return q.split(" ").map(Number)})),best=null,i;
  for(i=0;i<p.length;i++){var a=p[i],b=p[(i+1)%p.length];if((a[axis]-v)*(b[axis]-v)>0||a[axis]===b[axis])continue;
    var o=a[1-axis]+(b[1-axis]-a[1-axis])*(v-a[axis])/(b[axis]-a[axis]);if(best===null||(o-best)*side>0)best=o}
  return best;
}
/* An engraved line whose weight changes along the way */
function ribbon(){
  var d="",up="",dn="";
  return{add:function(x,y,t){up+="L"+n(x)+" "+n(y-t/2);dn="L"+n(x)+" "+n(y+t/2)+dn},cut:function(){if(up)d+="M"+up.slice(1)+dn+"Z";up=dn=""},done:function(){this.cut();return d}};
}

/* Stones drop near the middle and roll downhill until they come to rest */
function heap(count,cx,spread,floor,r0,r1,seed,bounds){
  var r=rng(seed),st=[],i,k;
  function rest(x,R){
    var y=Math.min(floor(x),floor(x-R*.7),floor(x+R*.7))-R*.86;
    for(var j=0;j<st.length;j++){var dx=st[j][0]-x,s=(st[j][2]+R)*.92;if(dx<s&&dx>-s)y=Math.min(y,st[j][1]-Math.sqrt(s*s-dx*dx))}
    return y;
  }
  for(i=0;i<count;i++){
    var R=r0+Math.pow(r(),1.7)*(r1-r0),x=Math.max(bounds[0]+R*2,Math.min(bounds[1]-R*2,cx+(r()+r()+r()-1.5)*spread)),y=rest(x,R),step=R*.8;
    for(k=0;k<90;k++){
      var l=x-step>bounds[0]+R?rest(x-step,R):-1e9,m=x+step<bounds[1]-R?rest(x+step,R):-1e9;
      if(Math.max(l,m)<=y+step*.15){if(step<R*.3)break;step*=.45;continue}
      if(l>m){x-=step;y=l}else{x+=step;y=m}
    }
    st.push([x,y,R]);
  }
  return st;
}
function drawHeap(svg,st,seed,fill,stroke){
  var r=rng(seed),d="",h="";
  st.forEach(function(s){
    var N=7+Math.floor(r()*3),a0=r()*6.3,sq=.8+r()*.2,tilt=(r()-.5)*.7,pts=[],v;
    for(v=0;v<N;v++){var a=a0+(v+(r()-.5)*.45)/N*6.283,rad=s[2]*(.9+r()*.17),px=Math.cos(a)*rad,py=Math.sin(a)*rad*sq;
      pts.push(n(s[0]+px*Math.cos(tilt)-py*Math.sin(tilt))+" "+n(s[1]+px*Math.sin(tilt)+py*Math.cos(tilt)))}
    d+="M"+pts.join("L")+"Z";
    for(v=0;v<4;v++){var o=s[2]*(.05+v*.21),len=Math.sqrt(Math.max(0,s[2]*s[2]*.6-o*o));
      h+="M"+n(s[0]+o*.6+len*.55)+" "+n(s[1]+o*.55-len*.35)+"L"+n(s[0]+o*.6-len*(.15+r()*.4))+" "+n(s[1]+o*.55+len*(.35+r()*.2))}
  });
  el(svg,"path",{d:d,fill:fill,stroke:stroke,"stroke-width":1.6,"stroke-linejoin":"round","data-stones":st.length});
  el(svg,"path",{d:h,fill:"none",stroke:stroke,"stroke-width":1.2,"stroke-linecap":"round"});
}

/* Hurricane lantern as a turned solid, shaded with engraved rings */
function drawLamp(){
  var c=lamp,x=c.getContext("2d"),D=Math.min(3,(devicePixelRatio||1)*1.25),W=c.offsetWidth||132,k=W*D/132,y;
  c.width=W*D;c.height=W*1.75*D;x.setTransform(k,0,0,k,0,0);x.lineCap="round";x.lineJoin="round";
  function rings(y0,y1,rad,step,flat){
    var y,u,i;x.fillStyle=INK;x.beginPath();
    for(y=y0;y<=y1;y++)x.lineTo(66-rad((y-y0)/(y1-y0)),y);for(y=y1;y>=y0;y--)x.lineTo(66+rad((y-y0)/(y1-y0)),y);
    x.closePath();x.fill();x.lineWidth=5;x.strokeStyle=INK;x.stroke();x.strokeStyle="#f3e3bd";
    for(y=y0+1;y<=y1;y+=step){var r=rad((y-y0)/(y1-y0));
      for(i=0;i<34;i++){u=-1+i/17;var m=Math.max(0,1-Math.abs(u+.42)*2.1)*1.75+Math.max(0,1-Math.abs(u-.74)*5)*.95+.12;if(m<.2)continue;
        var u2=Math.min(1,u+1/17);x.lineWidth=m;x.beginPath();x.moveTo(66+r*u,y+flat*r*Math.sqrt(Math.max(0,1-u*u)));x.lineTo(66+r*u2,y+flat*r*Math.sqrt(Math.max(0,1-u2*u2)));x.stroke()}}
  }
  function wire(p,w){x.beginPath();p();x.lineWidth=w+3;x.strokeStyle=INK;x.stroke();x.beginPath();p();x.lineWidth=Math.max(1,w-1.2);x.strokeStyle="#e8d3a0";x.stroke()}
  wire(function(){x.arc(66,10,6.5,0,6.3)},2.4);
  wire(function(){x.moveTo(20,96);x.bezierCurveTo(8,44,40,18,66,17);x.bezierCurveTo(92,18,124,44,112,96)},2);
  wire(function(){x.moveTo(40,72);x.bezierCurveTo(14,74,18,96,18,120);x.bezierCurveTo(18,160,18,178,34,184)},5);
  wire(function(){x.moveTo(92,72);x.bezierCurveTo(118,74,114,96,114,120);x.bezierCurveTo(114,160,114,178,98,184)},5);
  var gw=function(t){return 25+12*Math.sin(Math.PI*Math.min(1,t*1.04))};
  x.beginPath();for(y=0;y<=62;y++)x.lineTo(66-gw(y/62),92+y);for(y=62;y>=0;y--)x.lineTo(66+gw(y/62),92+y);x.closePath();
  x.save();x.clip();
  var gr=x.createRadialGradient(66,128,4,66,126,40);gr.addColorStop(0,"#fffdf0");gr.addColorStop(.4,"#ffe88a");gr.addColorStop(1,"#f0b93a");x.fillStyle=gr;x.fillRect(20,88,92,72);
  x.strokeStyle="#7d4f0c";
  for(y=0;y<7;y++)[-1,1].forEach(function(s){x.lineWidth=1.5-y*.18;x.beginPath();for(var i=0;i<=62;i+=3)x.lineTo(66+s*gw(i/62)*(.97-y*.052*(1+y*.12)),92+i);x.stroke()});
  x.restore();
  x.beginPath();for(y=0;y<=62;y++)x.lineTo(66-gw(y/62),92+y);for(y=62;y>=0;y--)x.lineTo(66+gw(y/62),92+y);x.closePath();x.lineWidth=2.6;x.strokeStyle=INK;x.stroke();
  x.beginPath();x.moveTo(66,103);x.bezierCurveTo(68,117,79,124,77,138);x.bezierCurveTo(76,148,56,148,55,138);x.bezierCurveTo(54,127,66,120,66,103);x.fillStyle="#e98a13";x.fill();
  x.beginPath();x.moveTo(66,120);x.bezierCurveTo(67,128,73,132,72,139);x.bezierCurveTo(71,146,61,146,60,139);x.bezierCurveTo(60,133,65,129,66,120);x.fillStyle="#fffdf0";x.fill();
  wire(function(){x.moveTo(29,122);x.quadraticCurveTo(66,132,103,122)},1.2);
  rings(28,42,function(t){return 7+20*Math.sqrt(t)},2.5,.1);
  rings(45,63,function(){return 17},2.6,.16);
  x.strokeStyle=INK;x.lineWidth=3.2;for(y=-2;y<=2;y++){x.beginPath();x.moveTo(66+y*6.6,50);x.lineTo(66+y*6.6,60);x.stroke()}
  rings(66,82,function(t){return 18+15*t*t},2.5,.12);rings(85,90,function(){return 35},2.4,.08);
  rings(155,162,function(){return 29},2.4,.1);
  rings(166,204,function(t){return 30+16*Math.pow(Math.sin(Math.min(1,t*1.15)*1.57),.8)},2.7,.13);rings(207,213,function(){return 48},2.4,.06);
}

/* ---------- Engraved rock (WebGL2) ---------- */
var FS=`#version 300 es
precision highp float;out vec4 o;
uniform vec2 R,L,S;uniform float D,T,Sx,Hf,Kr,E;uniform vec3 B;uniform sampler2D M;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return v(p)*.55+v(p*2.1+7.)*.3+v(p*4.3+3.)*.15;}
float w(float x,float k){return sin(x*.0061+k*2.1)*15.+sin(x*.017+k*4.7)*6.+sin(x*.053+k)*2.2+sin(x*.131+k*3.)*1.1;}
// One burin line per d units, t = how much of the gap it fills
float ln(float s,float aa,float d,float t){float q=abs(fract(s/d)-.5)*d,m=(1.-t)*d*.5;return smoothstep(m-aa,m+aa,q);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/D;p.y+=T;
  float top=w(p.x,1.);
  vec4 t=texture(M,p/S);
  float k=0.,bd=p.y-top,b,e=1e4;
  b=p.y-B.x-w(p.x,2.)*1.5;if(b>0.){k=1.;bd=b;}e=min(e,abs(b));
  b=p.y-B.y-w(p.x,3.)*1.5;if(b>0.){k=2.;bd=b;}e=min(e,abs(b));
  b=p.y-B.z-w(p.x,4.)*1.5;if(b>0.){k=3.;bd=b;}e=min(e,abs(b));
  float a=k<.5?.05:k<1.5?-.24:k<2.5?.16:-.07,d=(k<.5?7.:k<1.5?8.5:k<2.5?7.:Kr<1.?7.:10.)*Kr;
  float wp=(fb(p*vec2(.0019,.0034)+k*9.)-.5)*(k>2.5?190.*Kr*Kr:120.);
  float s=p.y*cos(a)+p.x*sin(a)+wp-t.r*(Kr<1.?5.:12.)+t.b*70.;
  float aa=clamp(fwidth(s),.2,2.5)*.75;
  vec2 q=(p-L)*vec2(.5,1.);float r=length(q)/Kr;
  float li=exp(-r*r/62000.),near=exp(-r*r/9000.);
  float burin=.62+.76*v(vec2(p.x*.021+p.y*.004,floor(s/d)*3.7));
  float tone=.09+.10*fb(p*.006)+li*.30+near*.1;
  tone+=t.r*(.34+.30*li);
  tone+=.20*exp(-bd/46.)*(.35+li);
  tone+=t.b*(1.-t.b)*.5*li;
  tone*=mix(1.,.12,t.g*(1.-t.r))*burin;
  float c=ln(s,aa,d,clamp(tone,.03,.86));
  float s2=p.y*cos(a+.95)+p.x*sin(a+.95)+wp*.6,aa2=clamp(fwidth(s2),.2,2.5)*.75;
  float t2=.34*exp(-bd/60.)*(.3+li)*burin*(1.-t.g);
  if(k>.5&&k<2.5&&t2>.02)c=max(c,ln(s2,aa2,d*1.15,min(t2,.6)));
  float dim=.34+.66*clamp(li*1.25,0.,1.);
  vec3 ink=vec3(.078,.067,.051),cr=mix(vec3(.52,.44,.31),vec3(1.,.87,.58),clamp(li+near*.5,0.,1.));
  cr=mix(cr,vec3(1.,.93,.76),t.r*.7);
  vec3 col=mix(ink,cr,c*mix(dim,1.25,t.r*.8)*(1.-.55*t.g*(1.-t.r)));
  col=mix(col,cr,(1.-smoothstep(.8,2.2,e))*(.45+.55*li));
  float sd=p.x<Sx?1.:9.;
  float wall=abs(p.x-Sx)-Hf-(sin(p.y*.021+sd)*5.+sin(p.y*.067+sd*2.)*2.6+sin(p.y*.19+sd*5.)*1.2)*Kr;
  float sh=p.y+wall*.25;
  if(p.y<E){
    if(wall<0.){col=ink*.55;col=mix(col,cr,ln(sh,.7,6.,clamp(.5*li*exp(wall/11.),0.,.8))*.9*li);}
    col=mix(col,cr,(1.-smoothstep(1.1,2.4,abs(wall)))*(.35+.65*li));
  }
  o=vec4(col,1.)*step(top,p.y);
}`;
var gl=rock.getContext("webgl2",{alpha:true,antialias:false}),U={};
function initGL(){
  function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o}
  var prog=gl.createProgram();
  gl.attachShader(prog,sh(gl.VERTEX_SHADER,"#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"));
  gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
  "R L S D T Sx Hf Kr E B M".split(" ").forEach(function(u){U[u]=gl.getUniformLocation(prog,u)});
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(w){gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE)});
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(f){gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR)});
}
/* Red: carved numbers. Green: quiet areas behind text. Blue: rooms the strata bend around. */
function relief(W,H){
  var s=Math.min(1024/W,4096/H,1),c=document.createElement("canvas"),x=c.getContext("2d"),gt=ground.getBoundingClientRect(),off=20000;
  c.width=Math.round(W*s);c.height=Math.round(H*s);x.fillStyle="#000";x.fillRect(0,0,c.width,c.height);x.globalCompositeOperation="lighter";
  function soft(color,blur,draw){x.save();x.shadowColor=color;x.shadowBlur=blur*s*2;x.shadowOffsetX=off;x.translate(-off,0);x.scale(s,s);x.fillStyle="#fff";draw();x.restore()}
  function rects(sel,color,blur,mx,my){$$(sel).forEach(function(e){var b=e.getBoundingClientRect();soft(color,blur,function(){x.fillRect(b.left-gt.left-mx,b.top-gt.top-my,b.width+mx*2,b.height+my*2)})})}
  $$(".carve").forEach(function(e){
    var b=e.getBoundingClientRect(),fs=parseFloat(getComputedStyle(e).fontSize);
    [["rgba(255,0,0,.55)",1.2],["rgba(255,0,0,.45)",7]].forEach(function(p){soft(p[0],p[1],function(){
      x.font="500 "+fs+"px Newsreader, Georgia, serif";if("letterSpacing" in x)x.letterSpacing=(-.05*fs)+"px";x.fillText(e.textContent,b.left-gt.left,b.top-gt.top+b.height*.5+fs*.33)})})});
  rects(".layer .words,.layer .cap,.layer .lead,.layer .note,.carved h2,.carved>p,.holes,.tabs,.install .actions,footer p","rgb(0,255,0)",20,14,8);
  rects(".room","rgb(0,0,255)",46,0,0);
  return c;
}

/* ---------- The sky, engraved like the rock below it: sun and clouds by day, moon and stars by night ---------- */
function drawSky(W,gt,s){
  var sky=$("#sky"),r=rng(41),nz=noise1(17),keep=[],x,y,i,k;
  sky.replaceChildren();sky.setAttribute("viewBox","0 0 "+W+" "+(gt+40));sky.style.height=(gt+40)+"px";
  function text(sel){$$(sel).forEach(function(e){var q=document.createRange();q.selectNodeContents(e);[].forEach.call(q.getClientRects(),function(b){if(b.width)keep.push([b.left-s.left,b.top-s.top,b.right-s.left,b.bottom-s.top])})})}
  text("h1 span,.pitch p,.pitch .actions,.nav a,.nav button");
  function gap(x,y){return keep.reduce(function(m,k){return Math.min(m,Math.hypot(Math.max(k[0]-x,0,x-k[2]),Math.max(k[1]-y,0,y-k[3])*2))},Math.max(0,Math.abs(x-g.sx)-g.lw*.6))}
  // Burin lines gather toward the horizon and fade out around the words
  var rb=ribbon();
  for(y=gt-10,i=0;y>gt*.42;i++,y-=9.5+i*.6){var t=(y-gt*.42)/(gt*.58);
    for(x=-10;x<=W+10;x+=10){var th=(nz(x*.006+i*7.3)*.9+t*1.9-.75)*1.15*Math.max(0,Math.min(1,(gap(x,y)-20-nz(i*3.1)*14)/130));if(th>.12)rb.add(x,y+nz(x*.004+i*.35)*5,th);else rb.cut()}rb.cut()}
  el(sky,"path",{d:rb.done(),"class":"haze"});
  var night=el(sky,"g",{"class":"at-night"}),day=el(sky,"g",{"class":"at-day"});

  // Sun and moon share one place: right of the headline's last line, only where there is room
  var fs=parseFloat(getComputedStyle($("h1")).fontSize),l2=$$("h1 span").pop(),q=document.createRange();q.selectNodeContents(l2);
  var x0=Math.max(q.getBoundingClientRect().right,$(".pitch p").getBoundingClientRect().right)-s.left+24,x1=W-parseFloat(getComputedStyle($(".hero")).paddingRight),R=Math.min((x1-x0)*.42,fs*.64,112),mx=-999,my=-999,orb=R>38;
  root.classList.toggle("has-sun",orb);
  if(orb){
    mx=x1-R-(x1-x0-2*R)*.3;my=Math.min($("h1").getBoundingClientRect().bottom-s.top-fs*.6+R,gt-R-64);
    var a="",f="",m=el(night,"g",{"class":"orb"}),tilt=el(m,"g",{transform:"translate("+n(mx)+" "+n(my)+") rotate(-24)"}),step=R/19;
    for(y=-R+step*.6;y<R;y+=step){
      var lim=Math.sqrt(R*R-y*y),ter=lim*(.34+nz(y*.09+40)*.07),w=step*.4,bite=nz(y*.13+9)*.12;
      a+="M"+n(lim)+" "+n(y-w)+"Q"+n(lim*(.72+bite))+" "+n(y-w*.95)+" "+n(ter)+" "+n(y)+"Q"+n(lim*(.72+bite))+" "+n(y+w*.95)+" "+n(lim)+" "+n(y+w)+"Z";
      f+="M"+n(-lim)+" "+n(y)+"H"+n(ter-R*.05)}
    el(tilt,"circle",{r:n(R+3),fill:"#232c47"});
    el(tilt,"path",{d:f,stroke:"#4d5b88","stroke-width":n(step*.16),fill:"none"});
    el(tilt,"path",{d:a,fill:CREAM});
    el(tilt,"path",{d:"M0 "+n(-R)+"A"+n(R)+" "+n(R)+" 0 0 1 0 "+n(R),fill:"none",stroke:CREAM,"stroke-width":1.8,"stroke-linecap":"round"});
    drawSun(el(day,"g",{"class":"orb"}),mx,my,R,gap,W,gt);
  }
  function near(x,y){return orb&&Math.hypot(x-mx,y-my)<R+22}

  // Stars: uneven nicks, a few of them crossed by the graver
  var dots="",rays="",big=[],want=Math.round(W*gt/13500);
  for(i=0;i<want*3&&want>0;i++){
    x=r()*W;y=14+Math.pow(r(),1.35)*(gt*.86);if(gap(x,y)<22||near(x,y))continue;want--;
    var z=.7+Math.pow(r(),4)*2.1,p=[];
    for(k=0;k<6;k++){var an=(k+r()*.6)/6*6.283,ra=z*(.75+r()*.5);p.push(n(x+Math.cos(an)*ra)+" "+n(y+Math.sin(an)*ra))}dots+="M"+p.join("L")+"Z";
    if(z>1.75&&!big.some(function(o){return Math.hypot(o[0]-x,o[1]-y)<90})&&big.push([x,y]))for(k=0;k<3;k++){var ang=k*1.047+r()*.3,le=z*(1.9+r()*.9);rays+="M"+n(x-Math.cos(ang)*le)+" "+n(y-Math.sin(ang)*le)+"L"+n(x+Math.cos(ang)*le)+" "+n(y+Math.sin(ang)*le)}
  }
  el(night,"path",{d:dots,fill:CREAM});el(night,"path",{d:rays,stroke:CREAM,"stroke-width":.9,"stroke-linecap":"round",fill:"none"});

  // Swallows between the last word and the sun
  var b2=q.getBoundingClientRect(),wide=!narrow.matches,bx=wide?b2.right-s.left+fs*.42:W*.5,by=wide?b2.top-s.top+b2.height*.42:77,rb2=rng(12);
  [[0,0,1],[.36,-.17,.72],[.3,.2,.62],[.66,.03,.5],[-.12,.3,.46]].forEach(function(o){
    var sx=bx+o[0]*fs*(wide?1:1.2),sy=by+o[1]*fs*(wide?1:.2),sc=o[2]*(wide?1.25*Math.min(1,fs/130):.62);if(gap(sx,sy)<16||near(sx-14,sy))return;
    el(day,"path",{d:"M1 0C-3 -4 -9 -6.5 -17 -6C-11 -4.5 -7 -1.5 -3.5 2.5L-9 8.5L-3 5.8L-3.5 11L1.5 4C3.5 3 5.5 1.6 7.5 1.8L4.8 -.4C7 -5 11 -9.5 17 -12C9.5 -11 4 -6.5 1 0Z",transform:"translate("+n(sx)+" "+n(sy)+") rotate("+n(rb2()*26-20)+") scale("+n(sc)+")",fill:INK})});
  // Clouds hang in open sky: in front of the sun, or wherever a small screen has room
  var air=el(day,"g",{"class":"air"});
  if(orb){var so=[mx,my,R*.76];drawCloud(air,Math.min(W-R*.55,mx+R*1.75),my-R*.78,R*.62,so,31,1);drawCloud(air,mx+R*.42,my+R*1.02,R*1.22,so,64,0);drawCloud(air,mx-R*1.3,my+R*1.5,R*.6,so,12,2)}
  else{var bt=$(narrow.matches?".hero .btn":".pitch .btn:last-child").getBoundingClientRect(),l=bt.right-s.left,e=narrow.matches?g.sx-g.lw*.35:W-16,cu=Math.min(92,(e-l)*.36),cx=(l+e)/2+3,cy=bt.top-s.top+bt.height*(narrow.matches?.86:1.3),sk=ribbon();
    // No rings to stand against here, so a patch of ruled sky lifts the cloud off the paper
    for(y=cy-cu*1.15,i=0;y<cy-cu*.05;y+=Math.max(4.6,cu*.095),i++){for(x=l+6;x<e;x+=2.5){var vx=(x-cx)/(cu*1.32),vy=(y-cy+cu*.42)/(cu*.78),tw=(1-vx*vx-vy*vy)*1.5+nz(x*.03+i*4.1)*.45;if(tw>.15)sk.add(x,y+nz(x*.015+i*.3)*1.2,Math.min(1,tw));else sk.cut()}sk.cut()}
    el(air,"path",{d:sk.done(),"class":"ruled"});drawCloud(air,cx,cy,cu,[g.sx,0],64,0)}
}
/* The sky is ruled in level lines that die out toward the sun, so its light is simply the paper left alone */
function drawSun(grp,cx,cy,R,gap,W,gt){
  var c=R*.76,rb=ribbon(),nz=noise1(8),nx=noise1(33),x,y,i,step,d="",tilt;
  var left=Math.max(R*2.7,(W-cx)*1.25),right=Math.max(R*4.2,(W-cx)*1.7);
  for(y=cy-R*2.4,i=0;y<gt-4;y+=8.5,i++){
    // Every line starts and stops where it likes, so the patch has no edge of its own
    var reach=1+nx(i*1.37+60)*.42;
    for(x=Math.max(0,cx-left*1.5);x<=W+6;x+=5){
      var dx=x-cx,dy=y-cy,ex=dx/(dx<0?left*reach:right),ey=dy/(dy<0?R*2.2:(gt-cy)*.78),q=Math.hypot(dx,dy*1.08)/c,
        w=Math.min(1,(1-Math.abs(ex)*Math.sqrt(Math.abs(ex))-ey*ey)*1.25)*Math.max(0,Math.min(1,(q-1.16-nx(i*2.7)*.09)/1.25))*(.78+nz(x*.006+i*6.1)*.5)*Math.max(0,Math.min(1,(gap(x,y)-10)/110));
      if(w>.2)rb.add(x,y+nz(x*.004+i*.21)*2.2,Math.min(1.05,w));else rb.cut()}
    rb.cut()}
  el(grp,"path",{d:rb.done(),"class":"ruled"});
  el(grp,"circle",{cx:n(cx),cy:n(cy),r:n(c),fill:"#f5dc6b"});
  // Turned like the moon: tapering strokes along the limb that faces away
  tilt=el(grp,"g",{transform:"translate("+n(cx)+" "+n(cy)+") rotate(38)"});step=c/17;
  for(y=-c+step*.6;y<c;y+=step){var lim=Math.sqrt(c*c-y*y),ter=lim*(1-(.56+nz(y*.1+40)*.1)*Math.pow(1-y*y/c/c,.8)),h=step*.3*Math.sqrt(1-y*y/c/c);lim*=.988;
    d+="M"+n(lim)+" "+n(y-h)+"Q"+n(lim*.84)+" "+n(y-h*.8)+" "+n(ter)+" "+n(y)+"Q"+n(lim*.84)+" "+n(y+h*.8)+" "+n(lim)+" "+n(y+h)+"Z"}
  el(tilt,"path",{d:d,fill:"#d9a530"});
}
/* Heaps of a cloud as [across, up, radius], in units of half its width */
var HEAPS=[
  [[-.84,.07,.13],[-.6,.17,.21],[-.24,.33,.3],[.2,.47,.33],[.56,.25,.25],[.84,.09,.15],[-.42,.07,.2],[.04,.17,.25],[.4,.1,.21],[.68,.03,.14],[-.12,.02,.16]],
  [[-.8,.06,.14],[-.42,.24,.27],[.06,.3,.27],[.45,.17,.22],[.74,.06,.14],[-.16,.08,.2],[.28,.04,.18],[-.6,.03,.14]],
  [[-.68,.08,.17],[-.36,.18,.23],[.12,.33,.28],[.54,.18,.22],[.84,.05,.12],[-.1,.06,.19],[.34,.06,.19]]];
/* Drawn like the moon: strokes run in from the side turned away from the sun and taper to nothing */
function drawCloud(grp,cx,base,u,sun,seed,shape){
  var nz=noise1(seed+1),x0=1e9,x1=-1e9,y0=1e9,right=sun[0]<=cx,p=Math.max(3,u/29),id="cloud"+seed+"-"+shape+"-"+Math.round(cx),outline="",d="",i=0,x,y;
  var heaps=HEAPS[shape].map(function(h,i){var q={x:cx+h[0]*u,y:base-h[1]*u,r:h[2]*u*(1+nz(i*3.7)*.05)};x0=Math.min(x0,q.x-q.r);x1=Math.max(x1,q.x+q.r);y0=Math.min(y0,q.y-q.r);return q});
  function top(x){var t=base;heaps.forEach(function(q){var d=q.r*q.r-(x-q.x)*(x-q.x);if(d>0)t=Math.min(t,q.y-Math.sqrt(d))});return t}
  function spans(y){var out=[],a=null,x;for(x=x0-1;x<=x1+2;x+=1.5){var t=top(x),on=y<base&&y>t&&t<base-.5;if(on&&a===null)a=x;if(!on&&a!==null){out.push([a,x]);a=null}}return out}
  for(x=x0;x<=x1+1.5;x+=1.5)outline+=(outline?"L":"M")+n(Math.min(x,x1))+" "+n(top(Math.min(x,x1)));
  outline+="L"+n(x1)+" "+n(base)+"L"+n(x0)+" "+n(base)+"Z";
  el(grp,"path",{d:outline,"class":"puff"});el(grp,"defs",{}).innerHTML='<clipPath id="'+id+'"><path d="'+outline+'"/></clipPath>';
  for(y=y0+p*.7;y<base;y+=p,i++)spans(y).slice(right?-1:0,right?undefined:1).forEach(function(s){
    // A lobe is shaded only once it has some width
    if(s[1]-s[0]<u*.16||(right?s[1]<cx+u*.3:s[0]>cx-u*.2))return;
    var low=(y-y0)/(base-y0),len=(s[1]-s[0])*Math.min(.9,.26+low*.3+nz(i*.55)*.15),h=p*(.15+low*.09),a=right?s[1]+4:s[0]-4,e=right?a-len:a+len,m=(a+e*.55)/1.55;if(len<4)return;
    d+="M"+n(a)+" "+n(y-h)+"Q"+n(m)+" "+n(y-h*.85)+" "+n(e)+" "+n(y)+"Q"+n(m)+" "+n(y+h*.85)+" "+n(a)+" "+n(y+h)+"Z"});
  el(grp,"path",{d:d,"class":"ink","clip-path":"url(#"+id+")"});
  // Two loose strokes of shadow underneath
  var rb=ribbon(),r=rng(seed),flat=noise1(9);
  for(i=0;i<2;i++){var w=u*(.85-i*.2)*(.8+r()*.35),o=cx+(r()-.5)*u*.5;for(x=-1;x<=1.001;x+=.08)rb.add(o+x*w,base+2+i*4+flat(x*2+i*7)*1.1,Math.max(.05,(1-x*x)*(.8-i*.2)));rb.cut()}
  el(grp,"path",{d:rb.done(),"class":"cut"});
}

/* ---------- Day and night ---------- */
function dark(){return root.dataset.theme==="dark"}
function paint(r){var read=r.dataset.verdict==="read";r._dug.style.color=!r._on?"#1d1913":dark()?(read?"#e6c356":r.dataset.night):read?"#f5dc6b":r.dataset.fill}
function saved(){try{return localStorage.getItem("okur.theme")}catch(e){return null}}
function setTheme(t,keep){
  root.dataset.theme=t;if(keep)try{localStorage.setItem("okur.theme",t)}catch(e){}
  $("#theme").textContent=dark()?"Day":"Night";$("#theme").setAttribute("aria-label",dark()?"Switch to the day theme":"Switch to the night theme");
  rooms.forEach(function(r){if(r._dug)paint(r)});
}

/* ---------- Build ---------- */
var rooms=$$(".room"),stops=$$("[data-stop]");
function build(){
  var W=scene.clientWidth,small=narrow.matches,s=scene.getBoundingClientRect(),gt=ground.offsetTop;
  var word=$(small?"em.mob":"em.desk").getBoundingClientRect();
  g.half=small?30:Math.min(68,W*.047);g.sx=small?W-46:word.left-s.left+word.width*.48;g.W=W;g.gt=gt;g.k=small?.8:1;
  // The lantern always has to fit through its own shaft
  g.lw=Math.min(132,(g.half-9*g.k-3)/.39);root.style.setProperty("--lw",g.lw.toFixed(1)+"px");root.style.setProperty("--sx",g.sx+"px");root.style.setProperty("--sr",(g.sx+g.half)+"px");
  var H=g.H=ground.offsetHeight,gr=ground.getBoundingClientRect();
  function box(e){var b=e.getBoundingClientRect();return{x:b.left-gr.left,y:b.top-gr.top,w:b.width,h:b.height}}
  var cordTop=word.bottom-s.top-word.height*.07,lw=g.lw,last=box($("#you"));
  g.rest=Math.max(cordTop+lw+16,Math.min(gt-lw*.62,innerHeight*.66));g.stop=gt+last.y+last.h*(small?.2:.44);g.end=last.y+30;
  root.style.setProperty("--glow",Math.min(lw*1.8,g.rest-cordTop).toFixed(1)+"px");
  line.style.top=cordTop+"px";line.style.height=(g.stop-cordTop)+"px";line.style.paddingTop=(g.rest-cordTop)+"px";
  track.style.top=(g.rest-gt+60)+"px";track.style.height=(g.stop-g.rest)+"px";
  g.halls=$$(".across").map(function(e){var b=box(e);return[b.y+14,b.y+b.h-18]});
  [earth,burrow,turf].forEach(function(v){v.replaceChildren();v.setAttribute("viewBox","0 0 "+W+" "+H);v.style.height=H+"px"});
  drawLamp();drawSky(W,gt,s);

  var L=$$(".layer").map(box);g.b=[L[1].y,L[2].y,L[3].y];
  function edge(i,x){return i?g.b[i-1]+wave(x,i+1)*1.5:wave(x,1)}
  var r=rng(7),d,x,clump=noise1(3),blades="";
  // Turf: tapered blades in uneven clumps, over a heavy ground line
  for(x=-4;x<W+4;x+=1.7+r()*3.2){
    var c=Math.max(0,clump(x*.013)+.55),len=5+r()*10+c*c*26*r(),lean=(r()-.45)*len*.9,y=edge(0,x)+3,b=1+r()*1.1;if(Math.abs(x-g.sx)<g.half+3)continue;
    blades+="M"+n(x-b)+" "+n(y)+"Q"+n(x+lean*.2)+" "+n(y-len*.6)+" "+n(x+lean)+" "+n(y-len)+"Q"+n(x+lean*.35+b)+" "+n(y-len*.5)+" "+n(x+b)+" "+n(y)+"Z"}
  el(turf,"path",{d:blades,fill:INK});turf.style.top=gt+"px";
  d="";var open=true;for(x=0;x<=W+8;x+=8){if(Math.abs(x-g.sx)<g.half+3){open=true;continue}d+=(open?"M":"L")+x+" "+n(edge(0,x)-1);open=false}
  el(turf,"path",{d:d,fill:"none",stroke:INK,"stroke-width":4});
  // Dimming must not leak above the turf
  d="polygon(0 100%";for(x=0;x<=W+8;x+=8)d+=","+x+"px "+n(edge(0,x)+58)+"px";$(".dark").style.clipPath=d+",100% 100%)";

  // Readers who stopped, resting on each seam
  $$(".layer[data-left]").forEach(function(e,i){
    var next=i<2?function(x){return edge(i+2,x)-3}:function(){return box($("#finished")).y-34},lo=small?16:W*.47,hi=small?W-88:W*.96;
    drawHeap(earth,heap(+e.dataset.left,(lo+hi)/2,(hi-lo)*(small?.5:.42),next,small?5.5:9,small?10:19,11+i,[lo,hi]),21+i,["#e6d6b3","#cdba94","#b39f7b"][i],INK);
  });

  // Rooms and the tunnels that reach them. Every opening follows the shaft's own wall.
  function outline(grp,d,clip){[[CREAM,7],[INK,4]].forEach(function(o){var p=el(grp,"path",{d:d,fill:"none",stroke:o[0],"stroke-width":o[1],"stroke-linejoin":"round"});if(clip)p.setAttribute("clip-path","url(#"+clip+")")})}
  function side(y,right,by){return g.sx+(right?1:-1)*(wallAt(y,right)+by)}
  function column(top,bottom,by){var a=[],b=[],y;for(y=top;y<=bottom;y+=5){a.push(n(side(y,0,by))+" "+n(y));b.unshift(n(side(y,1,by))+" "+n(y))}return[a,b]}
  var paper="M-99 -99H"+(W+99)+"V"+(H+99)+"H-99Z";
  rooms.forEach(function(e,i){
    var b=box(e),grp=el(burrow,"g",{}),body={d:dug(b.x,b.y,b.w,b.h,30+i*7,small?.6:1)},ny=b.y+Math.min(b.h*.3,small?80:150),neck;e._path=body;
    if(e.classList.contains("across")){
      // Light climbs the shaft along the same lines the rock is cut with, until they close into the room
      var rb=ribbon(),k,x,open=function(x){var v=crossing(body,0,x,-1);return v===null?b.y+20:v},hole="",y;
      for(k=Math.floor((b.y-230)/6);k*6<b.y+80;k++){
        for(x=g.sx-g.half-12;x<=g.sx+g.half+12;x+=3){
          var right=x>=g.sx,inn=0;y=k*6;for(var j=0;j<2;j++){inn=Math.abs(x-g.sx)-wallAt(y,right);y=k*6-inn*.25}
          var far=open(x)-y,th=6.6*Math.pow(Math.max(0,Math.min(1,1-(far-4)/185)),1.9);
          if(far<-16||th<.35)rb.cut();else rb.add(x,y,th)}
        rb.cut()}
      var c0=column(b.y-240,b.y+90,-1.5),c=column(b.y-90,Math.max(open(g.sx-g.half),open(g.sx+g.half))+12,2),cuts="M"+c[0].concat(c[1]).join("L")+"Z",lip=[];
      if(i<rooms.length-1){
        // The way out is a real hole: the engraved shaft shows through it
        var hy=b.y+b.h,yl=crossing(body,0,side(hy,0,0),1)-6,yr=crossing(body,0,side(hy,1,0),1)-6,nz=noise1(77),t;yl=Math.max(yl,yr-12);yr=Math.max(yr,yl-12);
        var xl=side(yl,0,2),xr=side(yr,1,2);
        for(t=0;t<=1.001;t+=.04)lip.push([xr+(xl-xr)*t,yr+(yl-yr)*t-Math.pow(Math.sin(Math.PI*Math.min(1,t)),.7)*24*g.k+nz(t*13)*2.6*Math.sin(Math.PI*Math.min(1,t))]);
        var lo=[],ro=[];for(y=yl;y<hy+60;y+=5)lo.push(n(side(y,0,2))+" "+n(y));for(y=yr;y<hy+60;y+=5)ro.unshift(n(side(y,1,2))+" "+n(y));
        hole="M"+lo.concat(ro,lip.map(function(q){return n(q[0])+" "+n(q[1])})).join("L")+"Z";
      }
      el(grp,"defs",{}).innerHTML='<clipPath id="room'+i+'"><path d="'+body.d+'"/></clipPath><clipPath id="col'+i+'"><path d="M'+c0[0].concat(c0[1]).join("L")+'Z"/></clipPath><clipPath id="rim'+i+'"><path clip-rule="evenodd" d="'+paper+cuts+hole+'"/></clipPath><clipPath id="fill'+i+'"><path clip-rule="evenodd" d="'+paper+hole+'"/></clipPath>';
      outline(grp,body.d,"rim"+i);el(grp,"path",{d:rb.done(),fill:"currentColor","clip-path":"url(#col"+i+")"});el(grp,"path",{d:body.d,fill:"currentColor","clip-path":"url(#fill"+i+")"});
      if(hole)el(grp,"path",{d:"M"+lip.map(function(q){return n(q[0])+" "+n(q[1])}).join("L"),fill:"none",stroke:INK,"stroke-width":3,"stroke-linejoin":"round","clip-path":"url(#room"+i+")"});
    }else{
      if(e.dataset.from&&!small){var o=$("#"+e.dataset.from),f=box(o);neck=tunnel(function(y){return (crossing(o._path,1,y,1)||f.x+f.w)-4},b.x+22,Math.max(f.y+90,ny+16),ny+30,30,60+i)}
      else neck=small?tunnel(function(y){return side(y,0,-2)},b.x+b.w-14,ny,ny,17,60+i):tunnel(function(y){return side(y,1,-2)},b.x+22,ny-10,ny,36,60+i);
      outline(grp,body.d);outline(grp,neck.sides);el(grp,"path",{d:body.d,fill:"currentColor"});el(grp,"path",{d:neck.fill,fill:"currentColor"});
    }
    grp.style.transition="color .7s";e._dug=grp;e._y=b.y;e._on=undefined;
  });
  // The 161 who finished
  var fin=box($("#finished")),lo=small?26:g.sx+g.half+60,hi=small?W-92:W*.67;
  drawHeap(burrow,heap(161,(lo+hi)/2,(hi-lo)*(small?.5:.5),function(){return fin.y+fin.h-(small?20:26)},small?5:9,small?9:19,5,[lo,hi]),9,INK,"var(--sun)");

  stops.forEach(function(e){var b=e.getBoundingClientRect();e._t=b.top-s.top;e._b=b.bottom-s.top});
  if(gl)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,relief(W,H));
}

/* Everything of the lantern outside the sky, the shaft or a hall is behind rock */
function hide(gy){
  var a=gy-g.lw*2,b=gy+g.lw*2,sides=[[],[]],turfY=wave(g.sx,1);
  sides.forEach(function(p,right){
    var s=right?1:-1,y=a,x;
    if(a<turfY+20){p.push([s*600,a]);for(x=600;x>g.half+4;x-=14)p.push([s*x,wave(g.sx+s*x,1)]);y=wave(g.sx+s*g.half,1)}
    for(;y<=b;y+=6){var hall=g.halls.some(function(h){return y>h[0]&&y<h[1]});p.push([s*(hall?600:wallAt(y,right)),y])}
  });
  return "polygon("+sides[0].concat(sides[1].reverse()).map(function(q){return n(q[0])+"px "+n(q[1]-gy)+"px"}).join(",")+")";
}

/* ---------- Frame ---------- */
var swing=0,vel=0,lastY=scrollY,running=false,start=0,drop=still?1:0;
function frame(){
  var vh=innerHeight,y=Math.min(Math.max(g.rest,scrollY+vh*.4),g.stop),gy=y-g.gt;
  stick.style.setProperty("--under",Math.max(0,Math.min(1,(gy+60)/100)).toFixed(3));
  stick.style.transform=drop<1?"translateY("+((drop-1)*160).toFixed(1)+"px)":"";
  lampBody.style.clipPath=hide(gy+(drop-1)*160);
  lamp.style.transform="rotate("+swing.toFixed(2)+"deg)";
  rooms.forEach(function(r){var on=gy>r._y-vh*.36;if(r._on===on)return;r._on=on;r.classList.toggle("unlit",!on);paint(r)});
  if(!gl)return;
  var pad=Math.round(vh*.25),top=Math.max(-60,scrollY-g.gt-pad),h=Math.min(vh+pad*2,g.H-top);
  if(scrollY+vh<g.gt-60||h<=0)return;
  var D=Math.min(devicePixelRatio||1,narrow.matches?2:1.5),w=Math.round(g.W*D),ph=Math.round(h*D);
  if(rock.width!==w||rock.height!==ph){rock.width=w;rock.height=ph}
  rock.style.height=h+"px";rock.style.transform="translateY("+top+"px)";
  gl.viewport(0,0,w,ph);gl.uniform2f(U.R,w,ph);gl.uniform2f(U.L,g.sx,gy);gl.uniform2f(U.S,g.W,g.H);
  gl.uniform1f(U.D,D);gl.uniform1f(U.T,top);gl.uniform1f(U.Sx,g.sx);gl.uniform1f(U.Hf,g.half);gl.uniform1f(U.Kr,g.k);gl.uniform1f(U.E,g.end);gl.uniform3f(U.B,g.b[0],g.b[1],g.b[2]);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
function tick(t){
  if(!start)start=t;if(drop<1){var p=Math.min(1,(t-start)/1100);drop=1-Math.pow(1-p,4)}
  var dy=scrollY-lastY;lastY=scrollY;
  if(!still){vel+=-swing*.03+Math.max(-1,Math.min(1,dy*.01));vel*=.95;var most=scrollY+innerHeight*.4>g.gt?5:11;swing=Math.max(-most,Math.min(most,swing+vel))}
  frame();
  if(drop<1||dy||Math.abs(vel)>.01||Math.abs(swing)>.05)requestAnimationFrame(tick);else running=false;
}
function wake(){if(!running){running=true;requestAnimationFrame(tick)}}
function rebuild(){build();wake()}

/* ---------- This visit, measured by Okur's own rule ---------- */
var words=(scene.textContent.match(/[A-Za-z0-9’']+/g)||[]).length,need=.4*words*60/230,ms=0,seen=performance.now(),input=seen,dwell={},reached=false;
["scroll","pointermove","pointerdown","keydown","touchstart"].forEach(function(e){addEventListener(e,function(){input=performance.now()},{passive:true})});
function long(s){s=Math.round(s);return s<60?s+" seconds":Math.floor(s/60)+"m "+String(s%60).padStart(2,"0")+"s"}
function measure(){
  var now=performance.now(),dt=Math.min(now-seen,1200),on=!document.hidden&&now-input<=15000,you=$("#you");seen=now;
  if(on){ms+=dt;var y=scrollY+innerHeight*.4,cur=stops.filter(function(e){return e._t<=y&&e._b>=y}).pop();if(cur)dwell[cur.dataset.stop]=(dwell[cur.dataset.stop]||0)+dt}
  var s=ms/1000;$("#liveTime").textContent=Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
  $("#liveState").textContent=on?"Counting your visit":"Paused, you went quiet";
  if(scrollY+innerHeight*.65>you._t)reached=true;
  var fav=Object.keys(dwell).sort(function(a,b){return dwell[b]-dwell[a]})[0]||"The surface",read=reached&&s>=need;
  $("#verdict").textContent=read?"You read it.":"You skimmed it.";
  $("#youLine").textContent="You spent "+long(s)+" down here, and a page this long needs "+long(need)+" to count as a read. You stayed longest at “"+fav+"”. This was measured in your browser and sent nowhere.";
  var v=read?"read":"skim";if(you.dataset.verdict!==v){you.dataset.verdict=v;if(you._dug)paint(you)}
}

if(gl){try{initGL()}catch(e){console.error(e);gl=null}}
if(!gl)root.classList.add("nogl");
setTheme(dark()?"dark":"light");
$("#theme").addEventListener("click",function(){setTheme(dark()?"light":"dark",true)});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(e){if(!saved())setTheme(e.matches?"dark":"light")});
addEventListener("keydown",function(e){if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==="KeyM"){e.preventDefault();setTheme(dark()?"light":"dark",true)}});
measure();rebuild();setInterval(measure,500);
// Text can change height (reader visits, the verdict), and the rock has to follow
new ResizeObserver(function(){if(ground.offsetHeight!==g.H){clearTimeout(timer);timer=setTimeout(rebuild,60)}}).observe(ground);
addEventListener("scroll",wake,{passive:true});
var timer,lastW=innerWidth;
addEventListener("resize",function(){if(narrow.matches&&innerWidth===lastW)return wake();lastW=innerWidth;clearTimeout(timer);timer=setTimeout(rebuild,140)});
Promise.all(["500 100px Newsreader","italic 400 100px Newsreader","400 18px 'Source Sans 3'"].map(function(f){return document.fonts.load(f)})).catch(function(){}).then(function(){rebuild();measure()});
})();
