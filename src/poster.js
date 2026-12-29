// The title art shares the fitting room's camera. Work in projected model
// units so the backlight and the tips of the wings line up on any screen.
export const poster=`
uniform sampler2D brush;
uniform vec3 framing;
float hash(vec2 id){return texture2D(brush,(id+.5)/256.,-9.).b;}
float trace(float d,float w){
  return 1.-smoothstep(w,w+max(.001,fwidth(d)),abs(d));
}
vec3 towers(vec3 sky,vec2 p,float layer){
  float column=p.x*(6.+layer*2.)+layer*23.;
  float id=floor(column);
  vec2 dice=vec2(hash(vec2(id,32.)),hash(vec2(id,117.)));
  float x=fract(column)-.5;
  float y=p.y+1.38+layer*.15;
  float height=.08+.47*dice.x*dice.y+.14*dice.y;
  float ledge=height-.044*step(.27,abs(x))-.14*step(.42,abs(x));
  float spire=.14*step(abs(x),.035)*step(.6,dice.y);
  float silhouette=smoothstep(-.006,.006,ledge+spire-y);
  vec3 building=mix(vec3(.046,.019,.178),vec3(.007,.006,.048),layer);
  float division=smoothstep(.08,.11,x);
  vec3 neon=mix(vec3(.87,.058,.38),vec3(.056,.37,1.),dice.x);
  building+=neon*(division*.061+.07*trace(y-ledge,.004));
  vec2 grid=vec2(column*6.,y*30.);
  float lights=step(.63,hash(floor(grid)))*step(.12,fract(grid.x))*step(.51,fract(grid.y));
  building+=lights*neon*(.04+.38*pow(dice.y,6.))*step(y,height-.08);
  building+=neon*.5*step(.88,dice.x)*trace(x+.21,.017);
  return mix(sky,building,silhouette*smoothstep(-1.73,-1.1,p.y));
}
vec3 coverArt(vec2 uv,float aspect){
  vec2 p=(uv-framing.xy)*vec2(aspect,1.)*framing.z;
  vec2 q=mat2(.978,-.208,.208,.978)*p;
  vec3 pink=vec3(1.,.014,.35),cyan=vec3(.02,.6,1.),iris=vec3(.26,.034,.83);
  vec2 pt=p+vec2(.165,-.33);
  float r=length(pt);
  vec2 dir=pt/max(.001,r);
  vec2 haze=texture2D(brush,vec2(q.x*.23,q.y*.99)*.67).rg;
  float beam=texture2D(brush,dir*.32).g;
  vec3 sky=mix(vec3(.006,.003,.032),vec3(.05,.027,.28),exp(-.33*dot(p,p)));
  sky+=mix(iris,pink,.34+.32*sin(q.x*2.))*exp(-2.3*abs(q.y+.7))*(.74+.67*haze.x);
  sky+=vec3(.072,.053,.22)*smoothstep(.39,.83,haze.x)*smoothstep(.22,.65,haze.y);
  // Cool and warm spotlights cut across the haze in opposite directions.
  float d=q.x-.72*q.y;
  sky+=cyan*.25*smoothstep(.17,.68,haze.g)*exp(-abs(d-1.61)*3.4)*smoothstep(1.45,1.56,d);
  sky+=iris*.18*exp(-abs(d+1.22)*2.7)*smoothstep(1.12,1.22,-d);
  sky+=pink*.22*exp(-abs(q.x+.53*q.y+.99)*4.3);
  sky=towers(sky,q,0.);
  sky=towers(sky,q,1.);
  // Shattered eclipse, with narrow cutouts around its gold inner rim.
  float phase=atan(pt.y,pt.x);
  float disk=1.-smoothstep(.806,.82,r);
  vec3 rim=mix(vec3(1.,.114,.34),vec3(.5,.14,1.),.48+.5*cos(phase*2.));
  sky=mix(sky,vec3(.084,.02,.26)+rim*pow(min(1.,r),4.),disk*.78);
  sky+=rim*(.52*exp(-9.*abs(r-.81))+beam*.27*exp(-1.25*r));
  sky+=vec3(1.,.5,.26)*trace(r-.804,.003)*step(.21,fract(phase*1.91));
  sky+=rim*.69*trace(r-.88,.002)*step(.67,fract(phase*2.864));
  sky+=vec3(1.,.82,.94)*exp(-1.9*r*r)*(.65+.67*beam);
  sky+=cyan*exp(-2.42*length(p-vec2(.99,-.54)))*.79;
  // Speed lines echo the angle of the city without obscuring the face.
  vec2 lines=vec2(q.x*.42,q.y*23.);
  vec2 lineId=floor(lines);
  float spark=hash(lineId);
  float slice=smoothstep(.80,.995,spark)*smoothstep(1.,1.6,r);
  float ray=smoothstep(.0,.44,.5-abs(fract(lines.x)-.5))*
    (1.-smoothstep(.016,.025+fwidth(lines.y),abs(fract(lines.y)-.5)));
  ray*=.76;
  sky+=mix(cyan,pink,hash(lineId+3.))*slice*ray;
  float path=q.y+1.13-.23*q.x*q.x;
  float arc=trace(path,.004)+trace(path+.074,.0015)*.6+.48*exp(-15.*abs(path));
  sky+=mix(pink,cyan,smoothstep(.05,1.65,q.x))*arc*exp(-.48*q.x*q.x);
  vec2 field=p*4.5;
  float seed=hash(floor(field));
  vec2 star=abs(fract(field)-.5+.55*(fract(vec2(23.,53.)*seed)-.5));
  float glint=exp(-12.*length(star)-110.*min(star.x,star.y));
  float flare=glint*2.7+.23*exp(-75.*dot(star,star));
  sky+=mix(vec3(1.,.58,.17),vec3(.61,.85,1.),seed)*flare*smoothstep(.55,1.,seed)*smoothstep(.78,1.25,r);
  return sky*(.22+.78*smoothstep(-2.3,-.9,q.y));
}`
