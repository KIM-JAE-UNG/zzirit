/* ===== 밤 방파제 — how light falls: one set of rules for people, stone, the bridge and the beast ===== */
const GL_COMMON = `
uniform vec3 uEye;uniform float uT;uniform vec3 uMoonD,uMoonC,uSkyA,uSkyB,uGndC;uniform vec4 uLp[8];uniform vec4 uLc[8];uniform vec4 uGl;uniform vec3 uGlC;uniform vec3 uFl;uniform vec3 uBmP,uBmD,uBmC;uniform mat4 uSM;uniform sampler2DShadow uShd;uniform vec4 uFog;uniform vec3 uFogA,uFogB;uniform float uStorm;uniform sampler2D uNz;uniform vec3 uRim;
uniform vec4 uSee;float ign(){return fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));}
// things between the lens and him melt away (uSee: where he is, on or off)
bool thru(vec3 p){if(uSee.w<.5)return false;vec3 d=uSee.xyz-uEye;float q=dot(p-uEye,d)/dot(d,d);if(q<0.||q>.86)return false;float e=length(p-uEye-d*q)/mix(1.5,2.1,q);return e<1.&&ign()>smoothstep(.62,1.,e);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;return fract(p*(p+p));}float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float shd(vec3 P,vec3 N,float s){vec4 q=uSM*vec4(P+N*(.02+.03*s),1.);vec3 c=q.xyz*.5+.5;if(c.z>1.||c.x<.003||c.y<.003||c.x>.997||c.y>.997)return 1.;c.z-=.0006;vec2 t=vec2(1.1/float(textureSize(uShd,0).x));float a=h21(gl_FragCoord.xy)*6.283;vec2 r=vec2(cos(a),sin(a))*t,u=vec2(-r.y,r.x);return (texture(uShd,vec3(c.xy+r,c.z))+texture(uShd,vec3(c.xy-r,c.z))+texture(uShd,vec3(c.xy+u*1.7,c.z))+texture(uShd,vec3(c.xy-u*1.7,c.z)))*.25;}
// what a mirror would see at night: sky, moon, a belt of town lights at the horizon, dark sea
vec3 env0(vec3 R,float r){float y=R.y;float h=exp(-abs(y)*mix(9.,2.2,r));vec3 c=mix(uSkyB,uSkyA,smoothstep(-.05,.6,y));c=mix(c,uGndC,smoothstep(.03,-.35-.3*r,y));float a=atan(R.x,-R.z);float b=.55+.45*sin(a*3.+1.)*sin(a*7.+2.);float spark=mix(smoothstep(.62,.95,texture(uNz,vec2(a*1.9,y*2.+.3)).g)*2.2,.6,smoothstep(.0,.22,r));float side=smoothstep(2.4,.6,abs(a));c+=uRim*h*b*spark*side;c+=vec3(.55,.62,.7)*.12*h*(1.-side)*spark;float m=max(dot(R,uMoonD),0.);float k=mix(900.,8.,sqrt(r));c+=uMoonC*pow(m,k)*mix(3.,.35,sqrt(r))*(1.-uStorm*.8);return c+uFl*.35*smoothstep(-.2,.6,y);}
// what is really around him: two pictures of the street, the newer one fading in (uEnvK: how far; below nought: not there yet)
uniform samplerCube uEnA,uEnB;uniform float uEnvK;
vec3 env(vec3 R,float r){if(uEnvK<.0001)return env0(R,r);float l=sqrt(r)*5.2;vec3 c=mix(textureLod(uEnA,R,l).rgb,textureLod(uEnB,R,l).rgb,clamp(uEnvK-1.,0.,1.));float m=max(dot(R,uMoonD),0.),k=mix(900.,8.,sqrt(r));c+=uMoonC*pow(m,k)*mix(2.4,.12,sqrt(r))*(1.-uStorm*.8);return c+uFl*.35*smoothstep(-.2,.6,R.y);}
float ggx(float nh,float a){float q=nh*nh*(a*a-1.)+1.;return a*a/(3.14159*q*q);}
vec3 hueB(float h){h=fract(h);vec3 a=vec3(.10,.55,1.),b=vec3(.55,.22,1.),c=vec3(1.,.20,.62),d=vec3(.10,.95,.85);float x=h*4.;return x<1.?mix(a,b,x):x<2.?mix(b,c,x-1.):x<3.?mix(c,d,x-2.):mix(d,a,x-3.);}
vec3 lobe(vec3 alb,vec3 F0,float a,vec3 N,vec3 V,vec3 L,vec3 K,float w,vec3 sss){float nl=dot(N,L),d=max((nl+w)/(1.+w),0.);vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),nv=max(dot(N,V),.05),n=max(nl,0.);vec3 F=F0+(1.-F0)*pow(clamp(1.-vh,0.,1.),5.);float g=1./mix(4.*max(n,.04)*nv,1.8,.55);vec3 s=F*ggx(nh,a)*min(g,3.)*n;return K*(alb/3.14159*(d+sss*max(0.,d-max(nl,0.)))+s);}
vec3 shade(vec3 alb,float rough,float metal,vec3 N,vec3 V,vec3 P,float ao,float w,vec3 sss,float sh){float a=max(rough*rough,.004);vec3 F0=mix(vec3(.04),alb,metal);vec3 D=alb*(1.-metal);vec3 c=lobe(D,F0,a,N,V,uMoonD,uMoonC*sh,w,sss);
 for(int i=0;i<8;i++){if(uLc[i].w<=0.)continue;vec3 l=uLp[i].xyz-P;float d2=dot(l,l),R=uLp[i].w,f=max(1.-d2/(R*R),0.);if(f<=0.)continue;float at=f*f/(1.+d2*.05);vec3 L=l*inversesqrt(d2);float dn=smoothstep(-.15,.55,L.y+.25);c+=lobe(D,F0,a,N,V,L,uLc[i].rgb*uLc[i].w*at*dn*mix(1.,sh,.35),w,sss);}
 {vec3 l=uGl.xyz-P;float d2=dot(l,l),f=max(1.-d2/(uGl.w*uGl.w),0.);if(f>0.)c+=lobe(D,F0,a,N,V,l*inversesqrt(d2+.01),uGlC*f*f/(1.+d2*.03),w,sss);}
 {vec3 l=uBmP-P;float d2=dot(l,l);vec3 L=l*inversesqrt(d2);float s=smoothstep(.965,.995,dot(-L,uBmD));if(s>0.)c+=lobe(D,F0,a,N,V,L,uBmC*s*60./(60.+d2*.02),w,sss);}
 if(uFl.x>.001){c+=lobe(D,F0,a,N,V,normalize(vec3(.25,.85,-.45)),uFl*1.5*mix(1.,sh,.7),w,sss);}
 vec3 am=mix(uGndC,mix(uSkyB,uSkyA,.5+.5*N.y),smoothstep(-.7,.6,N.y));c+=D*am*ao*1.15;float nv=max(dot(N,V),0.);vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(clamp(1.-nv,0.,1.),5.);c+=env(reflect(-V,N),rough)*F*ao*mix(1.,.55,rough);
 float bk=pow(clamp(1.-nv,0.,1.),3.)*smoothstep(.0,.8,dot(N,normalize(vec3(-V.x*.6,.35,-V.z))));return c;}
vec3 fogc(vec3 d){float m=max(dot(normalize(vec3(d.x,max(d.y,0.),d.z)),uMoonD),0.);return mix(uFogA,uFogB,pow(m,4.))+uFl*.12+uRim*.045*smoothstep(.25,-.02,abs(d.y))*smoothstep(-.2,.7,-d.z);}
vec3 fog(vec3 c,vec3 P){vec3 d=P-uEye;float l=length(d);d/=max(l,.001);float k=uFog.y,y0=uEye.y,b=k*d.y;float f=uFog.x*exp(-k*max(y0,0.))*(abs(b)>1e-4?(1.-exp(-b*l))/b:l);f=1.-exp(-min(f,8.));return mix(c,fogc(d),clamp(f*uFog.z,0.,1.));}
`;
const GL_COLOR = `vec3 s2l(vec3 c){return c*c*(c*.305306011+.682171111)+c*.012522878;}`;
