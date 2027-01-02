/* ===== 멸치에서 용까지 — the light of the sea, shared by everything that is drawn ===== */
const GL_SEA = `
uniform vec3 uEye,uHc,uOc;uniform vec4 uHk,uFl,uOb;uniform vec2 uRes,uTan;uniform float uT,uSt,uWide;uniform sampler2D uNz;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/* the colour of the water at a height: red goes first, blue last */
vec3 sea(float y){float d=max(0.,-y);vec3 c=vec3(.075*exp(-d/19.)+.0045,.56*exp(-d/38.)+.010,.72*exp(-d/58.)+.040);return mix(c,c*vec3(.55,.40,.50)+vec3(.010,.004,.022)*exp(-d/60.),uSt);}
vec3 sunAt(float y){float d=max(0.,-y);vec3 s=vec3(exp(-d/34.),exp(-d/52.),exp(-d/74.))*vec3(1.55,1.62,1.60)+vec3(.05,.12,.20);return mix(s,s*vec3(.40,.46,.66),uSt);}
float wave(float x){return sin(x*.52+uT*1.3)*.16+sin(x*1.13-uT*1.9)*.07+sin(x*.21+uT*.6)*.22*(1.+uSt*1.6);}
float caust(vec3 p){vec2 q=p.xz*.085+p.y*.04;float a=texture(uNz,q+vec2(uT*.021,uT*.013)).g,b=texture(uNz,q*1.27-vec2(uT*.017,-uT*.019)+.37).g;float v=max(0.,1.-abs(a-b)*2.4);v*=v;return v*v*v;}
/* what the eye sees where nothing is: the water behind, at the height the look goes through */
vec3 behind(vec3 P){vec3 d=P-uEye;float k=(uEye.z+34.)/max(.001,-d.z);return sea(uEye.y+d.y*k);}
vec3 fogIt(vec3 c,vec3 P){if(P.y<.1){float d=max(0.,-P.z);float f=1.-exp(-d*.030);return mix(c,behind(P),f);}return c;}
vec3 lit(vec3 c,vec3 N,vec3 V,vec3 P,float m,float gl,float tr){bool air=P.y>0.;vec3 L=normalize(vec3(.28,.92,.46));float nl=dot(N,L),df=smoothstep(-.45,1.,nl);vec3 sun=air?mix(vec3(1.9,1.8,1.62),vec3(.42,.52,.86),uSt):sunAt(P.y),au=air?mix(vec3(.55,.78,1.),vec3(.14,.18,.34),uSt):sea(P.y+10.)*.95+.035,ab=air?mix(vec3(.16,.42,.55),vec3(.05,.10,.20),uSt):sea(P.y-16.)*.75+.012;vec3 am=mix(ab,au,N.y*.5+.5);float ca=air?0.:caust(P)*1.25*exp(P.y/26.)*smoothstep(-.1,.7,N.y)*(1.-uSt*.7);
vec3 o=c*(am+sun*(df*df*.95+ca));vec3 R=reflect(-V,N);float up=smoothstep(-.35,.8,R.y);vec3 env=mix(ab*1.2,sun*.95+au*.7,up*up);o=mix(o,env*mix(vec3(1.),c,.55),m);float sp=pow(max(dot(N,normalize(L+V)),0.),mix(28.,110.,gl));o+=sun*sp*gl*(.55+m*.9);float nv=max(dot(N,V),0.),ri=pow(1.-nv,3.);o+=(au*1.5+vec3(.02,.07,.10))*(.35+.65*smoothstep(-.6,.7,N.y))*ri*(.7+.6*m);o+=c*sun*tr;
/* his own glow, the jewel, and the lightning */
vec3 h=uHk.xyz-P;float h2=dot(h,h),q=uHk.w*uHk.w;o+=uHc*(q/(q*.35+h2))*(c*max(dot(N,normalize(h+vec3(0,0,uHk.w*.5)))*.65+.35,0.)+gl*.25*pow(max(dot(R,normalize(h+vec3(0,0,uHk.w*.4))),0.),16.));
if(uOb.w>0.){h=uOb.xyz-P;h2=dot(h,h);q=uOb.w*uOb.w;o+=uOc*(q/(q*.3+h2))*(c*.8+.06)*max(dot(N,normalize(h))*.6+.4,0.);}
h=uFl.xyz-P;o+=(c*.75+.10)*vec3(.62,.84,1.)*uFl.w*(6./(3.+dot(h,h)*.02))*max(dot(N,normalize(h))*.6+.4,0.);return o;}
`;
const FISH_VS = `in vec3 aP,aN;in vec2 aC;in vec4 aM,aI0,aI1,aI2,aI3;uniform mat4 uVP;uniform float uT;uniform vec4 uWv;out vec3 vP,vN,vL;out vec2 vU;flat out vec4 vK;flat out vec4 vX;flat out vec4 vY;out float vS;
mat3 rot(vec3 a){float cy=cos(a.x),sy=sin(a.x),cp=cos(a.y),sp=sin(a.y),cr=cos(a.z),sr=sin(a.z);return mat3(cp,sp,0.,-sp,cp,0.,0.,0.,1.)*mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cr,sr,0.,-sr,cr);}
void main(){vec3 p=aP,n=aN;float x=.5-p.x,w=aI1.w+uT*uWv.z*aI2.w,e=.10+.90*x*x,ph=x*uWv.y-w,am=uWv.x*aI3.y;float d=sin(ph)*am*e,dd=am*(cos(ph)*uWv.y*e+sin(ph)*1.8*x);p.z+=d+aI3.x*(x-.25)*abs(x-.25);n.x+=dd*n.z;if(aM.y>0.)p.z+=(aM.z>.5?1.:-1.)*aM.y/255.*(.05*sin(w*.8+1.)+.02);if(aM.x>5.5){float a=atan(aP.z,aP.y),q=max(0.,x-.42);p.y+=sin(a*2.+w*.75-x*7.)*.17*q;p.z+=cos(a*3.+w*.65-x*6.)*.17*q;}p.y+=sin(ph*.5)*am*.12*x;
/* a mouthful: the front swells for a moment */
float g=aI3.w;if(g>0.){float s=exp(-pow((x-.10)*6.,2.));p.yz*=1.+g*.34*s;p.x+=g*.05*s;p*=1.+g*.07;}
mat3 R=rot(aI1.xyz);vP=R*(p*aI0.w)+aI0.xyz;vN=R*n;vL=aP;vU=aC;vK=aM;vX=vec4(aI2.xyz,aI3.z);vS=aM.w/255.;vY=vec4(0.);gl_Position=uVP*vec4(vP,1.);}`;
const FISH_FS = GL_SEA + `in vec3 vP,vN,vL;in vec2 vU;flat in vec4 vK;flat in vec4 vX;in float vS;out vec4 o;uniform sampler2D uTx;uniform vec4 uGw;uniform vec3 uIr;
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;int k=int(vK.x+.5);vec4 t=texture(uTx,vU);vec3 c=t.rgb*t.rgb,e=vec3(0.);float m=t.a,gl=.55,tr=0.;if(vX.w<.99&&h21(floor(gl_FragCoord.xy))>vX.w)discard;if(uGw.w>0.){e=uGw.rgb*m*(1.5+.6*sin(uT*3.+vX.z*20.+vL.x*9.))*uGw.w;m=.12;}
if(k==1){tr=.34;gl=.25;m*=.25;c*=.92+.25*vS;}
else if(k==2){vec2 q=vU*2.-1.;float r=length(q);vec3 w=vec3(.93,.97,1.);c=mix(vec3(.012,.014,.03),uIr*uIr*(.55+.75*smoothstep(.8,-.5,q.y)),smoothstep(.50,.54,r));c=mix(c,w,smoothstep(.76,.80,r));c=mix(c,vec3(.05,.06,.1),smoothstep(.93,.99,r));m=0.;gl=1.;e+=vec3(1.)*smoothstep(.20,.13,length(q-vec2(-.22,.27)))*.9;e+=vec3(.6,.8,1.)*smoothstep(.13,.06,length(q-vec2(.22,-.24)))*.35;if(uGw.w>0.)e+=uIr*smoothstep(.5,.7,r)*smoothstep(.85,.7,r)*.9;}
else if(k==3){c=vec3(.95,.96,.92);m=0.;gl=.8;tr=.2;}
else if(k==4){c=uGw.rgb;e+=uGw.rgb*(3.2+1.1*sin(uT*4.+vX.z*9.));m=0.;}
if(vX.x>.5&&k!=2){float l=dot(c,vec3(.3,.55,.15));vec3 g=vec3(1.,.66,.14);c=g*g*(.35+.9*sqrt(l));m=.55;gl=1.;e+=g*(.16+.14*sin(uT*5.+vL.x*14.));float s=texture(uNz,vL.xy*3.1+vX.z).r;e+=vec3(1.,.95,.75)*pow(max(0.,sin(s*40.+uT*3.)),40.)*1.6;}
vec3 r=lit(c,N,V,vP,m,gl,tr)+e;
/* a rim that tells: red is danger */
float ri=pow(1.-max(dot(N,V),0.),2.2);if(vX.x<-.5)r+=vec3(1.5,.06,.16)*ri*(1.1+.35*sin(uT*6.));
/* struck by lightning: white blue, flickering. from below zero: hurt, red */
float h=vX.y;if(h>0.){float z=texture(uNz,vL.xy*2.3+uT*1.7).r;r=mix(r,vec3(.55,.9,1.)*(1.1+2.0*step(.55,z)),min(h,1.)*.8);}else if(h<0.)r=mix(r,vec3(1.6,.16,.22),min(-h,1.)*.7);
r=fogIt(r,vP);o=vec4(min(r,vec3(12.)),1.);}`;
/* things with a colour at every corner: rocks, boats, people, coral. mat: rough, metal, shines, kind (5 sways with the water) */
const SOLID_VS = `in vec3 aP,aN;in vec4 aC,aM,aI0,aI1,aI2,aI3;uniform mat4 uVP;uniform float uT,uOff;out vec3 vP,vN,vO;out vec4 vC,vM,vI;void main(){vec4 p=vec4(aP,1.);vec3 P=vec3(dot(aI0,p),dot(aI1,p),dot(aI2,p));vec3 n=vec3(dot(aI0.xyz,aN),dot(aI1.xyz,aN),dot(aI2.xyz,aN));int k=int(aM.w*255.+.5);if(k==5){float s=aM.z*length(aI1.xyz);float a=uT*.8+P.x*.35+P.y*.16;P.x+=(sin(a)+.5*sin(a*2.1+1.))*.26*s;P.z+=cos(a*.9)*.16*s;}P.x+=uOff;vP=P;vN=n;vO=aP;vC=aC;vM=aM;vI=aI3;gl_Position=uVP*vec4(P,1.);}`;
const SOLID_FS = GL_SEA + `in vec3 vP,vN,vO;in vec4 vC,vM,vI;out vec4 o;uniform float uRock;void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);int k=int(vM.w*255.+.5);if(dot(N,V)<0.&&k==5)N=-N;vec3 c=vC.rgb*vC.rgb;if(vI.w>0.)c*=vI.rgb;
if(k==2){/* stone: patches, cracks, and things growing on top */vec2 a=vP.xy*.13,b=vP.zy*.13;float n=mix(texture(uNz,a).g,texture(uNz,b).g,smoothstep(.3,.8,abs(N.x))),f=texture(uNz,a*4.1+b.x*2.).r;c*=.62+.75*n;c*=.80+.4*f;N=normalize(N+(vec3(f,n,f*n)-.45)*.55);float up=smoothstep(.25,.85,N.y+n*.35-.12);vec3 g=mix(vec3(.10,.34,.20),vec3(.52,.16,.34),smoothstep(.45,.6,texture(uNz,a*.37+.3).g));g=mix(g,vec3(.10,.20,.42),smoothstep(-55.,-95.,vP.y));c=mix(c,g*(.55+.8*f),up*.78);c*=.35+.65*vC.a;}
float gl=1.-vM.x;vec3 r=lit(c,N,V,vP,vM.y*.6,gl*.9,k==5?.35:0.);r*=mix(1.,vC.a,.6);if(k!=5)r+=c*vM.z*5.*(.85+.15*sin(uT*2.+vP.x));r=fogIt(r,vP);o=vec4(min(r,vec3(14.)),1.);}`;
