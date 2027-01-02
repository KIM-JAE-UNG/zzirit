/* ===== 찌릿 마을 — sky, sea and the big bridge ===== */
function Far(X) {
  const gl = X.gl, F = {};
  const skyP = X.prog('sky', X.FS, GL_EVE + `in vec2 vU;out vec4 o;uniform mat4 uIVP;uniform float uFlip;
float fb(vec2 p){return texture(uNz,p).r*.55+texture(uNz,p*2.13+.31).g*.28+texture(uNz,p*4.3+.17).a*.17;}
void main(){vec4 a=uIVP*vec4(vU*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);d.y=abs(d.y)*(uFlip>0.?1.:sign(d.y+1e-5));vec3 c=skyC(d);float u=max(d.y,0.);
/* stars */
vec2 s=d.xz/(d.y+.55)*34.;vec2 id=floor(s),f=fract(s)-.5;float h=h21(id);vec2 j=(vec2(h21(id+3.1),h21(id+7.7))-.5)*.7;float st=smoothstep(.055,.0,length(f-j))*step(.80,h)*smoothstep(.10,.42,u);c+=vec3(.9,.95,1.1)*st*(.6+.9*fract(h*91.))*(.55+.45*sin(uT*(1.+3.*h)+h*40.))*(.7+.6*uNight);
/* the moon, full and soft */
vec3 m=normalize(vec3(-.50,.50,-.71));float md=acos(clamp(dot(d,m),-1.,1.));float disc=smoothstep(.0470,.0452,md);vec3 mx=normalize(cross(m,vec3(0.,1.,0.))),my=cross(mx,m);vec2 mu=vec2(dot(d,mx),dot(d,my))/.046;float cr=texture(uNz,mu*.16+.4).r*.5+texture(uNz,mu*.37+.1).g*.3;c=mix(c,vec3(1.55,1.50,1.38)*(.72+.45*cr)*(1.-.22*length(mu)),disc);c+=vec3(.55,.60,.85)*(exp(-md*16.)*.34+exp(-md*4.2)*.12);
/* long clouds, lit from below where the sun went down */
if(d.y>.005){vec2 q=d.xz/(d.y+.11);float w=fb(q*.055+vec2(uT*.0011,0.)),w2=fb(q*.055+vec2(uT*.0011+.012,.02));float k=smoothstep(.50,.74,w)*smoothstep(.01,.13,u)*(1.-smoothstep(.45,.95,u)*.55);float g=pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(GLOW.x,0.,GLOW.z))),0.),2.);vec3 cl=mix(vec3(.17,.17,.40),vec3(1.05,.50,.60),g*exp(-u*4.2));cl=mix(cl,vec3(.055,.065,.19),uNight*.82)+(w-w2)*mix(vec3(1.5,.8,1.1),vec3(.3,.35,.7),uNight);c=mix(c,max(cl,0.),k*.80);c=mix(c,vec3(1.5,1.45,1.3)*.5,k*exp(-md*9.)*.35);}
c+=vec3(.4,.55,.9)*uFlash*.25;o=vec4(c,1.);}`);
  F.sky = (U, flip) => { gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); X.use(skyP); X.set(skyP, U); X.set(skyP, { uFlip: flip ? 1 : 0 }); X.full(); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); };
  /* ---------- the sea: a fan of rings round the eye, fine near and wide far away ---------- */
  const SN = 64, SM = 54, sp = [], si = []; for (let j = 0; j <= SM; j++) for (let i = 0; i <= SN; i++) { const r = j === 0 ? 0 : 1.2 * Math.pow(900 / 1.2, (j - 1) / (SM - 1)), a = i / SN * TAU; sp.push(Math.cos(a) * r, Math.sin(a) * r); } for (let j = 0; j < SM; j++) for (let i = 0; i < SN; i++) { const q = j * (SN + 1) + i; si.push(q, q + 1, q + SN + 2, q, q + SN + 2, q + SN + 1); } const sv = gl.createVertexArray(); gl.bindVertexArray(sv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sp), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(si), gl.STATIC_DRAW); gl.bindVertexArray(null);
  const WAVE = `float wv(vec2 p){float k=clamp((-p.y+6.)/26.,.18,1.);return (sin(p.x*.34+p.y*.22+uT*1.05)*.11+sin(-p.x*.21+p.y*.43+uT*1.32)*.09+sin(p.x*.77+p.y*.61-uT*1.7)*.035)*k;}`;
  const seaP = X.prog('sea', `in vec2 aP;uniform mat4 uVP;uniform vec3 uEye;uniform float uT;out vec3 vP;${WAVE}void main(){vec2 p=aP+uEye.xz;float r=length(aP);float y=wv(p)*exp(-r*.012);vP=vec3(p.x,y,p.y);gl_Position=uVP*vec4(vP,1.);}`, GL_EVE + `in vec3 vP;out vec4 o;uniform sampler2D uRef,uShoal;uniform float uHasRef;uniform vec4 uRing[10];
vec2 grad(vec2 p,float s){vec2 e=vec2(.0039,0.);float a=texture(uNz,p).g;return vec2(texture(uNz,p+e).g-a,texture(uNz,p+e.yx).g-a)*s;}
void main(){vec3 V=uEye-vP;float D=length(V);V/=D;vec2 q=vP.xz;float fa=exp(-D*.010);vec2 g=grad(q*.040+vec2(uT*.011,uT*.007),1.5)+grad(q*.115-vec2(uT*.016,-uT*.012),.9)*(.35+.65*fa)+grad(q*.37+vec2(uT*.03,uT*.022),.45)*fa;g+=grad(q*.011+vec2(uT*.004),1.2)*(1.-fa);
/* rings from floats and feet */
for(int i=0;i<10;i++){if(uRing[i].w<=0.)continue;vec2 d=q-uRing[i].xy;float l=length(d),r=uRing[i].z;float w=exp(-pow((l-r)*3.,2.))*uRing[i].w;g+=d/max(l,.05)*cos((l-r)*9.)*w*.34;}
vec3 N=normalize(vec3(-g.x*1.15,1.,-g.y*1.15));float nv=max(dot(N,V),0.),F=.022+.978*pow(1.-nv,5.);F=min(F,.86);
/* how deep: from the shore outwards */
vec2 su=(q-vec2(${LX0}.,${LZ0}.))/vec2(${LXW}.,${LZW}.);float sh=texture(uShoal,clamp(su,0.,1.)).r;if(su.x<0.||su.x>1.||su.y<0.)sh=0.;/* 1 at the sand, 0 far out */
vec3 deep=mix(vec3(.010,.050,.135),vec3(.006,.030,.090),uNight),mid=mix(vec3(.020,.200,.290),vec3(.012,.110,.190),uNight),sand=vec3(.30,.27,.24)*mix(vec3(.55,.60,.95),vec3(.30,.36,.66),uNight);float wob=texture(uNz,q*.05+uT*.01).r*.12;float d=clamp(sh+wob-.06,0.,1.);vec3 b=mix(deep,mid,smoothstep(.10,.62,d));b=mix(b,sand*(.6+.4*texture(uNz,q*.3+g*.6).g),smoothstep(.66,.99,d)*.78);vec3 L=lampAt(vec3(q.x,0.,q.y),vec3(0.,1.,0.));b+=L*(.035+.10*smoothstep(.5,1.,d));float ca=texture(uNz,q*.16+g*.8+uT*.012).g-texture(uNz,q*.19-g*.6-uT*.014).r;b+=mid*pow(max(0.,1.-abs(ca)*5.),4.)*.55*smoothstep(.25,.8,d);
vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 rc;if(uHasRef>.5){vec2 uv=gl_FragCoord.xy/uRes;uv+=vec2(N.x,-N.z*.6)*vec2(.22,.36)*clamp(6./D+.10,.0,.40);rc=texture(uRef,clamp(vec2(uv.x,uv.y),.002,.998)).rgb;}else rc=skyC(R);
vec3 c=mix(b,rc,F)+rc*.05;
/* the moon's road on the water */
vec3 m=normalize(vec3(-.50,.50,-.71));float sp=pow(max(dot(R,m),0.),260.)*fa*1.3+pow(max(dot(R,m),0.),40.)*.05;c+=vec3(1.3,1.25,1.1)*sp;c+=vec3(.25,.32,.5)*uFlash*.4;
/* foam where the sea meets the sand: it comes and goes */
float t=uT*.42+texture(uNz,q*.018).r*3.;float e=sh-.965+.022*sin(t);float fn=texture(uNz,q*.42+vec2(0.,uT*.03)).g,fm=smoothstep(.018,.0,abs(e))*smoothstep(.30,.62,fn+.10)+smoothstep(.006,.0,abs(e))*.8;float e2=sh-.915+.028*sin(t*.8+1.7);fm+=smoothstep(.014,.0,abs(e2))*smoothstep(.42,.70,fn)*.6;c=mix(c,mix(vec3(.62,.66,.92),vec3(.34,.42,.68),uNight)+L*.5,clamp(fm,0.,1.)*.85);
float al=1.-smoothstep(.985,1.0,sh+.018*sin(t)-.008);c=haze(c,vP);o=vec4(min(c,vec3(14.))*al,al);}`);
  F.sea = (U, o) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); X.use(seaP); X.set(seaP, U); X.set(seaP, { uRef: o.ref || U.uNz, uHasRef: o.ref ? 1 : 0, uShoal: o.shoal, uRing: o.rings }); gl.bindVertexArray(sv); gl.drawElements(gl.TRIANGLES, si.length, gl.UNSIGNED_SHORT, 0); gl.disable(gl.BLEND); };
  return F;
}
/* ---------- the bridge: two towers, cables like a harp, a road in two floors ---------- */
function bridgeGeo() {
  const g = new Geo(), BZ = -300, S = 150, E = 88, TH = 92, DK = 30, R = 560, st = [.62, .68, .82], cab = x => { const a = Math.abs(x); return a <= S ? DK + 8 + (TH - DK - 8) * Math.pow(a / S, 2) : DK + 3 + (TH - DK - 3) * Math.pow(1 - Math.min(1, (a - S) / E), 1.3); };
  g.mat = [.5, .1, 0, 0]; for (let x = -R; x < R; x += 20) { const sag = y => y - Math.pow(Math.abs(x) / R, 2) * 6, y = sag(DK); g.box(x, y, BZ - 7, x + 20, y + 1.4, BZ + 7, { c: st, skip: '' }); g.box(x, y - 8, BZ - 6, x + 20, y - 7, BZ + 6, { c: [.46, .52, .68] }); for (const z of [BZ + 6.4, BZ - 6.4]) { g.tube([[x, y - 7.4, z], [x + 10, y, z]], .42, 4, { c: st }); g.tube([[x + 10, y, z], [x + 20, y - 7.4, z]], .42, 4, { c: st }); } g.box(x, y + 1.4, BZ + 6.6, x + 20, y + 1.9, BZ + 7.1, { c: [1, .95, .8], m: [.5, 0, .75, 7] }); g.box(x, y - 7.9, BZ + 6.0, x + 20, y - 7.4, BZ + 6.5, { c: [.6, .8, 1], m: [.5, 0, .5, 7] }); }
  for (let x = -R + 30; x < R; x += 46) { if (Math.abs(Math.abs(x) - S) < 24 || Math.abs(x) < S + E - 20) continue; g.box(x - 3, -6, BZ - 5, x + 3, DK - 8, BZ + 5, { c: [.52, .56, .68], m: [.8, 0, 0, 9] }); }
  for (const t of [-S, S]) { for (const z of [-7.5, 7.5]) { g.box(t - 3, -6, BZ + z - 2.6, t + 3, TH + 4, BZ + z + 2.6, { c: [.80, .86, .98], m: [.45, .1, 0, 0] }); for (let y = 10; y < TH; y += 6) g.box(t - 3.1, y, BZ + z + 2.6, t + 3.1, y + 3.4, BZ + z + 2.9, { c: [1, 1, 1], m: [.5, 0, .42, 7] }); } for (const y of [TH - 6, TH - 26, DK + 12]) g.box(t - 2.4, y, BZ - 7, t + 2.4, y + 4, BZ + 7, { c: [.74, .80, .94], m: [.45, .1, 0, 0] }); g.box(t - 9, -8, BZ - 15, t + 9, 3.5, BZ + 15, { c: [.50, .54, .64], m: [.9, 0, 0, 9] }); }
  for (const z of [BZ + 7.5, BZ - 7.5]) { const L = []; for (let x = -S - E; x <= S + E; x += 6) L.push([x, cab(x), z]); g.tube(L, 1.0, 5, { c: [1, 1, 1], m: [.4, 0, z > BZ ? .95 : .5, 7] }); for (let x = -S - E + 6; x < S + E; x += 6.5) { const y = cab(x); if (Math.abs(Math.abs(x) - S) < 3) continue; g.face([x - .16, DK + 1, z], [x + .16, DK + 1, z], [x + .16, y, z], [x - .16, y, z], { c: [1, 1, 1], m: [.4, 0, .34, 7] }); } }
  return g;
}
