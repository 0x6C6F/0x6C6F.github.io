const spritzShader = `
#version 300 es
precision highp float;
out vec4 pixel;
uniform vec2 size, tilt;
uniform float seconds, toast, wave, lift, cue;
uniform sampler2D lake, fruit, liqueur, dew, ripples, vertical;

const vec3 sun=vec3(1.,.79,.45), white=vec3(1.,.969,.90);
const float rim=1.025, base=-2.308, height=4.41;
float px;
vec2 uv;

mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float soft(float a,float b,float x){return 1.-smoothstep(a,b,x);}
float hash(vec2 p){
 vec3 r=fract(p.xyx*vec3(.1031,.1030,.0973));
 r+=dot(r,r.yzx+33.33);
 return fract((r.x+r.y)*r.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float push, impact, rise, yaw, magnify, drift, landing;
const vec3 beam=vec3(1.,.64,.29);
vec3 view(vec2 u){
 // Separate focal planes for the water, hills, and table.
 bool mobile=size.x/size.y<.84;
 // Register each lens with the table plane. On a wide display the foreground
 // extends towards the viewer, with the horizon and village remaining intact.
 vec2 st=(u-.5)/(1.+push*.152)+.5-tilt*vec2(.011,.006)*(1.-push)+vec2(.112*yaw,.051*push);
 float water;
 if(mobile){
   st=(st-.5)*vec2(.948,.972)+.5;
   water=smoothstep(.324,.35,st.y)*soft(.604,.637,st.y);
 }else{
   st.x=.5+(st.x-.5)*.944;
   st.y=st.y<.322?.197-.161*(1.-exp(6.35*(st.y-.322))):.197+1.155*(st.y-.322);
   water=smoothstep(.20,.223,st.y)*soft(.38,.421,st.y)*soft(.841,.905,st.x);
 }
 vec2 wind=vec2(0.);
 if(water>.001){
   vec2 q=st*vec2(1.17,3.55+st.y*3.9);
   wind=textureLod(ripples,q+seconds*vec2(.013,.033),1.04).xy-.5;
   wind+=.72*(textureLod(ripples,vec2(-1.3,1.1)*q+seconds*vec2(.027,-.023),.91).xy-.5);
   st+=water*wind*vec2(.008,.009);
 }
 float coc=smoothstep(.165,.25,st.y)*soft(.74,1.04,st.y);
 vec3 col=mobile?textureLod(vertical,st,.39+1.23*coc+1.47*push).rgb:
                     textureLod(lake,st,.12+1.36*coc+1.78*push).rgb;
 float path=exp(-7.*abs(st.x-.18));
 float light=smoothstep(.21,.57,wind.x+.55*wind.y)*(.061+.94*path);
 col+=sun*water*light*.84;
 float shaft=exp(-length((st-(mobile?vec2(.152,.758):vec2(.152,.675)))*vec2(6.,5.)));
 col+=beam*shaft*.18;
 return col;
}
vec3 sky(vec3 r){
 vec3 col=textureLod(lake,vec2(r.x*.5+.5,.51+r.y*.61),2.3).rgb;
 col*=.125+.84*smoothstep(-.47,.27,r.y);
 // Narrow strip lights, black flags and a warm backlight reflected by crystal.
 float strip=soft(.013,.09,abs(r.x+.941))*smoothstep(.07,.61,r.y+.55);
 col+=white*(1.36*strip+1.77*soft(.0,.024,abs(r.x-.83))*soft(.27,.74,abs(r.y)));
 return col+sun*(.27*pow(max(0.,-r.z),8.)+6.8*pow(max(0.,dot(r,normalize(vec3(-.93,.24,-.12)))),87.));
}
// Profile of revolution. Joined quadrics give a low, rounded belly and an
// almost straight taper at the lip. Each wall gets a separate pair of hits.
const float shoulder=.36, taper=.755, lipRadius=.735;
vec2 section(vec3 o,vec3 d,float radius2,float k,float slope,float lo,float hi){
 float a=dot(d.xz,d.xz)+k*d.y*d.y;
 float b=dot(o.xz,d.xz)+(k*o.y+slope)*d.y;
 float c=dot(o.xz,o.xz)+(k*o.y+2.*slope)*o.y-radius2;
 float disc=b*b-a*c;
 if(disc<0.)return vec2(40.,-40.);
 vec2 h=(-b+vec2(-1.,1.)*sqrt(disc))/a;
 vec2 v=(vec2(lo,hi)-o.y)/d.y;
 return vec2(max(h.x,min(v.x,v.y)),min(h.y,max(v.x,v.y)));
}
vec2 bowl(vec3 o,vec3 d,float inside){
 float r=1.-inside*.025;
 vec2 h=section(o,d,r,1.273+inside*.155,0.,-1.,0.);
 vec2 a=section(o,d,r,taper,0.,0.,shoulder);
 vec2 b=section(o,d,r+taper*shoulder*shoulder,0.,taper*shoulder,shoulder,rim);
 if(h.x>h.y)h=vec2(40.,-40.);
 if(a.x<a.y)h=vec2(min(h.x,a.x),max(h.y,a.y));
 if(b.x<b.y)h=vec2(min(h.x,b.x),max(h.y,b.y));
 return h;
}
vec3 bowlNormal(vec3 p){
 return normalize(vec3(p.x,p.y<0.?1.273*p.y:taper*min(p.y,shoulder),p.z));
}
float band(float u,float w){return soft(w*.53,w+px*.46,abs(u));}

// Lathed foot, with a rounded outer edge and a flared central boss.
vec3 stemware(vec3 o,vec3 d,vec3 bg){
 float t=-dot(o.xz,d.xz)/dot(d.xz,d.xz);
 vec3 p=o+d*t;
 if(p.y>-.735||p.y<base-.54)return bg;
 vec3 col=bg;
 float lean=max(.068,abs(d.y));
 if(p.y<base+.54){
  // The bottom is flat, the upper surface slopes gently up to the stem.
  vec3 q=o+((base-o.y)/d.y)*d;
  float r=length(q.xz);
  float az=atan(q.x,q.z);
  float h=.024+.065*sq(1.-sat(r/.757));
  float topRadius=length(q.xz+d.xz*(h/d.y));
  float normalScale=lean/length(vec2(lean,dot(normalize(q.xz),d.xz)));
  float lens=min(r,topRadius);
  float coverage=soft(-px*.4,px*.52,(lens-.767)*normalScale);
  float width=px/max(.085,normalScale);
  float azimuth=.5-.32*sin(az*2.)+.19*sin(az*6.)+.17*cos(az*10.);
  vec3 transmitted=view(uv+vec2(q.x*.029,-.009-q.z*.012));
  vec3 mirror=view(vec2(.52+sin(az*1.4)*.42,.457+cos(az*3.)*.36));
  vec3 c=mix(transmitted,mirror,.12+.166*azimuth);
  c*=.73+.27*azimuth+.037*cos(topRadius*17.);
  c+=vec3(.15,.057,.021)*smoothstep(.08,.44,r)*soft(.33,.69,r);
  c*=1.-.57*soft(.003,.028+width*.26,abs(r-.744));
  c*=1.-.45*soft(.005,.030+width*.28,abs(topRadius-.637));
  c+=white*soft(.004,.028+width*.41,abs(topRadius-.724))*(.36+.62*azimuth);
  c+=white*.64*soft(.002,.018+width*.54,abs(r-.696))*sat(.65-.69*sin(az*4.));
  c+=sun*.54*soft(.0,.052+width*.26,abs(topRadius-.52))*sat(.89-azimuth);
  c+=white*.33*soft(.007,.05,abs(topRadius-.414))*azimuth;
  c*=1.-.42*soft(.012,.046,abs(topRadius-.31));
  c+=white*soft(.0,.04+width*.22,abs(topRadius-.258))*(.72-.27*azimuth);
  c+=vec3(.31,.061,0.)*soft(.10,.31,topRadius);
  c=mix(c,transmitted,.39*soft(.27,.602,r));
  c=mix(c,vec3(.184,.085,.05)+.45*white*azimuth,soft(.0,.012,abs(lens-.762)*normalScale)*.87);
  c+=white*band((topRadius-.76)*normalScale,.005)*sat(1.19-azimuth*.89);
  c*=1.-.57*band((r-.751)*normalScale,.007)*sat(dot(q.xz,-d.xz)*1.46);
  col=mix(col,c,coverage);
 }
 if(p.y>base+.032&&p.y<-.79){
  float bottom=max(0.,p.y-base-.037);
  float top=max(0.,-.862-p.y);
  float neck=.049+.011*sq(p.y+1.54)+.188*exp(-9.8*top)+.156*exp(-12.*bottom);
  float u=length(p.xz)/neck*sign(p.x);
  float aa=clamp(px/neck,.02,.65);
  vec3 c=view(uv-vec2(.17*u,.13*(1.-u*u)));
  c=mix(c,vec3(.95,.345,.09),.66*soft(.06,.46,top));
  float z=u+.067*sin(5.*p.y)+.07*tilt.x;
  c*=.34+.55*soft(.14,.89,abs(u));
  c+=vec3(.245,.062,.011)*soft(.14,.62,abs(u-.18))*smoothstep(-2.15,-1.09,p.y);
  c=mix(c,vec3(.91,.65,.37),.23*soft(.05,.3,bottom));

  c+=white*(.79*band(z+.46,.241)+.51*band(z-.68,.162)+.22*band(z-.24,.18));
  c+=sun*.65*smoothstep(.7,.97,abs(u));
  c+=white*soft(.0,.08,bottom)*.28;
  c*=1.-.55*band(z+.839,.11);
  c=mix(c,col,.67*soft(.0,.019,bottom));
  col=mix(col,c,soft(1.-aa*.45,1.+aa*.51,abs(u)));
 }
 return col;
}
// A half wheel of orange, cut along the diameter, pressed against the inside wall.
// Intersect the two end caps, the rind and the cut plane separately.
vec4 citrus(vec3 o,vec3 d,float side,out float distanceToFruit){
 float radius=.562+.044*side;
 o-=vec3(side*(.412+.019*side),.019+.083*side+.055*drift*side,.589);
 mat2 turn=rot(side*(.322+.133*side)+.121*drift),lean=rot(.102),cut=rot(-side*(side>0.?1.015:.647));
 o.xz=turn*o.xz;d.xz=turn*d.xz;
 o.yz=lean*o.yz;d.yz=lean*d.yz;
 o.xy=cut*o.xy;d.xy=cut*d.xy;
 float a=dot(d.xy,d.xy),b=dot(o.xy,d.xy),h=b*b-a*(dot(o.xy,o.xy)-radius*radius);
 if(h<0.)return vec4(0.);
 vec2 t=(-b+vec2(-1.,1.)*sqrt(h))/a;
 vec2 caps=(vec2(.061,-.061)-o.z)/d.z;
 float halfPlane=-o.y/d.y;
 float near=max(t.x,min(caps.x,caps.y)),far=min(t.y,max(caps.x,caps.y));
 if(d.y>0.)near=max(near,halfPlane);else far=min(far,halfPlane);
 if(near>=far)return vec4(0.);
 distanceToFruit=near;
 vec3 p=o+near*d;
 float r=length(p.xy)/radius;
 vec3 c=texture(fruit,.5+rot(side*1.78)*p.xy/(radius*2.01)).rgb;
 float rough=noise(p.xy*95.+p.z*67.);
 if(near==t.x){
   c=vec3(1.,.405,.009)*(.77+.36*p.y+.18*rough)+.19*pow(rough,3.);
   c+=.27*white*band(p.z-.055,.009);
 }else if(near==halfPlane){
   c=vec3(.94,.34,.015)+rough*vec3(.1,.17,.04);
 }else{

   float f=atan(p.y,p.x)*5.+side*.57+.092*sin(r*10.);
   c*=vec3(.998,.81,.61)*(.89+.16*p.y+.18*rough);
   c+=vec3(.24,.218,.131)*band(sin(f+.038*sin(28.*r)),.055/max(.4,r))*soft(.81,.85,r);
   c+=white*.37*band(r-.882,.024);
   c+=sun*.38*soft(.0,.121,r);
   c*=1.-.24*band(r-.956,.029);
   c+=vec3(.13,.091,.023)*band(r-.884,.048);
   c+=sun*.2*pow(max(0.,rough),5.);
 }
 return vec4(c,smoothstep(0.,.012,far-near));
}

// Tapered rosemary needles, attached in opposite pairs with a helical offset.
void needle(inout vec4 sprig,inout float near,vec3 o,vec3 d,vec3 root,vec3 tip,float w,float seed){
 vec3 axis=tip-root, p=o-root,across=normalize(cross(axis,d));
 vec3 tangent=cross(d,across);
 float f=dot(tangent,p)/dot(tangent,axis);
 if(f<-.03||f>1.01)return;
 float acrossLeaf=dot(p,across)-.079*f*(1.-f)*sin(seed);
 float radius=w*sqrt(max(0.,1.-sq((f-.46)*1.855)));
 float hit=dot(f*axis-p,d);
 if(abs(acrossLeaf)>radius+px*.5||hit>near)return;
 float nx=acrossLeaf/max(.001,radius);
 vec3 dark=vec3(.041,.123,.033);
 vec3 green=mix(dark,vec3(.317,.465,.112),.15+.4*f+.24*cos(seed+nx*1.66));
 green+=sun*(.103*band(nx+.24,.169)+.24*band(nx+.78,.25)*f);
 green*=.88+.23*noise((root.xy+f*axis.xy)*113.);
 float alpha=soft(radius-px*.43,radius+px*.43,abs(acrossLeaf));
 sprig=vec4(mix(sprig.rgb,green,alpha),max(sprig.a,alpha));
 near=hit;
}
vec4 rosemary(vec3 o,vec3 d,float side,out float near){
 near=40.;
 vec4 sprig=vec4(0.);
 float spin=side*(.394+.081*side+.079*wave);
 vec3 basePt=vec3(side*.149,.114-.085*side,-.147);
 vec3 trunk=vec3(spin,1.072,-.115*side);
 needle(sprig,near,o,d,basePt,basePt+trunk*1.035,.023,.5);
 for(int i=0;i<18;i++){
  float a=float(i);
  float f=.111+.049*a, phase=a*2.40+side*1.534;
  vec3 p=basePt+trunk*f;
  float h=.216+.169*hash(vec2(a,side))-.046*f;
  vec3 dir=vec3(spin*h+cos(phase)*(.226+.087*sin(phase)),h,sin(phase)*.209);
  needle(sprig,near,o,d,p,p+dir,.016+.015*abs(cos(phase)),phase*1.3);
 }
 return sprig;
}

// Rounded ice in object space. Intersect the bounding box, then march just
// the fillet. Surface normals are transformed back into the glass frame.
void ice(inout vec3 col,inout float depth,vec3 o,vec3 d,vec3 center,float w,float angle,vec3 up,float level){
 o-=center;
 vec3 incoming=d;
 mat2 xy=rot(angle),xz=rot(.77*angle),yz=rot(.41+angle*.29);
 float h=dot(o+center,up)-level,dy=dot(d,up);
 o.xy=xy*o.xy;d.xy=xy*d.xy;o.xz=xz*o.xz;d.xz=xz*d.xz;o.yz=yz*o.yz;d.yz=yz*d.yz;
 vec3 a=(-vec3(w)-o)/d,b=(vec3(w)-o)/d;
 vec3 t1=min(a,b),t2=max(a,b);
 float t=max(max(t1.x,t1.y),t1.z),end=min(t2.x,min(t2.y,t2.z));
 if(t>=end||t>depth||t<0.)return;
 vec3 p=(o+t*d)/w;
 for(int j=0;j<4;j++){
   float delta=length(max(abs(p)-.74,vec3(0.)))-.26;
   if(delta<.003)break;
   t+=delta*w;
   p+=d*delta;
 }
 if(t>=end || t>depth || length(max(abs(p)-.74,vec3(0.)))>.276)return;
 vec2 domain=p.xy+.55*p.z;
 vec2 rough=textureLod(ripples,domain*.074,1.3).rg-.5;
 vec3 n=normalize(sign(p)*max(abs(p)-.74,vec3(0.))+.022*sin(5.*p.zxy+1.6*p)+.074*rough.xyx);
 n.yz=n.yz*yz;n.xz=n.xz*xz;n.xy=n.xy*xy;
 vec3 r=reflect(incoming,n);
 float fresnel=pow(1.-sat(abs(dot(n,incoming))),3.);
 float clear=smoothstep(-.085,.032,h+t*dy);
 float thickness=(end-t)/w;
 vec3 env=sky(r);
 vec2 st=.5+.289*domain+.136*r.xy;
 vec3 inner=textureLod(liqueur,clamp(st,.012,.987),1.32).rgb;
 vec3 c=mix(col,inner,.34)*vec3(1.,.838,.71);
 vec3 scenery=view(uv+.27*refract(incoming,n,.76).xy);
 vec3 cold=mix(scenery,vec3(.475,.615,.717),.529)+.21*inner;
 c=mix(c,cold,.79*clear);
 c*=.68+.26*noise(p.xz*2.5+p.y)+.09*rough.y;
 c+=env*(.084+.127*clear+.45*fresnel);
 c+=sun*.56*pow(sat(dot(r,normalize(vec3(-.48,.69,.41)))),19.);
 c+=white*.41*pow(sat(1.-thickness*.43),6.);
 float fracture=noise(7.*domain+rough*.23)+.152*noise(24.*p.xz);
 c+=white*(.21*band(fracture-.49,.022)+.41*smoothstep(.78,1.12,fracture))*sat(1.2-.21*thickness);
 c*=1.-.19*band(fracture-.43,.048);
 col=mix(col,c,.55+.43*clear);
 depth=t;
}
// Carbonation follows gravity. The finer droplets stay attached to the glass wall.
float bead(vec2 p,float seed,float density,float radius,out float shade){
 vec2 cell=floor(p);
 float rnd=hash(cell+seed);
 vec2 q=fract(p)-.17-.66*vec2(hash(cell+1.),hash(cell+9.));
 vec2 v=q/(radius*(.35+.65*rnd));
 float k=length(v);
 shade=soft(.67,1.08,k)*step(density,rnd);
 return step(density,rnd)*(.49*band(k-.85,.24)*(.55-.34*v.y)+.94*soft(.13,.59,length(v-vec2(-.3,.38))));
}
vec3 bubbles(vec3 c,vec2 p,float side,float cover){
 float shadow,dark,shade;
 vec2 f=p+vec2(.013*sin(1.8*seconds+9.*p.y),-seconds*.136);
 float foam=bead(f*4.68,side,.54,.173,shadow)+bead((p-vec2(0.,seconds*.233))*9.,2.08,.65,.155,dark);
 float drops=bead(p*15.2,side*1.51,.89,.13,shade);
 c*=1.-.37*shade-.23*(shadow+dark)*cover;
 return c+white*(.33*drops+.54*foam*cover);
}

// Optical path through the liqueur. The absorption length and the refracted
// direction change as the camera orbits and the glass tilts.
vec3 contents(vec3 p,vec3 dir,vec3 normal,float len,float side,bool surface){
 vec3 q=p+dir*(len*.46);
 vec2 st=vec2(.5,.51)+vec2(.477,.532)*q.xy;
 st.x+=.083*side+.043*sin(3.76*q.y+.73*side);
 st.x=side>0.?st.x:1.-st.x;
 st.y+=side*.113+.041*wave+side*.11*q.x;
 st+=.079*drift*vec2(q.y,-q.x);
 vec3 scattering=texture(liqueur,clamp(st,vec2(.008),vec2(.992))).rgb;
 vec3 through=view(uv+dir.xy*.206+normal.xy*.19);
 vec3 absorption=exp(-vec3(.194,1.85,6.03)*max(.0,len));
 vec3 trans=absorption*(vec3(.94,.38,.26)+through*.58);
 float focus=pow(sat(1.-abs(q.x+.44)),4.);
 float rimLight=pow(sat(1.-abs(length(q.xy)-.82)),8.);
 vec3 color=mix(trans,scattering*vec3(1.04,.991,.853),.673);
 color+=vec3(.064,.155,.021)*focus+vec3(.18,.134,.02)*rimLight;
 color*=.638+.367*smoothstep(-.83,-.22,p.y);
 color+=sun*.46*pow(sat(1.-abs(len-.13)),14.);
 if(surface){
  vec2 facet=textureLod(ripples,p.xz*.34+vec2(seconds*.12,seconds*.053),1.5).rg-.5;
  float caustic=smoothstep(.12,.41,facet.y+.48*facet.x);
  color=mix(color,vec3(1.,.55,.074),.28);
  color+=sun*(.55*caustic+.15*pow(abs(sin(p.x*11.+p.z*18.+seconds*.62)),23.));
 }
 return color;
}

vec3 renderGlass(vec3 o,vec3 d,float side,vec3 bg){
 // The two stems have different pickup and landing times. The angle follows
 // the lift, so the lower lip of the foot never swings through the table.
 float delay=side<0.?0.:.147;
 float carry=smoothstep(.04+delay,1.06+delay,cue)*soft(2.18+delay,3.24+delay,cue);
 float arc=carry*(1.-carry);
 float rock=.016*wave*carry;
 float angle=side*(.154*carry+.117*toast+rock+.031*drift*carry)-.043*tilt.x*lift*(1.-rise);
 float extent=sqrt(sq(cos(angle))+sq(sin(angle))/taper);
 float gap=.191+.017*side;
 float centerX=side*(extent-.0038*toast+gap*(1.-toast)+arc*.29)+.048*tilt.x*(1.-rise);
 float plane=-1.927;
 float aboveTable=.24*carry+.065*side*arc+.081*lift*(1.-rise);
 float centerY=plane-base*cos(angle)+.766*abs(sin(angle))+aboveTable;
 float zOffset=(-.199*side)*(1.-toast)+side*arc*.26;
 vec3 center=vec3(centerX,centerY,zOffset);
 vec3 foot=center+vec3(-base*sin(angle),base*cos(angle),0.);
 vec3 floorPoint=o+d*((plane-o.y)/d.y)-foot;
 vec2 q=floorPoint.xz;
 float r=length(q);
 float touch=exp(-8.2*aboveTable);
 float contact=soft(.70,.806+aboveTable,r);
 float shade=soft(.0,1.16,length((q-vec2(.22,.065))*vec2(.77,.94)));
 vec2 pool=rot(-.34)*(q-vec2(.63,.24));
 float halo=length(pool*vec2(.86,1.35));
 float tail=soft(.0,1.16,length(pool*vec2(.51,1.1)));
 float floorMask=smoothstep(.0,.19,abs(o.x))*soft(2.86,3.2,abs(o.x));
 float sunspot=soft(.08,1.11,halo)*floorMask;
 bg*=1.-(.41*shade+touch*(.43*contact+.21*band(r-.748,.055))+.13*tail)*(1.-.52*carry)*floorMask;
 bg*=mix(vec3(1.),vec3(1.,.75,.54),sunspot);
 bg+=vec3(.265,.093,.003)*sunspot+sun*.24*band(halo-.65,.075)*tail*floorMask;
 bg+=sun*(.53*band(r-.699,.028)+.38*band(r-.806,.023))*touch*sat(.52+q.x*.6);
 o-=center;
 mat2 spin=rot(-angle);
 o.xy=spin*o.xy;d.xy=spin*d.xy;
 if(abs(d.y)<.00001)d.y=.00001;
 float closest=-dot(o,d);
 vec3 sp=o+d*closest;
 if(sp.y<-.49)bg=stemware(o,d,bg);
 if(sp.y< -1.15||sp.y>1.97||abs(sp.x)>1.48)return bg;
 vec2 hit=bowl(o,d,0.);
 float tp=(rim-o.y)/d.y;
 vec3 rimPt=o+tp*d;
 float rimR=length(rimPt.xz);
 float herbT=40.;
 vec4 herb=vec4(0.);
 if(sp.y>-.05&&sp.y<1.955&&abs(sp.x)<1.42)herb=rosemary(o,d,side,herbT);
 if(hit.y<hit.x){
   bg=mix(bg,herb.rgb,herb.a);
   return bg;
 }
 vec3 front=o+hit.x*d,rear=o+hit.y*d;
 bool opening=abs(front.y-rim)<.00001;
 vec3 n=bowlNormal(front),backN=bowlNormal(rear);
 float facing=sat(abs(dot(n,d))),fresnel=.035+.965*pow(1.-facing,5.);
 vec3 refl=sky(reflect(d,n)),backRefl=sky(reflect(d,-backN));
 vec3 col=view(uv-.014*n.xy+.015*backN.xy);
 col=col*vec3(.968,.955,.94)+backRefl*.105;
 float shake=side*wave*(1.+.09*side)+.06*landing;
 vec3 up=normalize(vec3(sin(angle)+.175*shake,cos(angle),.017*sin(seconds*2.+side)+shake*.057));
 vec2 flow=textureLod(ripples,front.xz*.31+vec2(seconds*.07,seconds*.049),1.52).rg-.5;
 float level=.559+.024*side+.055*shake*(sq(front.x)-.28)*side+.006*sin(seconds*2.03+side)+(.003+.037*abs(wave))*sin(front.x*8.+seconds*3.)+.005*cos(front.z*10.+seconds*1.7)
     +(.009+.043*abs(wave))*flow.x+.041*landing;
 vec3 glassDir=opening?d:refract(d,n,.66);
 vec2 inside=bowl(front,glassDir,1.);
 vec3 entry=front+max(inside.x,0.)*glassDir;
 if(opening)entry=front;
 float above=dot(entry,up)-level;
 bool wet=above<0.;
 vec3 path=(opening||!wet)?d:refract(d,n,.753);
 vec2 liquidHit=bowl(entry,path,1.);
 float exitT=max(.0,liquidHit.y);
 float rate=dot(path,up);
 float start=0.,finish=exitT;
 bool surface=false;
 if(!wet){
   if(rate<-.0001){
    start=-above/rate;
    surface=start<finish;
   }else start=40.;
 }else if(rate>0.)finish=min(finish,-above/rate);
 float liquid=finish-start;
 float depth=30.;
 bool interior=inside.x<=inside.y;
 if(interior){
  if(liquid>0.){
   vec3 q=entry+path*start;
   vec3 drink=contents(q,path,n,liquid,side,surface);
   col=mix(col,drink,smoothstep(0.,.064,liquid));
  }
  vec3 ray=normalize(mix(d,path,.685));
  vec3 origin=entry-ray*.19;
  if(herb.a>0.){
   float sub=dot(o+herbT*d,up)-level;
   col=mix(col,herb.rgb*mix(vec3(1.2,.63,.22),white,smoothstep(-.13,.04,sub)),herb.a*smoothstep(-.28,.02,sub)*.995);
   if(sub>0.)depth=herbT-hit.x+.19;
  }
  if(sp.y>-.28){
   float twist=.048*sin(1.4*seconds+side)+.334*drift*side;
   float bob=.017*sin(seconds*1.48+side)+.112*side*drift;
   ice(col,depth,origin,ray,vec3(.286*side+.061*drift,.567+bob,-.262),.201,1.74*side-.28+twist,up,level);
   ice(col,depth,origin,ray,vec3(-.242*side+.093*drift,.553-bob,-.214),.253,-1.16*side+twist,up,level);
   ice(col,depth,origin,ray,vec3(-.443*side,.316+bob,.34),.262,1.17*side-twist,up,level);
   ice(col,depth,origin,ray,vec3(-.148*side-.071*drift,.511+bob,.387),.249,(side<0.?-.39:.947)+twist,up,level);
  }
  float td=40.;
  vec4 slice=citrus(origin,ray,side,td);
  if(slice.a>0.&&td<depth&&td>0.&&td<exitT+.19){
    col=mix(col,slice.rgb*vec3(1.075,.984,.92)+vec3(.12,.021,.0),slice.a*exp(-.19*max(0.,td-.21)));
  }
  if(!opening){
   col=bubbles(col,vec2(atan(n.x,n.z),front.y),side,smoothstep(.0,.1,liquid));
   col*=1.-.36*band(above-.001,.016);
   col+=sun*.54*band(above+.013,.009)+white*.39*band(above-.016,.005);
  }
 }else{
   col=mix(col,view(uv-.043*n.xy)*.44+refl*.21,.74);
 }
 if(!opening){
   float u=atan(n.x,n.z)-yaw*.75+angle*.17+.024*sin(front.y*2.);

   float h=front.y;
   float strip=.65*band(u+.85,.047)*smoothstep(-.39,.48,h)
     +.67*band(u+.936,.012)*smoothstep(-.61,.66,h)
     +.76*band(u-1.162,.030)*soft(.11,.58,abs(h-.14))
     +.45*band(u-1.018,.016)*smoothstep(.1,.75,h);
   col=mix(col,refl,fresnel*.79);
   col*=1.-.31*band(u+.72,.043)*smoothstep(.0,.81,h);
   col=mix(col,white,strip);
   col+=vec3(.96,.86,.72)*.46*band(facing-.176,.069)*sat(.57+.5*cos(6.*h+u));
   col*=1.-.25*band(facing-.263,.047);
   col+=sun*.92*pow(max(0.,dot(n,normalize(vec3(-.58,.215,.791)))),620.);
   col+=.119*white*band(u+.72,.23)*smoothstep(-.28,.97,h);
   // Blender's droplet atlas carries premultiplied tangent normals and coverage.
   // Tiny caps invert the background and reflect the window on the opposite side.
   vec2 dewUV=vec2(.5+atan(n.x,n.z)*.226,.476+h*.482);
   if(side>0.)dewUV=vec2(1.-dewUV.x,dewUV.y+.047);
   vec3 cap=textureLod(dew,dewUV,max(.0,log2(px*325./max(.3,facing)))).rgb;
   float coverage=cap.b*soft(.52,1.,h)*smoothstep(-.85,-.54,h);
   if(coverage>.012){
     vec2 slope=(cap.rg/max(.001,cap.b)-.5)*2.;
     slope.x*=side>0.?-1.:1.;
     vec3 tangent=normalize(vec3(n.z,0.,-n.x));
     vec3 drop=normalize(n*sqrt(max(.03,1.-dot(slope,slope)))+tangent*slope.x+cross(n,tangent)*slope.y);
     vec3 spec=reflect(d,drop);
     vec3 scene=view(uv-.12*slope);
     vec3 lens=mix(scene,textureLod(liqueur,clamp(.5+.38*front.xy-.22*slope,.012,.988),1.1).rgb,smoothstep(.0,.1,liquid));
     vec3 beadColor=mix(col,lens,.48)*(.7-.42*slope.y);
     beadColor+=sky(spec)*(.15+.53*pow(1.-sat(dot(-d,drop)),4.));
     beadColor+=white*(1.5*pow(sat(dot(spec,normalize(vec3(-.7,.61,.39)))),12.)+.64*smoothstep(.28,.84,-slope.y));
     col=mix(col,beadColor,sat(coverage*1.38));
   }
   if(!interior){
    vec3 glint=view(uv-.025*n.xy)*.58+refl*.24;
    col=mix(col,glint,.45+.35*sat(sin(5.*u)));
    col+=white*.35*band(facing-.12,.038);
   }
   // The clear solid bottom and the thin side wall catch the table's warm light.
   float under=smoothstep(.19,.998,-n.y);
   float depthInGlass=sq(facing)*.5*(1.+under*.177);
   float gauge=.018+.055*under*under;
   float chi=depthInGlass/gauge;
   float causticEdge=.54+.22*sin(u*6.+.41)+.14*sin(h*7.-u);
   vec3 shell=mix(view(uv-n.xy*.087),sky(reflect(d,n)),.41);
   shell=mix(shell,vec3(.81,.273,.073),.18+.24*under);
   shell*=.56+.35*causticEdge;
   shell+=white*(.341*band(chi-.55,.34)+.18*band(chi-.277,.182))*causticEdge;
   shell+=sun*band(chi-.91,.123)*.57;
   shell+=white*.52*band(chi-.15,.164)*sat(.66+.51*sin(u*8.));
   shell*=1.-.33*band(chi-.756,.124);
   shell=mix(shell,vec3(.76,.229,.064),.52*under*soft(.02,.214,abs(front.x)));
   col=mix(col,shell,soft(gauge*.94,gauge+px*.46,depthInGlass)*smoothstep(.18,.43,rim-h));
   col+=vec3(.35,.177,.038)*band(chi-1.146,.131)*under;
   // Partial coverage of the silhouette at sub-pixel distances.
   col=mix(bg,col,smoothstep(-.37*px,.59*px,depthInGlass));
 }
 if(rimR<1.05){
  float az=atan(rimPt.x,rimPt.z);
  float foreshorten=abs(d.y)/length(vec2(d.y,dot(normalize(rimPt.xz),d.xz)));
  float dist=(rimR-lipRadius)*foreshorten;
  float mask=soft(.0,.012+px*.52,abs(dist+.004));
  float glint=.5+.29*sin(az*5.)+.17*cos(az*13.);
  vec3 edge=mix(vec3(.24,.11,.046),white,glint);
  float behind=(herb.a>0.&&tp>herbT)?1.-herb.a:1.;
  col=mix(col,edge,mask*behind);
  col+=white*band(dist+.002,.004)*(.30+.35*glint)*behind;
 }
 return col;
}
void main(){
 uv=gl_FragCoord.xy/size;
 // Dolly in, ease into a short slow-motion shot, then glide back.
 push=smoothstep(.075,1.52,cue)*soft(1.91,3.57,cue);
 float lag=max(cue-1.246,0.);
 float setDown=max(cue-3.21,0.);
 landing=sin(19.*setDown)*exp(-4.6*setDown);
 drift=.82*sin(8.83*lag)*exp(-1.59*lag)+.33*landing-.32*sin(5.1*cue)*push*soft(.94,1.28,cue);
 rise=smoothstep(0.,.91,cue)*soft(2.41,3.53,cue);
 impact=exp(-sq((cue-1.267)/.091));
 yaw=tilt.x*.221*(1.-rise)+.123*push*sin((cue-1.242)*1.94);
 float aspect=size.x/size.y;
 float pitch=.145+tilt.y*.042*(1.-rise)-.069*push;
 float restingScale=aspect<.84?min(.601,aspect*.815):min(.679,aspect*.65);
 float anchor=(aspect<.84?.251:.234)+.433*restingScale;
 magnify=mix(restingScale,min(1.33,aspect*(aspect<.84?1.27:1.01)),push);
 px=height/(size.y*magnify);
 vec2 p=(uv-vec2(.5,mix(anchor,.552,push)))*vec2(aspect,1.)*height/magnify;
 p.y+=push*.877;
 vec3 bg=view(uv);
 vec3 o=vec3(p.x,p.y*cos(pitch),-p.y*sin(pitch));
 vec3 d=normalize(o+vec3(0.,-sin(pitch),-cos(pitch))*26.);
 o.xz=rot(yaw)*o.xz;d.xz=rot(yaw)*d.xz;
 float mid=.048*tilt.x*(1.-rise);
 if(abs(p.x)<3.24)bg=renderGlass(o,d,sign(p.x-mid),bg);
 // A glancing reflection flares for a few frames when the bowls touch.
 vec2 contact=p-vec2(.0,.874);
 float flare=exp(-length(contact)*9.)+.42*exp(-length(contact*vec2(1.46,110.)));
 bg+=impact*vec3(1.,.782,.496)*flare;
 float vig=dot(uv-.5,uv-.5);
 bg=(bg-.42)*1.062+.417;
 bg*=1.-.31*vig;
 bg+=vec3(-.035,.008,.042)*soft(.0,.44,bg.r);
 pixel=vec4(bg,1.);
}
`;
