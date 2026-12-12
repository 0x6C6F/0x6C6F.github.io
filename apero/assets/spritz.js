const spritzShader = `
#version 300 es
precision highp float;
out vec4 pixel;
uniform vec2 size, tilt;
uniform float seconds, toast, wave, lift;
uniform sampler2D lake, fruit;
const vec3 sun = vec3(1.,.83,.54);
const vec3 white = vec3(1.,.98,.91);
const float rim=.65, height=4.54;
float px;
vec2 uv;
mat2 rot(float a){float c=cos(a), s=sin(a); return mat2(c,s,-s,c);}
float sq(float a){return a*a;}
float sat(float a){return clamp(a,0.,1.);}
float soft(float a,float b,float v){return 1.-smoothstep(a,b,v);}
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 view(vec2 u){
 vec2 st=(u-.5)*vec2(.938,.925)+.5-tilt*vec2(.021,.019);
 float water=smoothstep(.206,.235,st.y)*soft(.38,.416,st.y);
 float ripple=noise(st*vec2(52.,320.)+vec2(seconds*.65,seconds*1.4));
 st.y+=water*(ripple-.5)*.009;
 vec3 col=texture(lake,st).rgb;
 col+=sun*water*max(0.,ripple-.62)*smoothstep(.46,.93,col.r)*1.25;
 return col;
}
vec3 light(vec3 r){
 // Wide, curved window reflections and a small hard solar glint.
 float lights=soft(.025,.052,abs(r.x+.91))*smoothstep(-.22,.29,r.y)
             +.48*soft(.012,.032,abs(r.x-.93))*soft(.1,.66,abs(r.y-.18));
 float spec=pow(max(0.,dot(r,normalize(vec3(-.86,.46,-.15)))),180.);
 return vec3(.36,.27,.19)+vec3(.66,.77,.84)*smoothstep(-.22,.3,r.y)
       +white*lights*5.+sun*(spec*15.+.65*pow(max(0.,-r.z),8.));
}
// Ray interval in a scaled sphere.
vec2 sphere(vec3 o,vec3 d,vec3 scale){
 vec3 p=o/scale,v=d/scale;
 float a=dot(v,v),b=dot(p,v),disc=b*b-a*(dot(p,p)-1.);
 if(disc<0.)return vec2(20.,-20.);
 return (-b+vec2(-1.,1.)*sqrt(disc))/a;
}
vec3 sparkle(vec2 p,float r,float seed,float density){
 vec2 id=floor(p);
 float h=hash(id+seed);
 vec2 q=fract(p)-.15-.70*vec2(hash(id+1.),hash(id+9.));
 float radius=r*(.26+.74*h);
 float k=length(q)/radius;
 float aa=.16;
 float spot=soft(.15,.46,length(q/radius-vec2(-.3,.38)));
 float edge=soft(.0,aa+.22,abs(k-.89));
 return step(density,h)*vec3(edge*(.32-.26*q.y/radius)+spot,soft(.64,1.1,k),edge);
}
vec3 fizzy(vec2 q,vec3 col,float side){
 vec2 p=q+vec2(.009*sin(seconds*2.+q.y*10.),-seconds*.127);
 vec3 b=sparkle(p*5.5,.146,side, .36)+sparkle((q-vec2(0.,seconds*.078))*11.,.121,3.,.57);
 vec3 drops=sparkle(q*4.,.128,12.,.59)+sparkle(q*12.,.17,38.,.64);
 return col*(1.-drops.y*.28-b.y*.18)+white*(b.x*.77+drops.x*.64)+sun*.095*drops.z;
}
// Each floating ice cube has its own local coordinate system and surface reflections.
void ice(inout vec3 col,inout float depth,vec3 o,vec3 d,vec3 center,float w,float angle,float waterline){
 o-=center;
 mat2 xy=rot(angle),xz=rot(angle*.77),yz=rot(.58+angle*.27);
 o.xy=xy*o.xy;d.xy=xy*d.xy;o.xz=xz*o.xz;d.xz=xz*d.xz;o.yz=yz*o.yz;d.yz=yz*d.yz;
 vec3 a=(-vec3(w)-o)/d,b=(vec3(w)-o)/d;
 vec3 near=min(a,b),far=max(a,b);
 float t=max(max(near.x,near.y),near.z),end=min(far.x,min(far.y,far.z));
 if(t>=end||t>depth)return;
 vec3 p=(o+t*d)/w;
 vec3 q=abs(p);
 float bevel=max(min(q.x,q.y),min(q.z,max(q.x,q.y)));
 float n=noise(p.xy*5.+p.z*4.)*.33+noise(p.xz*12.+p.y*5.)*.17+noise(p.zy*24.)*.13;
 vec3 normal=normalize(sign(p)*pow(q,vec3(10.))+.11*sin(9.*p.zxy+2.*p));
 vec3 r=reflect(d,normal);
 float fresnel=pow(1.-abs(dot(normal,d)),2.);
 float glint=pow(max(dot(r,normalize(vec3(.23,.92,.34))),0.),12.);
 float cracks=soft(.0,.03,abs(n-.35))*.22+smoothstep(.76,.99,bevel)*(.12+.45*n);
 float pale=smoothstep(-.25,.12,waterline);
 vec3 tint=mix(vec3(1.,.36,.009),vec3(1.,.82,.55),pale);
 vec3 c=mix(col*vec3(.88,.74,.77),tint,.23+.53*n+.2*r.y);
 c+=tint*(cracks+fresnel*.52+.31*glint+.12*noise(17.*p.yz));
 c*=.735+.185*pale+.17*r.y;
 c+=vec3(.15,.08,.015)*smoothstep(.3,.42,n);
 c+=white*(pow(bevel,24.)*.22+pow(glint,4.));
 col=mix(col,c,.75*smoothstep(0.,.045,end-t));
 depth=t;
}
// Thin slice, intersected as a capped cylinder, including its rind.
vec4 orange(vec3 o,vec3 d,float side,out float t){
 o-=vec3(side*.714,.631,.32);
 mat2 turn=rot(side*-.52), lean=rot(-.29);
 o.xz=turn*o.xz;d.xz=turn*d.xz;
 o.yz=lean*o.yz;d.yz=lean*d.yz;
 float a=dot(d.xy,d.xy),b=dot(o.xy,d.xy),h=b*b-a*(dot(o.xy,o.xy)-sq(.492));
 if(h<0.)return vec4(0.);
 vec2 caps=(vec2(.067,-.067)-o.z)/d.z;
 float barrel=(-b-sqrt(h))/a;
 t=max(barrel,min(caps.x,caps.y));
 if(t>min((-b+sqrt(h))/a,max(caps.x,caps.y)))return vec4(0.);
 vec3 p=o+d*t;
 vec2 st=rot(side*1.3)*p.xy/.985+.5;
 vec3 c=texture(fruit,st).rgb;
 if(barrel>=min(caps.x,caps.y)){
  float rough=noise(p.xy*92.+p.z*71.);
  c=vec3(1.,.49,.032)*(.76+.39*p.y+.3*rough)+.16*pow(rough,4.);
 }else{
  c.g*=.88;
  c*=.94+.15*p.y;
  c+=white*pow(max(0.,dot(normalize(vec3(.65,.37,1.)),normalize(p+vec3(.14,.21,.5)))),34.)*.24;
 }
 return vec4(c,1.);
}
vec3 glass(vec3 o,vec3 d,float side,vec3 bg){
 float angle=side*(.16+.205*toast+.046*sin(seconds*1.4+side))-.15*tilt.x*(1.-toast);
 float x=side*(1.20-.2*toast+.04*sin(seconds*1.45)*(1.-toast))+.27*tilt.x*(1.-toast);
 float y=.638+.052*sin(1.68*seconds+side)*(1.-toast)+.165*toast+lift*.09+.073*tilt.y;
 vec3 foot=vec3(x+sin(angle)*2.56,-2.036,0.);
 vec3 onTable=o+d*((-2.09-o.y)/d.y)-foot;
 float shadow=length(onTable.xz*vec2(1.,1.45));
 bg*=1.-.26*soft(0.,1.29,shadow);
 bg+=sun*.19*soft(.0,.26,abs(shadow-.56));
 o-=vec3(x,y,0.);
 mat2 twist=rot(-angle);
 o.xy=twist*o.xy;d.xy=twist*d.xy;
 // stem and flared base
 float stemT=-dot(o.xz,d.xz)/dot(d.xz,d.xz);
 vec3 sp=o+stemT*d;
 if(sp.y<-.98&&sp.y>-3.15){
  vec2 base=sphere(o-vec3(0.,-2.59,0.),d,vec3(.74,.054,.74));
  if(base.y>base.x){
   vec3 p=o+d*base.x-vec3(0.,-2.59,0.);
   float r=length(p.xz)/.74;
   vec3 norm=normalize(p/vec3(.548,.0029,.548));
   vec3 refl=light(reflect(d,norm));
   float shine=.63*pow(abs(sin(atan(p.x,p.z)*3.1+.2)),8.);
   bg=view(uv+vec2(p.x*.025,.018-p.z*.02))*(.88-.58*smoothstep(.79,.95,r))
     +refl*(.15+.38*shine)+white*.87*soft(.0,.024,abs(r-.969));
   bg+=sun*soft(.015,.04,abs(r-.89))*.52;
  }
  if(sp.y< -1.03&&sp.y> -2.6){
   float w=.044+.133*exp(-12.*abs(sp.y+1.061))+.23*exp(-18.*abs(sp.y+2.606));
   float k=length(sp.xz)/w;
   float sx=sp.x/w;
   vec3 c=view(uv+vec2(sx*.1,-.026))*(.66-.4*k)+white*(.76*soft(.04,.24,abs(sx+.51))+.84*soft(.03,.16,abs(sx-.76))+.47*soft(.0,.3,abs(sx-.19)));
   bg=mix(bg,c,soft(1.-px/w*.55,1.+px/w*.55,k));
  }
 }
 if(sp.y< -1.25||sp.y>1.32||abs(sp.x)>1.5)return bg;
 float orangeT=50.;
 vec4 slice=orange(o,d,side,orangeT);
 if(slice.a>0.)bg=slice.rgb;
 vec3 radii=vec3(1.,1.14,1.);
 vec2 hit=sphere(o,d,radii);
 if(hit.y<hit.x)return bg;
 float t=hit.x,back=hit.y;
 float plane=(rim-o.y)/d.y;
 if(d.y<0.)t=max(t,plane);else back=min(back,plane);
 if(t>=back){
   vec3 edge=o+plane*d;
   float dist=abs(length(edge.xz)-.822)*abs(d.y);
   return bg+white*soft(.0,.011,dist)*.57;
 }
 vec3 front=o+t*d,rear=o+back*d;
 bool openTop=abs(front.y-rim)<.0001;
 vec3 n=normalize(front/(radii*radii)), nb=normalize(rear/(radii*radii));
 float facing=abs(dot(n,d));
 float fr=pow(1.-facing,3.);
 float shake=wave*side;
 vec3 up=vec3(sin(angle)+shake*.14,cos(angle),.038*sin(seconds*2.2)+shake*.09);
 vec3 ray=openTop?d:refract(d,n,.786);
 vec3 pos=front+.012*ray;
 float level=.266+.018*sin(seconds*2.45+side)+.026*sin(8.*front.x+seconds*3.)*(.3+abs(wave))+.016*sin(10.*front.z+seconds*2.);
 float above=dot(pos,up)-level;
 float edge=length(front.xz);
 vec2 inner=sphere(pos,ray,vec3(.977,1.096,.977));
 float end=max(0.,inner.y);
 float start=0.;
 bool surface=above>0.&&dot(ray,up)<-.001;
 if(surface)start=above/-dot(ray,up);
 else if(above>0.)start=20.;
 else if(dot(ray,up)>0.)end=min(end,-above/dot(ray,up));
 float liquid=end-start;
 vec3 col=view(uv+vec2(-.006,.011)*n.xy+nb.xy*.012);
 if(slice.a>0.)col=slice.rgb;
 float topR=length((o+plane*d).xz);
 float ring=abs(topR-.822);
 vec3 refl=light(reflect(d,n));
 vec3 backRefl=light(reflect(d,-nb));
 col=col*.91+backRefl*.12;
 if((liquid>0.||openTop)&&edge<1.002){
  liquid=max(liquid,.0);
  if(liquid==0.)start=0.;
  // Beer-Lambert attenuation in the orange liqueur, coloured backlight and caustic.
  vec3 q=pos+ray*start;
  float caustic=pow(max(0.,1.-abs(q.x+.52)),5.)+.55*pow(max(0.,q.z),2.);
  float shine=noise(q.xy*5.+.2*seconds)*.27+noise(q.xz*11.+seconds*.32)*.12;
  vec3 pass=exp(-vec3(.19,1.37,4.92)*liquid);
  vec3 through=view(uv-ray.xy*.22-n.xy*.17)*.52+vec3(.85,.48,.32);
  vec3 drink=through*pass+vec3(.072,.017,.002)*liquid+vec3(.067,.105,.004)*(shine+caustic);
  vec3 dye=texture(lake,vec2(.24+.15*q.x,.31+.094*q.y+.009*shine)).rgb;
  float sunny=pow(max(0.,1.-abs(q.x+.5)),3.);
  float glow=pow(max(0.,1.-abs(length(q.xy)-.86)),9.);
  float deep=smoothstep(-.96,-.3,q.y);
  drink*=vec3(.91,.91,.72)*(.58+.39*deep+.19*sunny+.19*dye.r);
  drink+=vec3(.46,.146,.013)*glow*(.55+dye.r);
  drink+=vec3(.34,.29,.014)*sunny*(.21+.58*dye.x+shine);
  drink*=1.-.27*soft(.0,.13,abs(length(q.xy)-.917))*(1.-deep);
  if(q.y<-.81)drink+=vec3(.42,.26,.08)*smoothstep(.86,1.02,-q.y)*(.54+.51*sin(q.x*13.));

  drink+=sun*.6*pow(max(0.,1.-abs(liquid-.23)),19.);
  if(surface){
   drink=mix(drink,vec3(1.,.57,.08),.34);
   drink+=sun*(.33*noise(q.xz*23.)+.4*pow(abs(sin(q.x*14.+q.z*21.+seconds*.65)),24.));
  }
  drink+=vec3(1.,.6,.18)*soft(.0,.035,abs(above))*.6;
  if(slice.a>0.&&orangeT>t)drink=mix(drink,slice.rgb*vec3(1.,.66,.32),.73*exp(-abs(orangeT-t)*.9));
  float dep=30.;
  vec3 iceDir=normalize(mix(d,ray,.52)), icePos=pos-d*.35;
  float a=sin(seconds*1.3+side)*.08+shake*.19;
  float bob=.035*sin(seconds*1.7)+.065*shake;
  if(liquid<=0.)drink=col;
  if(pos.y>-.96){
   ice(drink,dep,icePos,iceDir,vec3(.085,-.475+bob,.079),.29,1.14*side-a,-.72);
   ice(drink,dep,icePos,iceDir,vec3(-.33,.39+bob,-.28),.255,1.17*side+a,above);
   ice(drink,dep,icePos,iceDir,vec3(.33,.31-bob,-.31),.274,.75+side*1.4-a,above);
   ice(drink,dep,icePos,iceDir,vec3(.43,-.096+bob,.32),.27,-1.25*side+a,above);
   ice(drink,dep,icePos,iceDir,vec3(-.33,-.075-bob,.42),.297,.46*side-a,above);
   ice(drink,dep,icePos,iceDir,vec3(.101,.36+bob,.26),.24,1.19+a,above);
  }
  if(!openTop)drink=fizzy(vec2(atan(n.x,n.z),front.y),drink,side);
  col=mix(col,drink,openTop?1.:smoothstep(.0,.065,liquid));
 }
 if(!openTop){
  float u=atan(n.x,n.z);
  float window=soft(.02,.05,abs(u+.812-tilt.x*.26))*soft(.2,.7,abs(front.y-.2))
        +.64*soft(.01,.024,abs(u+.958-tilt.x*.26))*soft(.09,.55,abs(front.y-.22))
        +.91*soft(.012,.036,abs(u-1.106-tilt.x*.31))*soft(.16,.72,abs(front.y+.065));
  col=col*(.989-.52*fr)+refl*(.037+.64*fr)+white*.69*window;
  col+=vec3(.99,.81,.55)*.74*soft(.0,.092,abs(facing-.15));
  col+=sun*.87*pow(max(0.,dot(n,normalize(vec3(-.51,.27,.82)))),480.);
  col*=1.-.35*soft(.0,.044,abs(facing-.296));
  col+=white*.48*soft(.0,.037,abs(facing-.249));
  if(front.y<-.98)col=mix(col,view(uv+n.xy*.03)*.57+refl*.32,smoothstep(1.007,1.092,-front.y));
 }
 // polished top lip
 if(ring<.083&&plane<back+.19){
  float aa=px/max(.11,abs(d.y));
  float w=soft(.004,.021+aa*.4,ring);
  float az=atan((o+plane*d).x,(o+plane*d).z);
  vec3 c=white*(.67+.34*sin(az*6.)+.24*cos(az*11.));
  col*=1.-.50*soft(.003,.04+aa,abs(topR-.795));
  col=mix(col,c,w);
  col+=white*soft(.0,.014+aa*.3,abs(topR-.81))*.68;
 }
 if(slice.a>0.&&orangeT<t)col=slice.rgb;
 return col;
}
void main(){
 uv=gl_FragCoord.xy/size;
 px=height/size.y;
 vec2 p=(uv-vec2(.522,.5))*vec2(size.x/size.y,1.)*height;
 vec3 bg=view(uv);
 float pitch=.184+tilt.y*.093;
 float yaw=tilt.x*.33*(1.-toast);
 vec3 o=vec3(p.x,p.y*cos(pitch),-p.y*sin(pitch));
 vec3 d=vec3(0.,-sin(pitch),-cos(pitch));
 o.xz=rot(yaw)*o.xz;d.xz=rot(yaw)*d.xz;
 if(abs(p.x)<2.98)bg=glass(o,d,sign(p.x-.27*tilt.x*(1.-toast)),bg);
 pixel=vec4(bg,1.);
}
`;
