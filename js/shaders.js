// All GLSL for Xmas Sphere. Built on Dreamsphere's raymarcher: rays start at each
// eye (cameraPosition), so depth is right in stereo.

export const worldVert = /* glsl */`
  varying vec3 vWorld;
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

export const worldFrag = /* glsl */`
  precision highp float;
  uniform float uMad, uIsPortal, uPortalR;
  uniform vec3 uPortalPos, uPortalN;
  uniform float uTime, uIntensity, uHue, uKickAge, uPulse, uBubble, uFlash, uMelt, uCorridor, uPathOn, uWaveAge, uSkyMix, uInvert, uCollapse, uShadows, uRefl, uScale, uFar, uFog, uPathAmp, uPathBob, uPathLift, uChamber;
  uniform vec3 uWaveOrigin, uKAxis, uDescent;
  uniform vec4 uDna;
  uniform int uSky, uSky2, uFold, uSteps, uCollapseKind;
  // each world gets its own compiled copy of this shader, so only its own code is in it
  #ifndef WORLD
  #define WORLD 0
  #endif
  #define uW WORLD
  varying vec3 vWorld;
  #define TAU 6.2831853
  #define PI 3.14159265

  // what the last sdWorld() call found: part id and a few numbers, plus local coordinates
  vec4 gInf; vec3 gLoc; vec3 gLoc2; float gShell;

  mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  vec3 rainbow(float t){ return 0.5 + 0.5*cos(TAU*(t + vec3(0.0, 0.33, 0.67))); }
  // Christmas palette: red, gold, green, ice, snow white, candy pink, around the loop
  vec3 xpal(float t){
    t = fract(t)*6.0; float i = floor(t), f = smoothstep(0.0, 1.0, fract(t));
    vec3 c0 = vec3(0.88, 0.07, 0.11), c1 = vec3(1.0, 0.72, 0.2), c2 = vec3(0.07, 0.6, 0.27),
         c3 = vec3(0.5, 0.82, 1.0), c4 = vec3(1.0, 0.96, 0.92), c5 = vec3(0.97, 0.28, 0.6);
    vec3 a = i < 0.5 ? c0 : i < 1.5 ? c1 : i < 2.5 ? c2 : i < 3.5 ? c3 : i < 4.5 ? c4 : c5;
    vec3 b = i < 0.5 ? c1 : i < 1.5 ? c2 : i < 2.5 ? c3 : i < 3.5 ? c4 : i < 4.5 ? c5 : c0;
    return mix(a, b, f);
  }
  vec3 dpal(float t){ return xpal(t + uDna.y*0.09); }
  float kick(){ return exp(-uKickAge*6.0) * uPulse; }
  float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
  float noise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i),             hash(i+vec3(1,0,0)), f.x),
                   mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
                   mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a*noise(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= 0.5; } return v; }

  float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
  float sdCapsule(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - r; }
  float sdTaper(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - mix(r1, r2, h); }
  float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
  float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5*(b - a)/k, 0.0, 1.0); return mix(b, a, h) - k*h*(1.0 - h); }

  // Must match pathXY() in main.js. uDescent = (slope, zRef, yOffset): the chimney dives downward.
  vec2 pathXY(float z){ return vec2((sin(z*0.031)*9.0 + sin(z*0.011)*14.0)*uPathAmp, sin(z*0.023)*3.5*uPathBob + 1.6 + uPathLift + uDescent.z + uDescent.x*(z - uDescent.y)); }

  // ------------------------------- skies -------------------------------
  // the reindeer constellation: 16 lines of stars (x right, y up, in a unit box)
  const vec4 SEG[16] = vec4[16](
    vec4(0.97,0.70, 0.86,0.72), vec4(0.86,0.72, 0.83,0.80), vec4(0.83,0.80, 0.76,0.98), vec4(0.83,0.80, 0.91,0.97),
    vec4(0.80,0.88, 0.71,0.90), vec4(0.86,0.72, 0.74,0.58), vec4(0.74,0.58, 0.66,0.52), vec4(0.66,0.52, 0.26,0.54),
    vec4(0.26,0.54, 0.15,0.63), vec4(0.66,0.52, 0.68,0.40), vec4(0.68,0.40, 0.28,0.40), vec4(0.28,0.40, 0.26,0.54),
    vec4(0.68,0.40, 0.78,0.24), vec4(0.78,0.24, 0.91,0.18), vec4(0.28,0.40, 0.18,0.26), vec4(0.18,0.26, 0.05,0.20));
  vec2 gallop(vec2 v, float ph){ return v.y < 0.3 ? v + 0.045*vec2(sin(uTime*2.6 + ph + v.x*4.0), cos(uTime*2.6 + ph + v.x*4.0)) : v; }
  vec3 deer(vec3 d, vec3 c, float sz, float ph){
    float k = dot(d, c); if(k < 0.9) return vec3(0.0);
    vec3 r = normalize(cross(c, vec3(0.0, 1.0, 0.0))), u = cross(r, c);
    vec2 uv = vec2(dot(d, r), dot(d, u))/k/sz + 0.5;
    if(uv.x < -0.1 || uv.x > 1.1 || uv.y < -0.1 || uv.y > 1.1) return vec3(0.0);
    float line = 1e3, star = 1e3;
    for(int i=0;i<16;i++){
      vec4 s = SEG[i]; vec2 a = gallop(s.xy, ph), b = gallop(s.zw, ph);
      vec2 pa = uv - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0);
      line = min(line, length(pa - ba*h)); star = min(star, min(length(pa), length(uv - b)));
    }
    float tw = 0.75 + 0.25*sin(uTime*3.0 + ph*7.0);
    vec3 col = vec3(0.55, 0.7, 1.0)*exp(-line*line/0.00003)*0.22 + vec3(0.9, 0.95, 1.0)*exp(-star*star/0.00008)*1.6*tw;
    float nose = length(uv - vec2(0.97, 0.70));
    col += vec3(1.0, 0.08, 0.05)*exp(-nose*nose/0.0004)*(2.2 + 1.2*sin(uTime*4.0 + ph));
    return col;
  }
  vec3 skyNight(vec3 d){
    float up = d.y;
    vec3 col = mix(vec3(0.03, 0.04, 0.1), vec3(0.004, 0.006, 0.025), smoothstep(-0.1, 0.7, up));
    col += vec3(0.1, 0.12, 0.25)*exp(-abs(up)*9.0);
    if(up > 0.0){
      vec2 q = d.xz/(up + 0.2);
      float a = fbm(vec3(q*0.55, uTime*0.03));
      float bx = q.y*0.35 + sin(q.x*0.45 + uTime*0.05)*0.9 + a*1.6 - 1.0; float band = exp(-bx*bx*2.5);
      col += mix(vec3(0.1, 0.95, 0.45), vec3(0.95, 0.15, 0.35), smoothstep(0.35, 0.8, a))*band*0.32*smoothstep(0.0, 0.35, up);
    }
    vec3 sd = d*230.0; vec3 id = floor(sd); float h = hash(id);
    col += vec3(1.0, 0.97, 0.9)*smoothstep(0.7, 0.0, length(fract(sd) - 0.5))*step(0.986, h)*(0.6 + 0.4*sin(uTime*3.0 + h*60.0))*smoothstep(-0.05, 0.12, up);
    col += deer(d, normalize(vec3(-0.65, 0.42, -0.65)), 0.42, 0.0);
    col += deer(d, normalize(vec3(0.7, 0.55, -0.45)), 0.36, 2.0);
    col += deer(d, normalize(vec3(0.15, 0.62, 0.77)), 0.5, 4.0);
    col += deer(d, normalize(vec3(-0.5, 0.75, 0.3)), 0.3, 1.0);
    return col;
  }
  // a peppermint swirl around your direction of travel
  vec3 skyCandy(vec3 d){
    float a = atan(d.y, d.x);
    float lr = log(acos(clamp(-d.z, -1.0, 1.0)) + 0.05);
    float s = sin(a*3.0 + lr*7.0 - uTime*0.9);
    float s2 = sin(a*8.0 - lr*3.0 + uTime*0.35);
    vec3 c = mix(vec3(0.95, 0.93, 0.9), vec3(0.85, 0.04, 0.1), smoothstep(-0.12, 0.12, s));
    c = mix(c, vec3(0.2, 0.8, 0.55), smoothstep(0.88, 0.97, s2)*0.75);
    return c*(0.3 + 0.25*smoothstep(-1.0, 1.0, s*s2)) + dpal(uHue + lr*0.1)*0.05;
  }
  // a giant six-fold snowflake kaleidoscope
  vec3 skyFlake(vec3 d){
    float t = uTime;
    float a = atan(d.z, d.x) + t*0.025;
    float r = acos(clamp(d.y, -1.0, 1.0));
    float seg = TAU/6.0;
    a = abs(mod(a, seg) - seg*0.5);
    vec2 q = vec2(cos(a), sin(a))*r*(0.9 - 0.05*kick());
    float acc = 0.0;
    vec2 k = vec2(0.82 + 0.06*sin(t*0.06), 0.58 + 0.05*cos(t*0.047));
    for(int i=0;i<7;i++){ q = abs(q)/max(dot(q, q), 1e-3) - k; acc += exp(-abs(length(q) - 1.0)*4.0); }
    acc = clamp(acc*0.3, 0.0, 1.6);
    vec3 ice = mix(vec3(0.06, 0.12, 0.3), vec3(0.6, 0.85, 1.0), smoothstep(0.1, 0.9, acc));
    return mix(ice, vec3(1.0, 0.85, 0.5), smoothstep(1.0, 1.5, acc))*smoothstep(0.0, 1.2, acc)*1.1 + dpal(uHue + acc*0.3)*0.05;
  }
  // fire roaring in the hearth
  vec3 skyEmber(vec3 d){
    vec3 q = d*2.5;
    float n = fbm(q + vec3(0.0, -uTime*0.4, 0.0));
    float n2 = fbm(q*2.0 + n*2.0 + vec3(0.0, -uTime*0.7, 0.0));
    float h = n2*n2*1.6;
    vec3 c = mix(vec3(0.25, 0.02, 0.01), vec3(1.0, 0.45, 0.08), smoothstep(0.15, 0.6, h));
    c = mix(c, vec3(1.0, 0.9, 0.55), smoothstep(0.6, 1.0, h));
    vec3 sd = d*120.0 + vec3(0.0, -uTime*3.0, 0.0);
    float sp = step(0.992, hash(floor(sd)))*smoothstep(0.5, 0.0, length(fract(sd) - 0.5));
    return c*(0.35 + 0.65*h) + vec3(1.0, 0.6, 0.2)*sp*2.0;
  }
  // curtains of tinsel aurora
  vec3 skyTinsel(vec3 d){
    float a = atan(d.z, d.x);
    float w = fbm(vec3(a*2.0, d.y*1.5, uTime*0.05));
    float streak = noise(vec3(a*60.0 + w*20.0, d.y*3.0 - uTime*0.3, 1.0));
    float curtain = smoothstep(0.1, 0.9, w)*smoothstep(-0.4, 0.4, d.y + w - 0.5);
    vec3 c = mix(vec3(0.0, 0.02, 0.03), dpal(uHue + w*0.8 + 0.1)*0.9, curtain);
    return c*(0.4 + 0.9*streak*streak) + vec3(1.0, 0.8, 0.4)*pow(streak, 12.0)*curtain*1.5;
  }
  // wrapping paper wrapped all the way around you
  vec3 skyWrap(vec3 d){
    vec2 uv = vec2(atan(d.z, d.x)/TAU, acos(clamp(d.y, -1.0, 1.0))/PI);
    vec2 g = uv*vec2(24.0, 12.0) + vec2(uTime*0.05, 0.0);
    vec2 id = floor(g), f = fract(g) - 0.5;
    float band = mod(id.x + id.y, 2.0);
    vec3 base = mix(dpal(uHue + 0.0), dpal(uHue + 0.33), band)*0.55;
    float dots = smoothstep(0.24, 0.2, length(f));
    float stripe = smoothstep(0.06, 0.03, abs(fract((g.x + g.y)*0.5) - 0.5));
    base = mix(base, vec3(0.95, 0.92, 0.85)*0.8, dots*(1.0 - band));
    base = mix(base, vec3(1.0, 0.75, 0.25)*0.9, stripe*band);
    return base;
  }
  vec3 skyN(int s, vec3 d){
    if(s == 1) return skyCandy(d);
    if(s == 2) return skyFlake(d);
    if(s == 3) return skyEmber(d);
    if(s == 4) return skyTinsel(d);
    if(s == 5) return skyWrap(d);
    return skyNight(d);
  }
  vec3 sky(vec3 d){
    vec3 c = skyN(uSky, d);
    if(uSkyMix > 0.001) c = mix(c, skyN(uSky2, d), uSkyMix);
    return c;
  }

  // ---------------------------- Christmas worlds ----------------------------
  // 0: candy-cane forest that bends and breathes
  float sdCandy(vec3 p){
    const float c = 8.0;
    vec2 id = floor(p.xz/c);
    vec3 q = p; q.xz = mod(p.xz, c) - c*0.5;
    float ground = p.y + 3.6 - 0.6*sin(p.x*0.13 + 1.0)*sin(p.z*0.11);
    float edge = max(c*0.5 - max(abs(q.x), abs(q.z)), 0.0);
    gInf = vec4(0.0); gLoc = q;
    if(hash2(id*1.9 + 4.2) > 0.62) return min(ground, edge + 1.0);   // canes stay at least 1 inside their cell
    float h = hash2(id), t = uTime;
    float yb = max(q.y + 3.6, 0.0), sway = 0.12 + 0.88*smoothstep(0.15, 0.75, uMad);   // upright and still at first, bending later
    q.x += sin(t*0.7 + h*6.0)*0.014*yb*yb*(1.0 + 0.4*uDna.z)*sway;
    q.z += cos(t*0.53 + h*4.0)*0.007*yb*yb*sway;
    q.xz = rot(h*6.2831)*q.xz;
    float top = 2.0 + 3.0*h;
    float d;
    if(hash2(id + 17.3) < 0.3){
      // a giant spinning lollipop
      float stick = sdCapsule(q, vec3(0.0, -5.0, 0.0), vec3(0.0, top, 0.0), 0.13);
      vec3 lq = q - vec3(0.0, top + 1.35, 0.0);
      lq.xy = rot(t*0.6*(h - 0.5)*4.0)*lq.xy;
      float disc = length(vec2(max(length(lq.xy) - 1.2, 0.0), lq.z)) - 0.22;
      d = min(stick, disc);
      gInf = vec4(disc < stick ? 2.0 : 3.0, atan(lq.y, lq.x), length(lq.xy), h);
    } else {
      float r = 0.42*(1.0 + 0.22*sway*sin(t*1.7 + h*9.0 - q.y*0.9)) + 0.07*kick()*sway;
      float R = 0.85 + 0.35*h;
      float stick = sdCapsule(q, vec3(0.0, -5.0, 0.0), vec3(0.0, top, 0.0), r);
      vec3 tq = q - vec3(R, top, 0.0);
      float hook = max(length(vec2(length(tq.xy) - R, tq.z)) - r, -tq.y);
      float sharpC = smoothstep(0.35, 0.7, uMad), spL = 0.8 + 3.0*sharpC;      // later in the night the free end grows into a long spike
      float stub = sdTaper(q, vec3(2.0*R, top, 0.0), vec3(2.0*R, top - spL, 0.0), r*(1.0 + 0.25*sharpC), mix(r, 0.015, sharpC));
      d = min(stick, min(hook, stub));
      float along = q.y, around = atan(q.z, q.x);
      if(tq.y > 0.0){ along = top + (PI - atan(tq.y, tq.x))*R; around = atan(tq.z, length(tq.xy) - R); }
      else if(q.x > R){ along = top + PI*R + (top - q.y); around = atan(q.z, q.x - 2.0*R); }
      gInf = vec4(1.0, along, around, h);
    }
    gLoc = q;
    d *= 0.6;
    if(ground < d){ gInf.x = 0.0; d = ground; }
    return min(d, edge + 1.0);
  }

  // 1: the infinite fir. You fly up its trunk; boughs radiate out all around you.
  float firDroop(float r){ return (r - 1.0)*0.24 + 0.006*r*r; }
  float sdFir(vec3 p){
    vec2 d2 = p.xy - pathXY(p.z);
    float r = length(d2);
    float zz = p.z - firDroop(r) - sin(uTime*0.6 + r*0.25)*0.018*r;
    const float tz = 5.5;
    float id = floor(zz/tz), zl = zz - (id + 0.5)*tz;
    const float seg = TAU/7.0;
    float a = atan(d2.y, d2.x) + id*2.39996 + uTime*0.04;
    float sid = floor(a/seg + 0.5), al = a - sid*seg;
    vec3 b = vec3(r*cos(al), r*sin(al), zl);
    float hb = hash2(vec2(id, sid));
    float L = 12.0 + 6.0*hb;
    float u = clamp(b.x/L, 0.0, 1.0);
    float limb = max(length(b.yz) - mix(0.32, 0.05, u), b.x - L);
    const float sp = 0.9;
    vec3 tp = b; float ti = floor(tp.x/sp); tp.x -= (ti + 0.5)*sp; tp.yz = abs(tp.yz);
    float tl = mix(1.7, 0.45, u)*(0.8 + 0.4*hash2(vec2(ti, hb)));
    float twig = sdTaper(tp, vec3(-0.2, 0.0, 0.0), vec3(0.35, 0.72, 0.5)*tl, 0.13, 0.03);
    twig = max(twig, b.x - L - 0.3);
    float d = min(limb, twig);
    float ox = 4.0 + 7.0*fract(hb*7.31);
    float orn = length(b - vec3(ox, 0.0, 1.05)) - 0.5 - 0.06*kick();
    float cap = sdCapsule(b, vec3(ox, 0.0, 0.05), vec3(ox, 0.0, 0.6), 0.04);
    float o = min(orn, cap);
    gInf = vec4(o < d ? (orn < cap ? 1.0 : 2.0) : 0.0, hb, ti, u); gLoc = b;
    d = min(d, o);
    float edge = max(min(r*sin(seg*0.5 - abs(al)), tz*0.5 - abs(zl)), 0.0) + 0.15;
    return min(d*0.75, edge);
  }

  // 2: the elves' workshop. Early on they wave hello; later they turn, grin, reach for you and hang from the ceiling.
  float sdElf(vec3 q, float h, out float part){
    part = 0.0;
    float bound = length(q - vec3(0.0, 2.3, 0.3)) - 2.7;
    if(bound > 0.5) return bound;
    float t = uTime;
    float evil = smoothstep(0.5, 0.85, uMad);
    vec3 m = vec3(abs(q.x), q.yz);
    float sw = sin(t*1.3 + h*6.0);
    float legs = 1e5, shoe = 1e5, bells = 1e5, tunic = 1e5, belt = 1e5, buckle = 1e5, collar = 1e5, arm = 1e5, cuff = 1e5, hands = 1e5;
    float stab = pow(abs(sin(t*2.6 + h*7.0)), 6.0);
    vec3 grabR = vec3(0.5, 2.55 - 0.9*stab, 1.4 + 0.25*stab);
    float bodyB = length(q - vec3(0.0, 1.45, 0.4)) - 1.85;          // legs, tunic and arms all fit in here
    if(bodyB > 0.3){ tunic = bodyB; }
    else {
      // legs in striped stockings, and pointed shoes that curl up to a bell
      legs = sdCapsule(m, vec3(0.2, 0.22, 0.0), vec3(0.21, 1.0, 0.0), 0.11);
      vec3 sq = m - vec3(0.23, 0.13, 0.02);
      shoe = smin(sdTaper(sq, vec3(0.0, 0.0, -0.06), vec3(0.0, 0.0, 0.34), 0.14, 0.09),
                        sdTaper(sq, vec3(0.0, 0.0, 0.34), vec3(0.0, 0.26, 0.56), 0.09, 0.025), 0.06);
      bells = length(sq - vec3(0.0, 0.3, 0.57)) - 0.055;
      // the tunic: a bell shape flaring to a hem cut into points, with a rounded chest
      vec3 bq = q - vec3(0.0, 0.9, 0.0);
      float rad = mix(0.68, 0.35, smoothstep(0.0, 1.15, bq.y));
      float hemPts = 0.14*abs(sin(atan(bq.z, bq.x)*4.0 + h*3.0));
      tunic = max(max(length(bq.xz) - rad, hemPts - bq.y), bq.y - 1.15)*0.8;
      tunic = smin(tunic, length((bq - vec3(0.0, 0.85, 0.02))*vec3(1.0, 0.9, 1.1)) - 0.4, 0.15);
      float beltR = mix(0.68, 0.35, smoothstep(0.0, 1.15, 0.42));
      belt = max(abs(bq.y - 0.42) - 0.075, length(bq.xz) - beltR - 0.035);
      buckle = sdBox(bq - vec3(0.0, 0.42, beltR + 0.03), vec3(0.11, 0.09, 0.03));
      vec3 cq = q - vec3(0.0, 2.08, 0.0);
      float ca = atan(cq.z, cq.x);
      collar = length(vec2(length(cq.xz) - 0.33 - 0.06*abs(sin(ca*6.0)), cq.y + 0.02*abs(cos(ca*6.0)))) - 0.07;
      // arms: friendly, one waves at you; evil, both reach out and the right hand stabs with a knife
      float wave = sin(t*7.0 + h*9.0);
      vec3 handR = mix(vec3(0.85 + 0.15*wave, 2.7, 0.3), vec3(0.75, 1.25 + 0.2*sw, 0.45), step(0.75, fract(h*5.0)));
      vec3 handL = vec3(0.72, 1.25 + 0.1*sw, 0.4);
      vec3 grab = vec3(0.45 + 0.05*sin(t*11.0 + h*20.0), 2.0 + 0.08*sin(t*3.1 + h), 1.4);
      grabR = grab + vec3(0.05, 0.55 - 0.9*stab, 0.25*stab);
      vec3 hand = q.x > 0.0 ? mix(handR, grabR, evil) : mix(handL, grab + vec3(0.0, -0.1, 0.0), evil);
      vec3 shl = vec3(0.36, 1.92, 0.0);
      vec3 elbow = mix(shl, hand, 0.5) + vec3(0.18, -0.12, -0.1);
      arm = min(sdTaper(m, shl, elbow, 0.12, 0.1), sdTaper(m, elbow, hand, 0.1, 0.085));
      cuff = sdTaper(m, mix(elbow, hand, 0.72), mix(elbow, hand, 0.86), 0.118, 0.118);
      // hands: a palm, three fingers and a thumb; the fingers curl into claws as the night turns
      vec3 hp = m - hand;
      hands = length(hp) - 0.12;
      if(hands < 0.35){
        vec3 fd = normalize(hand - elbow);
        vec3 sd_ = normalize(cross(fd, vec3(0.0, 0.0, 1.0)) + vec3(1e-4));
        hands = length(hp*vec3(1.0, 1.2, 1.0)) - 0.095;
        for(int k = 0; k < 3; k++){
          float fk = float(k) - 1.0;
          vec3 fb = sd_*fk*0.055 + fd*0.07;
          vec3 ft = fb + fd*mix(0.13, 0.07, evil) + sd_*fk*0.03 + vec3(0.0, -0.03, 0.07)*evil;
          hands = smin(hands, sdTaper(hp, fb, ft, 0.033, mix(0.027, 0.008, evil)), 0.02);
        }
        hands = smin(hands, sdTaper(hp, -sd_*0.07, -sd_*0.12 + fd*0.06, 0.03, 0.022), 0.02);
      }
    }
    // the head: friendly, a gentle bob; evil, it cocks over too far, with a twitch
    vec3 hq = q - vec3(0.0, 2.62, 0.0);
    float head = 1e5, eyes = 1e5, lid = 1e5, ears = 1e5, hatC = 1e5, brim = 1e5;
    float headB = length(q - vec3(0.0, 3.05, -0.1)) - 1.65;          // head, ears and hat all fit in here
    if(headB > 0.3){ head = headB; }
    else {
      float tw = step(0.93, fract(t*0.7 + h*3.0))*0.25*sin(t*60.0);
      hq.xy = rot(mix(0.12*sin(t*1.4 + h*5.0), 0.55*sign(h - 0.5) + 0.2*sin(t*0.5 + h*5.0) + tw, evil))*hq.xy;
      vec3 fq = vec3(abs(hq.x), hq.yz);
      head = (length(hq*vec3(1.0, 0.9, 1.0)) - 0.55)*0.9;
      head = smin(head, length(fq - vec3(0.2, -0.14, 0.33)) - 0.19, 0.12);       // cheeks
      head = smin(head, length(hq - vec3(0.0, -0.33, 0.2)) - 0.2, 0.12);          // chin
      head = smin(head, sdTaper(hq, vec3(0.0, -0.02, 0.46), vec3(0.0, -0.06 + 0.02*evil, 0.6 + 0.08*evil), 0.085, 0.045), 0.04);   // nose
      vec3 eC = vec3(0.17, 0.07, 0.47);
      float eD = length(fq - eC);
      head = max(head, -(eD - 0.118));                                           // eye sockets
      eyes = eD - 0.1;
      // eyelids: lowered a little, kindly; later slanted down hard into a glare. They blink (until they turn)
      float blink = step(0.97, fract(t*0.15 + h*3.0))*(1.0 - evil);
      float la = mix(0.15, -0.6, evil);
      vec2 ln = vec2(sin(la), cos(la));
      lid = max(eD - 0.113, mix(0.055, 0.015, evil) - 0.2*blink - dot((fq - eC).xy, ln));
      ears = sdTaper(vec3(fq.x, fq.y, (fq.z + 0.02)*2.2), vec3(0.42, 0.05, 0.0), vec3(1.15, 0.42 + 0.1*sin(t*2.0 + h*3.0), -0.44), 0.16, 0.012)/2.2;
      // the hat flops over to one side, with a furry band and a bell on the tip
      vec3 hat = hq - vec3(0.0, 0.32, -0.02);
      float flop = sin(t*0.9 + h*4.0);
      vec3 mid = vec3(0.1*flop, 0.8, -0.12);
      vec3 tip = mid + vec3(0.45*flop + 0.25, 0.22, -0.35);
      hatC = smin(sdTaper(hat, vec3(0.0), mid, 0.56, 0.26), sdTaper(hat, mid, tip, 0.26, 0.04), 0.08);
      brim = length(vec2(length(hat.xz) - 0.55, hat.y + 0.02)) - 0.1;
      if(brim < 0.08) brim -= 0.025*noise(hat*14.0);
      bells = min(bells, length(hat - tip) - 0.13);
    }
    float d = tunic; part = 1.0;
    if(arm < d){ d = arm; part = 1.0; }
    if(collar < d){ d = collar; part = 1.2; }
    if(cuff < d){ d = cuff; part = 9.0; }
    if(belt < d){ d = belt; part = 2.5; }
    if(buckle < d){ d = buckle; part = 2.7; }
    if(legs < d){ d = legs; part = 2.0; }
    if(shoe < d){ d = shoe; part = 6.0; }
    if(hands < d){ d = hands; part = 3.1; }
    if(head < d){ d = head; part = 3.0; }
    if(ears < d){ d = ears; part = 3.5; }
    if(eyes < d){ d = eyes; part = 8.0; }
    if(lid < d){ d = lid; part = 3.6; }
    if(hatC < d){ d = hatC; part = 4.0; }
    if(brim < d){ d = brim; part = 9.0; }
    if(bells < d){ d = bells; part = 5.0; }
    if(evil > 0.4 && q.x > 0.0){
      vec3 kq = q - grabR;
      kq.yz = rot(-0.5*stab)*kq.yz;
      float blade = sdBox(kq - vec3(0.0, 0.62, 0.0), vec3(0.03, 0.5*evil, 0.12*(1.0 - 0.75*smoothstep(0.2, 1.1, kq.y))));
      float hilt = sdBox(kq - vec3(0.0, 0.05, 0.0), vec3(0.06, 0.12, 0.06));
      if(blade < d){ d = blade; part = 7.0; }
      if(hilt < d){ d = hilt; part = 6.0; }
    }
    gLoc2 = hq;
    return d;
  }
  float sdWorkshop(vec3 p){
    float d = p.y + 3.0; gInf = vec4(7.0, 0.0, 0.0, 0.0); gLoc = p;
    float ceil = 8.5 - p.y; if(ceil < d){ d = ceil; gInf.x = 8.0; }
    vec3 bq = p; bq.x = mod(p.x, 7.0) - 3.5;
    float beams = sdBox(bq - vec3(0.0, 8.0, 0.0), vec3(0.35, 0.5, 1e4)); if(beams < d){ d = beams; gInf.x = 8.0; }
    vec3 lq = p; lq.xz = mod(p.xz + 3.5, 7.0) - 3.5;
    float lamp = length(lq - vec3(0.0, 6.0 + 0.3*sin(uTime + floor((p.x + 3.5)/7.0)), 0.0)) - 0.32;
    float cord = max(length(lq.xz) - 0.03, 6.0 - lq.y);
    if(lamp < d){ d = lamp; gInf.x = 9.0; }
    if(cord < d){ d = cord; gInf.x = 8.0; }
    const float c = 7.0;
    vec2 id = floor(p.xz/c); vec3 q = p; q.xz = mod(p.xz, c) - c*0.5;
    float edge = max(c*0.5 - max(abs(q.x), abs(q.z)), 0.0);
    float h = hash2(id), kind = hash2(id*1.7 + 2.3);
    { vec2 cw = (id + 0.5)*c*uScale; if(abs(cw.x - pathXY(cw.y).x) < 6.0) return min(d, edge + 1.2); }   // an aisle down your path, so nobody gets sliced
    if(kind < 0.6){
      bool hang = kind < 0.13*smoothstep(0.45, 0.75, uMad);
      vec3 eq = q; eq.y = hang ? 8.0 - p.y : p.y + 3.0;
      float sc = (1.25 + 0.9*step(0.6, h))*(1.0 + 0.25*smoothstep(0.6, 1.0, uMad));
      eq /= sc;
      vec2 cell = (id + 0.5)*c;
      vec3 cs = (cameraPosition - vec3(0.0, uDescent.z, 0.0))/uScale;
      float ang = atan(cs.x - cell.x, cs.z - cell.y);
      eq.xz = rot(-ang)*eq.xz;
      if(hang) eq.x = -eq.x;
      float part;
      float e = sdElf(eq, h, part)*sc;
      if(e < d){ d = e; gInf = vec4(10.0 + part, h, sc, hang ? 1.0 : 0.0); gLoc = eq; }
    } else if(kind < 0.9){
      vec3 g = q - vec3(0.0, -3.0, 0.0);
      g.xz = rot(h*6.0)*g.xz;
      float b1 = sdBox(g - vec3(0.0, 0.7, 0.0), vec3(1.3, 0.7, 1.1));
      vec3 g2 = g - vec3(0.2, 1.95, 0.0); g2.xz = rot(h*3.0 + 0.6)*g2.xz;
      float b2 = sdBox(g2, vec3(0.9, 0.55, 0.8));
      vec3 g3 = g - vec3(-0.1, 2.9, 0.1); g3.xz = rot(h*5.0)*g3.xz; g3.xy = rot(0.18*sin(uTime*1.3 + h*6.0))*g3.xy;
      float b3 = sdBox(g3 - vec3(0.0, 0.4, 0.0), vec3(0.55, 0.4, 0.5));
      float bx = min(b1, min(b2, b3));
      if(bx < d){
        d = bx;
        vec3 l = b1 <= bx ? (g - vec3(0.0, 0.7, 0.0))/vec3(1.3, 0.7, 1.1) : b2 <= bx ? g2/vec3(0.9, 0.55, 0.8) : (g3 - vec3(0.0, 0.4, 0.0))/vec3(0.55, 0.4, 0.5);
        gInf = vec4(20.0, h + (b1 <= bx ? 0.0 : b2 <= bx ? 0.33 : 0.66), 0.0, 0.0); gLoc = l;
      }
    }
    return min(d, edge + 1.2);
  }

  // 3: a gingerbread city melting into syrup
  float syrupH(vec2 x){ return -2.0 + 0.12*sin(x.x*0.9 + uTime*0.8 + sin(x.y*0.7))*cos(x.y*0.6 - uTime*0.5) + 0.06*sin(x.x*2.3 - x.y*1.7 + uTime*1.6); }
  float sdGinger(vec3 p){
    float d = (p.y - syrupH(p.xz))*0.8;
    gInf = vec4(0.0); gLoc = p;
    const float c = 7.0;
    vec2 id = floor(p.xz/c); vec3 q = p; q.xz = mod(p.xz, c) - c*0.5;
    float edge = max(c*0.5 - max(abs(q.x), abs(q.z)), 0.0);
    float h = hash2(id), t = uTime, kind = hash2(id*1.3 + 7.7);
    if(kind < 0.62){
      float melty = 0.1 + 0.9*smoothstep(0.1, 0.7, uMad);            // neat little houses at first, sinking and dripping later
      float sink = (0.3 + 0.7*(0.5 + 0.5*sin(t*0.15 + h*6.28)))*melty;
      float H = 1.4 + 2.2*h;
      vec3 hq = q; hq.y += 2.0 + sink;
      hq.xz = rot(floor(h*4.0)*1.5708 + 0.4*(h - 0.5))*hq.xz;
      hq.xy = rot(0.13*melty*sin(t*0.25 + h*9.0)*smoothstep(0.0, H + 1.5, hq.y))*hq.xy;
      float bulge = 1.0 + 0.4*melty*exp(-max(hq.y - sink, 0.0)*1.3);
      vec3 bq = vec3(hq.x/bulge, hq.y, hq.z/bulge);
      float walls = sdBox(bq - vec3(0.0, H*0.5, 0.0), vec3(1.25, H*0.5, 1.05))*0.75;
      vec3 rq = hq - vec3(0.0, H, 0.0);
      float roof = max(abs(rq.z) - 1.3, max(abs(rq.x)*0.75 + rq.y*0.66 - 1.05, -rq.y))*0.8;
      float side = sign(rq.x);
      float di = floor((rq.z + 0.15)/0.3);
      vec3 dq = vec3(abs(rq.x) - 1.32, rq.y + 0.05, mod(rq.z + 0.15, 0.3) - 0.15);
      float len = (0.15 + 0.6*hash2(vec2(di, side + h*13.0))*melty)*(0.65 + 0.35*sin(t*0.3 + di*1.7));
      float drip = max(sdTaper(dq, vec3(0.0), vec3(0.0, -len, 0.0), 0.08, 0.05), abs(rq.z) - 1.3);
      float chim = sdBox(rq - vec3(0.55, 0.75, 0.4), vec3(0.18, 0.5, 0.18));
      float hs = min(min(walls, roof), min(drip, chim));
      if(hs < d){ d = hs; gLoc = hq; gInf = vec4(walls <= hs ? 1.0 : drip <= hs ? 3.0 : 2.0, h, H, sink); }
    } else if(kind < 0.86){
      vec3 g = q - vec3((h - 0.5)*2.0, -2.3, (fract(h*7.0) - 0.5)*2.0);
      float r = 1.1 + 0.6*h;
      float gd = max(length(g*vec3(1.0, 0.85, 1.0)) - r - 0.06*sin(t*2.0 + g.y*3.0), -g.y - 0.2)*0.85;
      if(gd < d){ d = gd; gInf = vec4(4.0, h, 0.0, 0.0); gLoc = g; }
    } else {
      vec3 g = q - vec3(0.0, -2.0, 0.0);
      float pole = sdCapsule(g, vec3(0.0), vec3(0.0, 4.2, 0.0), 0.12);
      float bulb = length(g - vec3(0.0, 4.6, 0.0)) - 0.42;
      float lp = min(pole, bulb);
      if(lp < d){ d = lp; gInf = vec4(pole < bulb ? 5.0 : 6.0, h, 0.0, 0.0); gLoc = g; }
    }
    return min(d, edge + 1.0);
  }

  // 4: a sky full of snow globes (you fly through the glass)
  float sdGlobes(vec3 p){
    const float c = 11.0;
    vec3 id = floor(p/c); vec3 q = p - (id + 0.5)*c;
    float edge = max(c*0.5 - max(abs(q.x), max(abs(q.y), abs(q.z))), 0.0);
    gInf = vec4(-1.0); gShell = 9.0;
    if(hash(id*2.7 + 9.1) > 0.5) return edge + 0.3;
    float h = hash(id*1.31 + 2.0);
    float R = 3.0 + 0.9*h;
    vec3 lq = q - vec3(0.0, 0.6*sin(uTime*0.4 + h*6.28), 0.0);
    lq.xz = rot(uTime*0.25*(h - 0.5) + h*6.0)*lq.xz;
    gShell = abs(length(lq) - R);
    float base = sdCyl(lq + vec3(0.0, R*0.9 + 0.35, 0.0), R*0.62, 0.5);
    float mound = max(length(lq) - R*0.96, lq.y + R*0.42);
    float d = base; gInf = vec4(0.0, h, R, 0.0);
    if(mound < d){ d = mound; gInf.x = 1.0; }
    vec3 sq = lq + vec3(0.0, R*0.42, 0.0);
    float k = fract(h*13.7), inner;
    if(k < 0.4){
      float H = R*1.05;
      float tier = fract(sq.y/(H*0.28));
      float rad = (1.0 - sq.y/H)*R*0.42*(0.7 + 0.4*tier);
      inner = max(length(sq.xz) - rad, max(-sq.y, sq.y - H))*0.7;
      if(inner < d){ d = inner; gInf.x = 2.0; }
      float star = length(sq - vec3(0.0, H + 0.12, 0.0)) - 0.24;
      if(star < d){ d = star; gInf.x = 3.0; }
    } else if(k < 0.7){
      inner = min(min(length(sq - vec3(0.0, 0.75, 0.0)) - 0.85, length(sq - vec3(0.0, 1.95, 0.0)) - 0.62), length(sq - vec3(0.0, 2.9, 0.0)) - 0.45);
      if(inner < d){ d = inner; gInf.x = 4.0; }
      float nose = sdTaper(sq, vec3(0.0, 2.9, 0.35), vec3(0.0, 2.85, 1.3), 0.1, 0.01);
      if(nose < d){ d = nose; gInf.x = 5.0; }
      float hat = sdCyl(sq - vec3(0.0, 3.5, 0.0), 0.34, 0.32);
      if(hat < d){ d = hat; gInf.x = 6.0; }
    } else {
      float hb = sdBox(sq - vec3(0.0, 0.8, 0.0), vec3(1.0, 0.8, 0.8));
      vec3 rq = sq - vec3(0.0, 1.6, 0.0);
      float roof = max(abs(rq.z) - 0.95, max(abs(rq.x)*0.75 + rq.y*0.66 - 0.9, -rq.y))*0.8;
      inner = min(hb, roof);
      if(inner < d){ d = inner; gInf.x = hb < roof ? 7.0 : 8.0; }
    }
    gLoc = lq;
    // the glass isn't solid, but rays slow down near it so its rim can glow
    return min(min(d, gShell + 0.15), edge + 0.4);
  }

  // 5: tinsel hyperspace
  float sdTinsel(vec3 p){
    vec2 d2 = p.xy - pathXY(p.z);
    float a = atan(d2.y, d2.x), len = length(d2);
    float tw = a + p.z*0.15 + uTime*0.3;
    float strands = sqrt(abs(sin(tw*24.0)));
    float wall = 4.3 + 0.4*sin(a*5.0 + p.z*0.4 - uTime) + 0.28*strands + 0.18*sin(p.z*2.0 + a*3.0);
    float tube = (wall - len)*0.4;
    float rz = mod(p.z, 10.0) - 5.0, rid = floor(p.z/10.0);
    const float seg = TAU/10.0;
    float aa = a + rid*0.7 + uTime*0.25*sin(rid*1.3), k = floor(aa/seg + 0.5), al = aa - k*seg;
    vec3 bq = vec3(len*cos(al) - 3.3, len*sin(al), rz);
    float baub = length(bq) - 0.4 - 0.12*kick();
    float ring = length(vec2(len - 3.3, rz)) - 0.05;
    gInf = vec4(0.0, tw, k + rid*10.0, 0.0); gLoc = vec3(a, p.z, len);
    float d = tube;
    if(baub < d){ d = baub; gInf.x = 1.0; }
    if(ring < d){ d = ring; gInf.x = 2.0; }
    return d;
  }

  // 6: a field of ornaments reflecting each other
  float sdBaubles(vec3 p){
    const float c = 5.0;
    vec3 id = floor(p/c); vec3 q = p - (id + 0.5)*c;
    float edge = max(c*0.5 - max(abs(q.x), max(abs(q.y), abs(q.z))), 0.0);
    gInf = vec4(0.0);
    if(hash(id*3.7 + 11.0) > 0.62) return edge + 0.2;
    float h = hash(id*1.7 + 3.1);
    float typ = fract(h*9.1);
    float r = typ > 0.75 ? 0.75 + 0.25*h : 0.85 + 0.5*h;
    vec3 piv = vec3(0.0, r + 0.45, 0.0);
    vec3 bq = q - piv; bq.xy = rot(0.3*sin(uTime*0.8 + h*6.28))*bq.xy; bq.zy = rot(0.2*cos(uTime*0.6 + h*3.0))*bq.zy; bq += piv;
    vec3 sq = bq; sq.xz = rot(uTime*0.6*(h - 0.5))*sq.xz;
    float body;
    if(typ < 0.45) body = length(bq) - r - 0.05*kick();
    else if(typ < 0.75){ float a = atan(sq.z, sq.x); body = (length(bq) - r*(1.0 + 0.07*abs(sin(a*6.0))))*0.85; }
    else body = smin(length(bq) - r, sdTaper(bq, vec3(0.0, -0.2, 0.0), vec3(0.0, -r*1.5, 0.0), r*0.55, 0.02), 0.35)*0.9;
    float cap = sdCyl(bq - vec3(0.0, r + 0.06, 0.0), 0.24, 0.13);
    float hook = length(vec2(length(bq.xy - vec2(0.0, r + 0.38)) - 0.15, bq.z)) - 0.035;
    float thread = max(length(q.xz) - 0.02, r + 0.5 - q.y);
    float d = body; gInf = vec4(1.0, h, typ, 0.0);
    float hw = min(cap, min(hook, thread));
    if(hw < d){ d = hw; gInf.x = 2.0; }
    gLoc = sq;
    return min(d, edge + 0.3);
  }

  // 7: down the chimney (it twists, and it dives)
  float sdChimney(vec3 p){
    vec2 d2 = p.xy - pathXY(p.z);
    d2 = rot(p.z*0.035 + 0.5*sin(p.z*0.011))*d2;
    vec2 hw2 = vec2(2.9, 4.2)*(1.0 + 0.08*sin(p.z*0.05));
    vec2 ad = abs(d2);
    bool xw = hw2.x - ad.x < hw2.y - ad.y;
    float wall = min(hw2.x - ad.x, hw2.y - ad.y);
    float u = xw ? d2.y : d2.x;
    const float rowH = 0.42;
    float row = floor(p.z/rowH);
    float bu = u/0.95 + 0.5*mod(row, 2.0);
    float bid = floor(bu);
    vec2 f = vec2(fract(bu), fract(p.z/rowH));
    float mort = min(min(f.x, 1.0 - f.x)*0.95, min(f.y, 1.0 - f.y)*rowH);
    float groove = 0.05*(1.0 - smoothstep(0.0, 0.045, mort));
    float wid = xw ? (d2.x > 0.0 ? 1.0 : 2.0) : (d2.y > 0.0 ? 3.0 : 4.0);
    float hb = hash2(vec2(bid, row) + wid*31.0);
    float poke = step(0.94, hb)*(0.12 + 0.14*sin(uTime*2.0 + hb*30.0));
    float d = (wall + groove - poke)*0.8;
    gInf = vec4(0.0, hb, groove, mort); gLoc = vec3(u, p.z, wid);
    // stockings hang on the walls
    float sz = mod(p.z, 13.0) - 6.5, sid = floor(p.z/13.0);
    float w = floor(hash2(vec2(sid, 4.0))*4.0);
    vec2 sd = rot(w*1.5708)*d2;
    float hw = mod(w, 2.0) < 0.5 ? hw2.x : hw2.y;
    vec3 s = vec3(hw - sd.x, sd.y + (hash2(vec2(sid, 9.0)) - 0.5)*2.0, sz);
    float st = min(sdCapsule(s, vec3(0.5, 0.0, 0.7), vec3(0.5, 0.0, -0.5), 0.32), sdCapsule(s, vec3(0.5, 0.0, -0.5), vec3(0.5, 0.6, -0.75), 0.3));
    if(st < d){ d = st; gInf = vec4(1.0, hash2(vec2(sid, 1.0)), s.z, 0.0); gLoc = s; }
    return d;
  }

  // 8: the sleigh run: snowy hills at night under the reindeer constellations
  float terrainH(vec2 x){
    vec2 c = x*0.035; float h = 0.0, a = 1.0;
    for(int i=0;i<3;i++){ h += a*sin(c.x + sin(c.y*0.7))*cos(c.y*1.1 + sin(c.x*0.6)); c = rot(0.7)*c*2.1; a *= 0.45; }
    return h*14.0 - 4.0;
  }
  float sdSnowland(vec3 p){
    float th = terrainH(p.xz);
    float d = (p.y - th)*0.5; gInf = vec4(0.0); gLoc = p;
    const float c = 16.0;
    vec2 id = floor(p.xz/c);
    if(hash2(id*1.3 + 2.0) < 0.6 && p.y - th < 22.0){
      vec2 ctr = (id + 0.5)*c + (vec2(hash2(id), hash2(id + 3.1)) - 0.5)*6.0;
      vec3 tq = p - vec3(ctr.x, terrainH(ctr) - 0.5, ctr.y);
      float H = 8.0 + 8.0*hash2(id + 7.0);
      float y = tq.y, rr = length(tq.xz);
      float tf = fract(y/(H*0.22) + 0.3);
      float tier = min(1.0 - tf, tf*6.0);               // each tier widest at its base
      float rad = (1.0 - y/H)*H*0.3*(0.72 + 0.4*tier);
      float cone = max((rr - rad)*0.55, max(1.4 - y, y - H));
      float trunk = max(rr - 0.45, max(-y - 1.0, y - 1.6));
      float tr = min(cone, trunk);
      if(tr < d){ d = tr; gInf = vec4(cone < trunk ? 1.0 : 2.0, hash2(id + 5.0), y/H, 0.0); gLoc = tq; }
      vec2 e = abs(p.xz - (id + 0.5)*c);
      d = min(d, max(c*0.5 - max(e.x, e.y), 0.0) + 1.0);
    }
    return d;
  }

  // 9: the infinite present (presents inside presents inside presents)
  float sdGift(vec3 p){
    const float S = 0.12;
    vec3 q = p*S;
    vec3 id = floor((q + 2.0)/4.0);
    q = mod(q + 2.0, 4.0) - 2.0;
    float d = sdBox(q, vec3(1.0));
    float s = 1.0, hole = 1.0 + 0.08*sin(uTime*0.5) + 0.04*kick();
    for(int m=0;m<4;m++){
      vec3 a = mod(q*s, 2.0) - 1.0;
      s *= 3.0;
      vec3 r = abs(1.0 - 3.0*abs(a));
      float da = max(r.x, r.y), db = max(r.y, r.z), dc = max(r.z, r.x);
      d = max(d, (min(da, min(db, dc)) - hole)/s);
    }
    gInf = vec4(0.0, hash(id + 3.0), 0.0, 0.0); gLoc = q;
    return d/S;
  }

  // 10: the killer Christmas trees. Carved, firelit faces that chomp; they lean in and reach for you.
  vec2 rot2(vec2 v, float a){ return rot(a)*v; }
  float sdKillerTrees(vec3 p){
    float ground = p.y + 3.0 - 0.35*sin(p.x*0.11 + 1.3)*sin(p.z*0.13) - 0.2*sin(p.x*0.05 - p.z*0.07);   // a smooth roll (noise here showed creases)
    float d = ground; gInf = vec4(0.0); gLoc = p;
    const float c = 16.0;
    vec2 id = floor(p.xz/c);
    vec2 e2 = abs(p.xz - (id + 0.5)*c);
    float edge = max(c*0.5 - max(e2.x, e2.y), 0.0) + 1.0;
    if(hash2(id*1.3 + 2.0) > 0.85) return min(d, edge);
    float h = hash2(id), t = uTime;
    vec2 ctr = (id + 0.5)*c + (vec2(hash2(id + 1.7), hash2(id + 3.1)) - 0.5)*2.0;
    if(abs(ctr.x - pathXY(ctr.y).x) < 9.0) return min(d, edge);   // they line the path, never stand in it (the cleared corridor would slice them)
    vec3 tq = p - vec3(ctr.x, -3.0, ctr.y);
    float H = 12.0 + 4.0*h, S = H/12.0;
    if(length(tq.xz) > H*0.35 + 6.0 || tq.y > H + 1.0) return min(d, edge);
    // turn to face you, and lean in (with the odd lunge)
    vec3 cs = cameraPosition - vec3(0.0, uDescent.z, 0.0);
    float ang = atan(cs.x - ctr.x, cs.z - ctr.y);
    tq.xz = rot(-ang)*tq.xz;
    float lunge = pow(max(sin(t*0.9 + h*6.0), 0.0), 8.0);
    tq.yz = rot(0.12 + 0.18*lunge)*tq.yz;
    float y = tq.y, rr = length(tq.xz);
    float tf = fract(y/(H*0.16) + 0.3);
    float tier = min(1.0 - tf, tf*5.0);                      // each tier widest at its base, tapering up (and stepping smoothly, so the distance field stays honest)
    float ta = atan(tq.z, tq.x);
    float scal = 1.0 + 0.09*(1.0 - tf)*(0.5 + 0.5*sin(ta*9.0 + floor(y/(H*0.16))*1.7));   // each tier's rim droops into branch tips
    float rad = (1.0 - y/H)*H*0.24*(0.7 + 0.45*tier)*scal;
    float cone = max((rr - rad)*0.55, max(2.2 - y, y - H));
    if(cone < 0.4) cone -= 0.07*S*noise(tq*vec3(4.0, 7.0, 4.0));                         // shaggy needles
    float trunk = max(rr - 0.55*S - 0.04*noise(tq*vec3(3.0, 12.0, 3.0)), max(-y - 1.0, y - 2.6));
    // the carved face: two slanted eyes and a chomping mouth, lit by a fire inside
    float my = H*0.38, mw = 1.5*S, mh = (0.35 + 0.55*abs(sin(t*1.7 + h*6.0)))*S;
    float xn = clamp(tq.x/mw, -1.0, 1.0);
    float lens = mh*(1.0 - xn*xn);
    float mouth = max(abs(tq.x) - mw, abs(y - my) - lens);
    vec2 el = vec2(abs(tq.x) - 0.6*S, y - H*0.56);
    el = rot(-0.45)*el;
    float eyes = max(abs(el.x) - 0.42*S, abs(el.y) - 0.14*S);
    float carve = max(min(mouth, eyes), -tq.z + rad*0.25);
    float tree = max(cone, -carve);
    // icicle teeth top and bottom
    float tx = mod(tq.x + 0.25*S, 0.5*S) - 0.25*S;
    float zf = (1.0 - my/H)*H*0.24*0.8;
    float top = my + lens, bot = my - lens;
    float teeth = max(sdTaper(vec3(tx, y, tq.z - zf), vec3(0.0, top + 0.1, 0.0), vec3(0.0, top - 0.55*S, 0.0), 0.2*S, 0.01), abs(tq.x) - mw*0.85);
    teeth = min(teeth, max(sdTaper(vec3(tx, y, tq.z - zf), vec3(0.0, bot - 0.1, 0.0), vec3(0.0, bot + 0.45*S, 0.0), 0.18*S, 0.01), abs(tq.x) - mw*0.75));
    // two branch arms reaching out at you, clawing
    vec3 m = vec3(abs(tq.x), y, tq.z);
    float sw = sin(t*2.3 + h*9.0 + sign(tq.x));
    vec3 sh = vec3(rad*0.0 + 1.5*S, H*0.3, 0.5*S), hand = vec3(3.6*S + 0.4*sw, H*0.42 + 1.2*sw*S, 4.2*S + 0.8*lunge);
    float arm = sdTaper(m, sh, hand, 0.45*S, 0.18*S);
    for(int k = 0; k < 3; k++){
      float fk = float(k) - 1.0;
      vec3 tip = hand + vec3(0.5*fk*S, (0.9 - 0.3*abs(fk))*S, (1.0 + 0.3*sin(t*6.0 + fk))*S);
      arm = min(arm, sdTaper(m, hand, tip, 0.15*S, 0.02));
    }
    float topper = length(tq - vec3(0.0, H + 0.3, 0.0)) - 0.45*S;
    // a few baubles still hang on it, cracked
    float orn = 1e5;
    for(int k = 0; k < 4; k++){
      float fk = float(k);
      float oy = H*(0.2 + 0.17*fk), oa = fk*2.4 + h*6.0 + (fk == 1.0 ? 3.14 : 0.0);
      float orad = (1.0 - oy/H)*H*0.24*0.98;
      orn = min(orn, length(tq - vec3(cos(oa)*orad, oy - 0.25*S, sin(oa)*orad)) - 0.32*S);
    }
    float dt = min(min(tree, trunk), min(min(teeth, arm), min(topper, orn)));
    if(dt < d){
      d = dt;
      float part = tree <= dt ? (-carve >= cone ? 3.0 : 1.0) : trunk <= dt ? 2.0 : teeth <= dt ? 4.0 : arm <= dt ? 5.0 : orn <= dt ? 7.0 : 6.0;
      gInf = vec4(part, h, y/H, lunge); gLoc = tq;
    }
    return min(d*0.7, edge);
  }

  // 11: the field of unhinged Santas: laughing, flailing, heads spinning, bouncing, by the chimneys
  float sdSanta(vec3 q, float h, out float part){
    part = 1.0;
    float bound = length(q - vec3(0.0, 1.8, 0.2)) - 2.7;
    if(bound > 0.5) return bound;
    float t = uTime;
    float laugh = sin(t*13.0 + h*20.0);
    vec3 m = vec3(abs(q.x), q.yz);
    // the coat: a big belly and chest that shake with laughter
    vec3 bq = q - vec3(0.0, 1.25, 0.0); bq.y /= 1.0 + 0.07*laugh;
    float belly = length(bq*vec3(1.0, 1.05, 0.95)) - 0.95;
    float coat = smin(belly, length((q - vec3(0.0, 1.95, -0.05))*vec3(1.0, 1.1, 1.15)) - 0.62, 0.3);
    // fluffy white fur down the front and round the hem
    float fur = length(vec2(length(bq.xz) - 0.8, q.y - 0.5)) - 0.12;
    fur = min(fur, sdCapsule(q, vec3(0.0, 0.5, 0.74), vec3(0.0, 1.25, 1.0), 0.1));
    fur = min(fur, sdCapsule(q, vec3(0.0, 1.25, 1.0), vec3(0.0, 2.15, 0.55), 0.1));
    float belt = max(abs(q.y - 1.05) - 0.12, belly - 0.04);
    float buckle = max(sdBox(q - vec3(0.0, 1.05, 0.98), vec3(0.2, 0.16, 0.05)), -sdBox(q - vec3(0.0, 1.05, 1.0), vec3(0.11, 0.08, 0.1)));
    // legs, and boots with fur tops
    float legs = sdCapsule(m, vec3(0.36, 0.3, 0.0), vec3(0.4, 0.8, 0.0), 0.25);
    float boots = smin(sdCapsule(m, vec3(0.4, 0.15, -0.05), vec3(0.42, 0.15, 0.38), 0.22), sdCapsule(m, vec3(0.4, 0.15, 0.0), vec3(0.4, 0.42, 0.0), 0.24), 0.08);
    fur = min(fur, length(vec2(length(m.xz - vec2(0.4, 0.0)) - 0.26, q.y - 0.5)) - 0.08);
    // flailing arms with fur cuffs and mittens
    float fl = sign(q.x);
    vec3 hand = vec3(1.0 + 0.55*sin(t*5.3 + h*7.0 + fl), 1.95 + 0.85*sin(t*7.1 + h*3.0 + fl*1.7), 0.45*cos(t*6.1 + fl*2.0));
    vec3 shl = vec3(0.68, 1.95, 0.0);
    vec3 elbow = mix(shl, hand, 0.5) + vec3(0.15, -0.15, -0.1);
    float arms = min(sdTaper(m, shl, elbow, 0.25, 0.21), sdTaper(m, elbow, hand, 0.21, 0.19));
    fur = min(fur, sdTaper(m, mix(elbow, hand, 0.74), mix(elbow, hand, 0.9), 0.245, 0.245));
    if(fur < 0.12) fur -= 0.03*noise(q*16.0);                     // fluff, only worked out near the fur itself
    vec3 fd = normalize(hand - elbow);
    vec3 mq = m - hand - fd*0.1;
    float mitt = length(mq) - 0.24;
    if(mitt < 0.2){ vec3 sdv = normalize(cross(fd, vec3(0.0, 0.0, 1.0)) + vec3(1e-4)); mitt = smin(length(mq*vec3(1.0, 0.85, 1.0)) - 0.2, sdTaper(mq, sdv*0.12, sdv*0.2 + fd*0.12, 0.08, 0.06), 0.04); }
    // the head: some spin round and round, the rest throw their heads back laughing
    vec3 hq = q - vec3(0.0, 2.55, 0.05);
    float head = 1e5, nose = 1e5, eyes = 1e5, lid = 1e5, beard = 1e5, mouthIn = 1e5, teeth = 1e5, hatC = 1e5;
    float headB = length(q - vec3(0.0, 2.85, -0.1)) - 1.15;          // everything above the shoulders fits in here
    if(headB > 0.3){ head = headB; }
    else {
      float spin = step(0.72, h);
      hq.xz = rot(spin*t*5.0 + (1.0 - spin)*0.4*sin(t*2.0 + h*9.0))*hq.xz;
      hq.yz = rot(-0.35*(0.5 + 0.5*laugh)*(1.0 - spin))*hq.yz;
      vec3 fq = vec3(abs(hq.x), hq.yz);
      head = smin(length(hq*vec3(1.0, 0.95, 1.0)) - 0.42, length(fq - vec3(0.19, -0.06, 0.3)) - 0.15, 0.08);   // round face, rosy cheeks
      nose = length((hq - vec3(0.0, 0.0, 0.44))*vec3(1.0, 0.9, 1.0)) - 0.11;
      // big staring eyes bulging out of their sockets, with only a sliver of lid
      vec3 eC = vec3(0.15, 0.12, 0.37);
      float eD = length(fq - eC);
      head = max(head, -(eD - 0.112));
      eyes = eD - 0.1;
      lid = max(eD - 0.11, eC.y + 0.075 - fq.y);
      // bushy brows hiked right up, and a curling moustache
      float brow = sdTaper(fq, vec3(0.05, 0.27 + 0.03*laugh, 0.42), vec3(0.28, 0.33 + 0.04*laugh, 0.3), 0.055, 0.035);
      float mous = smin(sdTaper(fq, vec3(0.0, -0.1, 0.48), vec3(0.2, -0.13, 0.4), 0.065, 0.05), sdTaper(fq, vec3(0.2, -0.13, 0.4), vec3(0.31, -0.02, 0.31), 0.05, 0.018), 0.03);
      float hair = min(brow, mous);
      if(hair < 0.06) hair -= 0.015*noise(hq*25.0);
      fur = min(fur, hair);
      // the beard, with a laughing mouth gaping open in it, teeth and all
      float open = 0.5 + 0.5*laugh;
      vec3 mo = hq - vec3(0.0, -0.24, 0.44);
      float mouthHole = (length(mo/vec3(0.17, 0.05 + 0.08*open, 0.24)) - 1.0)*0.05;
      beard = max(length((hq - vec3(0.0, -0.32, 0.18))*vec3(1.0, 0.8, 1.2)) - 0.44, hq.y + 0.08);
      if(beard < 0.1) beard += 0.03*noise(hq*vec3(10.0, 4.0, 10.0));
      beard = max(beard, -mouthHole);
      head = max(head, -mouthHole);
      mouthIn = length(hq - vec3(0.0, -0.24, 0.27)) - 0.16;
      teeth = sdBox(mo - vec3(0.0, 0.035 + 0.04*open, -0.07), vec3(0.12, 0.028, 0.05));
      teeth = min(teeth, sdBox(mo - vec3(0.0, -0.04 - 0.04*open, -0.08), vec3(0.1, 0.022, 0.05)));
      // the hat: fur brim, floppy cone, fluffy pompom
      vec3 hat = hq - vec3(0.0, 0.27, -0.05);
      float flop = sin(t*4.0 + h*5.0);
      vec3 mid = vec3(0.15*flop, 0.55, -0.15);
      vec3 tip = mid + vec3(0.35*flop, 0.15, -0.45);
      hatC = smin(sdTaper(hat, vec3(0.0), mid, 0.44, 0.24), sdTaper(hat, mid, tip, 0.24, 0.05), 0.06);
      float hf = min(length(vec2(length(hat.xz) - 0.44, hat.y)) - 0.1, length(hat - tip) - 0.15);
      if(hf < 0.1) hf -= 0.028*noise(hat*15.0);
      fur = min(fur, hf);
    }
    float d = coat;
    if(arms < d){ d = arms; part = 1.0; }
    if(belt < d){ d = belt; part = 2.0; }
    if(boots < d){ d = boots; part = 2.0; }
    if(legs < d){ d = legs; part = 1.0; }
    if(mitt < d){ d = mitt; part = 2.2; }
    if(buckle < d){ d = buckle; part = 2.6; }
    if(hatC < d){ d = hatC; part = 1.5; }
    if(head < d){ d = head; part = 3.0; }
    if(lid < d){ d = lid; part = 3.3; }
    if(mouthIn < d){ d = mouthIn; part = 7.0; }
    if(beard < d){ d = beard; part = 4.0; }
    if(fur < d){ d = fur; part = 4.0; }
    if(nose < d){ d = nose; part = 5.0; }
    if(eyes < d){ d = eyes; part = 6.0; }
    if(teeth < d){ d = teeth; part = 8.0; }
    gLoc2 = hq;
    return d*0.9;
  }
  float sdSantas(vec3 p){
    float d = p.y + 3.0 - 0.15*noise(vec3(p.xz*0.4, 0.0)); gInf = vec4(0.0); gLoc = p;
    const float c = 7.0;
    vec2 id = floor(p.xz/c); vec3 q = p; q.xz = mod(p.xz, c) - c*0.5;
    float edge = max(c*0.5 - max(abs(q.x), abs(q.z)), 0.0);
    float h = hash2(id), kind = hash2(id*1.7 + 2.3), t = uTime;
    { vec2 cw = (id + 0.5)*c*uScale; if(abs(cw.x - pathXY(cw.y).x) < 6.0) return min(d, edge + 1.2); }   // an aisle down your path
    if(kind < 0.75){
      vec3 sq = q; sq.y = p.y + 3.0;
      sq.y -= 1.6*abs(sin(t*2.6 + h*11.0))*step(0.45, fract(h*7.0));   // some bounce up and down
      sq.x += 0.12*sin(t*43.0 + h*9.0)*step(0.6, fract(h*17.0));        // some can't stop shaking
      float sc = 1.3 + 0.7*fract(h*13.0);
      sq /= sc;
      vec2 cell = (id + 0.5)*c;
      vec3 cs = (cameraPosition - vec3(0.0, uDescent.z, 0.0))/uScale;
      float ang = atan(cs.x - cell.x, cs.z - cell.y);
      ang += step(0.85, fract(h*3.0))*t*3.0;                               // and some whirl round
      sq.xz = rot(-ang)*sq.xz;
      float part;
      float e = sdSanta(sq, h, part)*sc;
      if(e < d){ d = e; gInf = vec4(10.0 + part, h, sc, 0.0); gLoc = sq; }
    } else if(kind < 0.9){
      vec3 g = q - vec3(0.0, -3.0, 0.0);
      float ch = sdBox(g - vec3(0.0, 1.8, 0.0), vec3(0.8, 1.8, 0.8));
      ch = max(ch, -sdBox(g - vec3(0.0, 3.6, 0.0), vec3(0.6, 0.6, 0.6)));
      float lip = sdBox(g - vec3(0.0, 3.5, 0.0), vec3(0.95, 0.15, 0.95));
      lip = max(lip, -sdBox(g - vec3(0.0, 3.6, 0.0), vec3(0.6, 0.6, 0.6)));
      float cd2 = min(ch, lip);
      if(cd2 < d){ d = cd2; gInf = vec4(1.0, h, 0.0, 0.0); gLoc = g; }
    }
    return min(d, edge + 1.2);
  }

  float sdWorld(vec3 p){
    // worlds built around the flight line stay at their own size
    if(uW == 1) return sdFir(p);
    if(uW == 5) return sdTinsel(p);
    if(uW == 7) return sdChimney(p);
    // the rest are scaled up so there's real space to fly through
    vec3 s = (p - vec3(0.0, uDescent.z, 0.0))/uScale; float d;
    if(uW == 0) d = sdCandy(s);
    else if(uW == 2) d = sdWorkshop(s);
    else if(uW == 3) d = sdGinger(s);
    else if(uW == 4) d = sdGlobes(s);
    else if(uW == 6) d = sdBaubles(s);
    else if(uW == 8) d = sdSnowland(s);
    else if(uW == 10) d = sdKillerTrees(s);
    else if(uW == 11) d = sdSantas(s);
    else d = sdGift(s);
    return d*uScale;
  }

  // The world collapsing in on itself (portal transitions). uCollapse 0..1.
  vec3 collapseP(vec3 p){
    float c = uCollapse;
    if(c < 0.001) return p;
    vec3 r = p - cameraPosition;
    float d = length(r);
    if(uCollapseKind == 0){
      r.xy = rot(c*d*0.12) * r.xy;
      float a = c*2.3;
      vec3 n = normalize(vec3(0.0, cos(a), -sin(a)));
      float s = dot(r, n) - mix(25.0, 2.0, c);
      if(s > 0.0) r -= 2.0*s*n;
    } else if(uCollapseKind == 1){
      r *= 1.0 + c*c*5.0;
      r = mix(r, r*60.0/max(dot(r, r), 0.5), smoothstep(0.2, 0.9, c));
    } else if(uCollapseKind == 2){
      float n = 3.0 + floor(c*14.0);
      float seg = TAU/n, an = atan(r.y, r.x), l = length(r.xy);
      an = abs(mod(an + c*2.0, seg) - seg*0.5);
      r.xy = vec2(cos(an), sin(an))*l*(1.0 + c*2.0);
      r.z *= 1.0 + c*3.0;
    } else {
      r.xz = rot(c*c*9.0/(1.0 + d*0.06)) * r.xz;
      r.y += c*c*d*0.4;
      r.xy = rot(c*d*0.05) * r.xy;
    }
    return cameraPosition + r;
  }
  vec3 collapseDir(vec3 rd){
    float c = uCollapse;
    if(c < 0.001) return rd;
    rd.xy = rot(c*c*7.0*(1.2 + rd.z)) * rd.xy;
    rd.xz = rot(c*c*3.0*rd.y) * rd.xz;
    return normalize(rd);
  }
  vec3 warpSpace(vec3 p){
    p = collapseP(p);
    if(uMelt > 0.001) p += uMelt*1.1*sin(p.yzx*0.45 + uTime*vec3(0.7, 0.5, 0.6));
    return p;
  }
  float wave(vec3 p){
    if(uWaveAge > 8.0) return 0.0;
    float r = length(p - uWaveOrigin);
    float f = r - uWaveAge*13.0;
    return sin(r*2.2 - uWaveAge*9.0) * exp(-f*f*0.12) * exp(-uWaveAge*0.45) * 0.9;
  }
  float map(vec3 p){
    float d = sdWorld(warpSpace(p)) + wave(p);
    if(uPathOn > 0.5){
      float room = uCorridor*(1.0 + uChamber*(0.5 + 0.5*sin(p.z*0.021 + 1.3*sin(p.z*0.007))));
      d = max(d, room - length((p.xy - pathXY(p.z))*vec2(1.0, 1.25)));
    }
    return max(d, uBubble - length(p - cameraPosition));
  }

  // ======================= lighting and materials =======================
  vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
  const vec3 KEY = vec3(0.3487, 0.8468, 0.3985);
  vec3 envL(vec3 d){
    vec3 top = mix(vec3(0.62, 0.72, 0.95), lin(dpal(uHue + 0.55)), 0.4);
    vec3 bot = lin(dpal(uHue + 0.05))*0.12;
    vec3 c = mix(bot, top, smoothstep(-0.5, 0.9, d.y))*0.75;
    c += vec3(1.0, 0.92, 0.82)*pow(max(dot(d, KEY), 0.0), 24.0)*5.0;
    c += vec3(1.0, 0.25, 0.15)*pow(max(dot(d, normalize(vec3(-0.8, 0.15, -0.5))), 0.0), 6.0)*2.0;   // red rim
    c += vec3(0.2, 1.0, 0.45)*pow(max(dot(d, normalize(vec3(0.7, -0.25, 0.6))), 0.0), 6.0)*1.2;    // green rim
    return c;
  }
  float glitter(vec3 q, float dens){
    // a tiny round glint at a random spot in some cells (not the whole cell, which reads as a square)
    vec3 g = floor(q*dens), fq = fract(q*dens) - 0.5;
    float h = hash(g);
    if(h < 0.9) return 0.0;
    vec3 o = vec3(hash(g + 1.3), hash(g + 2.7), hash(g + 4.1)) - 0.5;
    return smoothstep(0.16, 0.02, length(fq - o*0.6))*(0.6 + 0.4*sin(uTime*6.0 + h*90.0))*1.6;
  }
  struct Mat { vec3 alb; float rough; float metal; float sss; vec3 emit; };
  Mat material(vec3 p, vec3 n, float f, float ndv){
    Mat m; m.alb = vec3(0.8); m.rough = 0.4; m.metal = 0.0; m.sss = 0.0; m.emit = vec3(0.0);
    float k = kick();
    vec3 acc = lin(dpal(f + 0.4));
    float part = gInf.x;
    vec3 RED = vec3(0.55, 0.01, 0.018), WHITE = vec3(0.68, 0.66, 0.64), GREEN = vec3(0.01, 0.28, 0.07), GOLD = vec3(1.0, 0.7, 0.3);
    if(uW == 0){
      if(part < 0.5){
        vec3 wp = p/uScale; m.alb = vec3(0.3, 0.34, 0.45)*(0.8 + 0.3*noise(wp*1.5)); m.rough = 0.55; m.sss = 0.15; m.emit = vec3(0.7, 0.85, 1.0)*glitter(wp, 12.0)*0.8;
        // late in the night, blood pools in the snow at the foot of each cane
        float bloodG = smoothstep(0.45, 0.85, uMad);
        if(bloodG > 0.0 && gInf.w > 0.0){
          float pr = (0.7 + 1.6*fract(gInf.w*7.31))*bloodG*(0.8 + 0.4*noise(vec3(gLoc.xz*1.7, gInf.w*9.0)));
          if(length(gLoc.xz) < pr){ m.alb = vec3(0.14, 0.0, 0.005); m.rough = 0.04; m.sss = 0.0; m.emit = vec3(0.0); }
        }
      }
      else if(part < 1.5){
        float st = sin(gInf.z*2.0 + gInf.y*4.0);
        vec3 stripe = mix(WHITE, RED, smoothstep(-0.2, 0.2, st));
        stripe = mix(stripe, GREEN*1.4, smoothstep(0.93, 0.98, sin(gInf.z*2.0 + gInf.y*4.0 + 1.3)));
        m.alb = stripe; m.rough = 0.12; m.sss = 0.45;
        m.emit = lin(dpal(f))*pow(1.0 - ndv, 3.0)*(0.3 + 1.2*k);
        // blood runs back up from the spike's point in ragged streaks
        float bloodC = smoothstep(0.42, 0.8, uMad);
        if(bloodC > 0.0){
          float topH = 2.0 + 3.0*gInf.w, RH = 0.85 + 0.35*gInf.w;
          float tipAl = topH + PI*RH + 0.8 + 3.0*smoothstep(0.35, 0.7, uMad);
          float hh = fract(sin(floor(gInf.z*3.0)*12.9898 + gInf.w*78.2)*43758.5453);
          bool onSpike = gInf.y > tipAl - (0.4 + 2.2*hh*hh)*bloodC;
          bool downShaft = gInf.y < topH && gInf.y > topH - (0.4 + 4.0*hh*hh*hh)*bloodC;   // and down the shaft from the hook
          if(onSpike || downShaft){ m.alb = vec3(0.17, 0.0, 0.006); m.rough = 0.05; m.sss = 0.0; m.emit = vec3(0.0); }
        }
      } else if(part < 2.5){
        float sw = sin(gInf.y*3.0 + gInf.z*5.0 - uTime*0.5);
        m.alb = lin(dpal(gInf.w + 0.2*floor(sw*2.0 + 2.0)))*0.9; m.alb = mix(m.alb, WHITE, smoothstep(0.6, 0.8, sw)); m.rough = 0.1; m.sss = 0.6;
        m.emit = acc*smoothstep(0.85, 1.0, sw)*(0.4 + 2.0*k);
      } else { m.alb = vec3(0.9, 0.86, 0.75); m.rough = 0.5; }
    } else if(uW == 1){
      if(part < 0.5){
        float frost = smoothstep(0.55, 0.8, noise(gLoc*3.0));
        m.alb = mix(vec3(0.015, 0.12, 0.04), vec3(0.75, 0.85, 0.9), frost*0.6); m.rough = 0.6; m.sss = 0.5;
        float tw = noise(gLoc*vec3(2.5, 6.0, 6.0) + gInf.y*10.0);
        float bulb = smoothstep(0.82, 0.88, tw);
        m.emit = lin(xpal(floor(tw*30.0)/6.0 + gInf.y))*bulb*(1.4 + 0.8*sin(uTime*3.0 + gInf.z*2.0 + gInf.y*20.0))*2.0;
      } else if(part < 1.5){
        m.alb = lin(xpal(gInf.y*3.0 + uHue)); m.metal = 1.0; m.rough = 0.1;
        m.emit = lin(xpal(gInf.y*3.0 + uHue))*pow(1.0 - ndv, 4.0)*(0.5 + 2.0*k);
      } else { m.alb = GOLD; m.metal = 1.0; m.rough = 0.25; }
    } else if(uW == 2){
      if(part < 7.5){ float pl = fract(gLoc.x*0.7); m.alb = mix(vec3(0.12, 0.05, 0.02), vec3(0.2, 0.09, 0.035), noise(gLoc*vec3(0.3, 1.0, 3.0)))*(0.6 + 0.4*smoothstep(0.0, 0.05, pl)); m.rough = 0.5; }
      else if(part < 8.5){ m.alb = vec3(0.25, 0.12, 0.05); m.rough = 0.7; }
      else if(part < 9.5){
        float ev = smoothstep(0.55, 0.9, uMad);
        float flick = mix(0.85 + 0.15*sin(uTime*13.0 + gLoc.x), step(0.25, fract(sin(floor(uTime*9.0) + gLoc.x*3.1)*43.7)), ev*0.8);
        m.alb = vec3(1.0); m.emit = mix(vec3(1.0, 0.75, 0.35), vec3(1.0, 0.08, 0.03), ev)*4.0*flick;
      }
      else if(part < 19.5){
        float ep = part - 10.0, hsh = gInf.y;
        float ev = smoothstep(0.5, 0.85, uMad);
        vec3 tunic = mix(GREEN*1.6, RED, step(0.7, fract(hsh*7.0)));
        vec3 trim = mix(RED, GREEN*1.6, step(0.7, fract(hsh*7.0)));
        vec3 skin = mix(vec3(0.78, 0.44, 0.31), mix(vec3(0.6, 0.45, 0.4), vec3(0.45, 0.55, 0.38), 0.35 + 0.2*sin(hsh*30.0)), ev);
        vec3 l = gLoc;
        if(ep > 8.5){ m.alb = WHITE*1.25*(0.8 + 0.35*noise(l*30.0)); m.rough = 0.95; m.sss = 0.4; }          // fur
        else if(ep > 7.5){
          // the eyes: friendly brown-green irises with a catchlight; later bloodshot, with red glowing slit pupils
          vec3 hq = gLoc2;
          vec3 el = vec3(abs(hq.x), hq.yz) - vec3(0.17, 0.07, 0.47);
          vec3 dir = normalize(el);
          vec3 g = normalize(vec3(0.12*sin(uTime*1.7 + hsh*20.0), 0.08*cos(uTime*1.3 + hsh*11.0), 1.0));
          float ca = dot(dir, g);
          float veins = smoothstep(0.04, 0.0, abs(noise(el*45.0) - 0.5))*smoothstep(0.9, 0.5, ca);
          m.alb = mix(vec3(0.95, 0.93, 0.9), vec3(0.75, 0.05, 0.05), veins*(0.25 + 0.7*ev)); m.rough = 0.05; m.sss = 0.0;
          vec3 iris = mix(mix(vec3(0.3, 0.45, 0.12), vec3(0.4, 0.22, 0.08), hsh), vec3(0.9, 0.05, 0.02), ev);
          if(ca > 0.86){ m.alb = iris*(0.6 + 0.4*smoothstep(0.86, 0.95, ca)); m.emit = vec3(1.0, 0.06, 0.02)*ev*4.0; }
          float slit = abs(dot(dir - g*ca, vec3(1.0, 0.0, 0.0)));
          if(ca > mix(0.955, 0.86, ev) && (ev < 0.5 || slit < 0.05)){ m.alb = vec3(0.01); m.emit = vec3(0.0); }
        }
        else if(ep > 6.5){ m.alb = vec3(0.8, 0.82, 0.85); m.metal = 1.0; m.rough = 0.12; if(l.y > 0.0 && fract(hsh*5.0) > 0.4){ float bl = noise(l*9.0); if(bl > 0.55) { m.alb = vec3(0.35, 0.0, 0.01); m.metal = 0.0; m.rough = 0.2; } } }
        else if(ep > 5.5){ m.alb = mix(trim*0.8, vec3(0.16, 0.07, 0.03), 0.4); m.rough = 0.3; }                      // shoes
        else if(ep > 4.5){ m.alb = GOLD; m.metal = 1.0; m.rough = 0.22; m.emit = GOLD*0.3*k; }                         // bells
        else if(ep > 3.75){ m.alb = mix(trim, tunic, step(0.5, fract(hsh*3.0)))*(0.85 + 0.2*(0.5 + 0.5*sin(atan(gLoc2.z, gLoc2.x)*30.0))); m.rough = 0.85; m.sss = 0.2; }   // knitted hat
        else if(ep > 2.85){
          m.alb = skin; m.rough = 0.45; m.sss = 0.85;
          vec3 hq = gLoc2;
          if(ep < 3.05 && hq.z > 0.0){
            float th = atan(hq.x, hq.z), ph = asin(clamp(hq.y/max(length(hq), 1e-3), -1.0, 1.0));
            // rosy cheeks, fading as the night goes on
            m.alb = mix(m.alb, vec3(0.95, 0.4, 0.38), smoothstep(0.22, 0.05, length(vec2(abs(th) - 0.54, ph + 0.33)))*0.7*(1.0 - ev));
            // the mouth: a small smile that widens into a grin full of sharp teeth
            float wdt = mix(0.4, 0.85, ev);
            float gm = ph + mix(0.52, 0.58, ev) - mix(0.55, 0.25, ev)*th*th;
            float thick = mix(0.03, 0.07, ev)*smoothstep(wdt, wdt*0.6, abs(th));
            if(abs(th) < wdt && abs(gm) < thick){
              m.alb = vec3(0.25, 0.01, 0.02); m.rough = 0.3; m.sss = 0.0;
              float tooth = abs(fract(th*11.0) - 0.5)*2.0;
              if(ev > 0.3 && abs(gm)/thick > tooth*0.9) m.alb = vec3(0.95, 0.93, 0.8);
            }
            // brows: raised and happy, then slanted down into a scowl
            vec2 eb = vec2(abs(th) - 0.4, ph - 0.36 + 0.06*ev);
            float by = eb.y - mix(-0.08, 0.5, ev)*eb.x;
            if(abs(eb.x) < 0.12 && abs(by) < 0.022) m.alb = vec3(0.35, 0.18, 0.08)*(1.0 - 0.7*ev);
          }
        }
        else if(ep > 2.6){ m.alb = GOLD; m.metal = 1.0; m.rough = 0.25; }                                              // buckle
        else if(ep > 2.4){ m.alb = vec3(0.06, 0.035, 0.02); m.rough = 0.35; }                                         // belt
        else if(ep > 1.5){ m.alb = mix(WHITE, trim, step(0.5, fract(l.y*6.0))); m.rough = 0.8; m.sss = 0.2; }         // striped stockings
        else if(ep > 1.1){ m.alb = trim; m.rough = 0.8; m.sss = 0.2; }                                                // collar
        else {
          // the tunic: ribbed knit, with gold trim along the pointed hem
          float rib = 0.5 + 0.5*sin(atan(l.z, l.x)*36.0);
          m.alb = tunic*(0.82 + 0.22*rib); m.rough = 0.85; m.sss = 0.3;
          float hemPts = 0.14*abs(sin(atan(l.z, l.x)*4.0 + hsh*3.0));
          if(l.y - 0.9 - hemPts < 0.07 && l.y < 1.4) { m.alb = GOLD*0.9; m.metal = 0.6; m.rough = 0.35; }
        }
      } else {
        // presents: wrapping paper and a ribbon cross
        vec3 l = gLoc;
        vec3 paper = lin(xpal(gInf.y*2.0 + 0.1));
        float pat = step(0.5, fract((l.x + l.y + l.z)*3.0));
        m.alb = mix(paper, paper*0.4 + WHITE*0.3, pat*0.6); m.rough = 0.35;
        vec3 al = abs(l);
        if(min(al.x, al.z) < 0.12 && al.y < 1.01) { m.alb = lin(xpal(gInf.y*2.0 + 0.5))*1.2; m.metal = 0.6; m.rough = 0.2; }
      }
    } else if(uW == 3){
      vec3 l = gLoc;
      if(part < 0.5){
        float fl = noise(vec3(l.xz*0.7, uTime*0.3) + vec3(uTime*0.2, 0.0, 0.0));
        m.alb = mix(vec3(0.1, 0.02, 0.002), vec3(0.34, 0.1, 0.008), fl); m.rough = 0.04; m.sss = 0.4;
        m.emit = vec3(0.6, 0.2, 0.02)*pow(1.0 - ndv, 3.0)*0.6 + acc*smoothstep(0.75, 0.8, fl)*0.3;
      } else if(part < 1.5){
        float H = gInf.z;
        m.alb = mix(vec3(0.24, 0.08, 0.02), vec3(0.34, 0.13, 0.04), noise(l*6.0)); m.rough = 0.75;
        // piped icing along the edges and at the syrup line
        float edge = min(abs(abs(l.x) - 1.2), abs(abs(l.z) - 1.0));
        float wav = 0.04*sin(l.y*18.0);
        if(edge < 0.08 + wav || abs(l.y - H + 0.1) < 0.06 + 0.03*sin(l.x*20.0 + l.z*20.0)) m.alb = WHITE;
        // windows glow
        vec2 wg = vec2(abs(l.x) > 1.0 ? l.z : l.x, l.y);
        vec2 wc = fract(wg*vec2(1.4, 1.1) + vec2(0.5, 0.0)) - 0.5;
        if(abs(wc.x) < 0.18 && abs(wc.y) < 0.22 && l.y > gInf.w + 0.4 && l.y < H - 0.25){
          float lit = step(0.3, hash2(floor(wg*vec2(1.4, 1.1)) + gInf.y*7.0));
          m.alb = vec3(0.05); m.emit = vec3(1.0, 0.65, 0.2)*3.0*lit*(0.85 + 0.15*sin(uTime*7.0 + gInf.y*30.0));
          if(abs(wc.x) < 0.02 || abs(wc.y) < 0.02) { m.emit *= 0.1; m.alb = WHITE; }
        }
      } else if(part < 2.5){
        float sh = step(0.5, fract(l.x*4.0 + floor(l.z*4.0)*0.5));
        m.alb = mix(vec3(0.85, 0.2, 0.25), WHITE, sh*0.0) ; m.alb = mix(lin(xpal(gInf.y*4.0)), WHITE, 0.3 + 0.4*sh); m.rough = 0.3; m.sss = 0.3;
        if(n.y > 0.5) { m.alb = WHITE; m.sss = 0.5; m.emit = vec3(0.6, 0.8, 1.0)*glitter(l, 20.0)*0.5; }
      } else if(part < 3.5){ m.alb = WHITE; m.rough = 0.15; m.sss = 0.7; }
      else if(part < 4.5){
        m.alb = lin(xpal(gInf.y*5.0 + 0.05))*0.6; m.rough = 0.25; m.sss = 0.5;
        m.emit = lin(xpal(gInf.y*5.0 + 0.05))*0.25*(0.6 + k) + vec3(1.0)*glitter(l, 25.0)*0.6;
      } else if(part < 5.5){ float st = sin(atan(l.z, l.x)*2.0 + l.y*6.0); m.alb = mix(WHITE, vec3(0.7, 0.02, 0.03), smoothstep(-0.2, 0.2, st)); m.rough = 0.15; }
      else { m.alb = vec3(1.0); m.emit = vec3(1.0, 0.7, 0.3)*5.0; }
    } else if(uW == 4){
      vec3 l = gLoc;
      if(part < 0.5){ m.alb = vec3(0.12, 0.05, 0.02); m.rough = 0.25; m.metal = 0.0; if(abs(l.y + gInf.z*0.9 + 0.35) > 0.42) { m.alb = GOLD; m.metal = 1.0; m.rough = 0.2; } }
      else if(part < 1.5){ m.alb = vec3(0.6, 0.64, 0.72); m.rough = 0.65; m.sss = 0.3; m.emit = vec3(0.7, 0.85, 1.0)*glitter(l, 18.0); }
      else if(part < 2.5){
        m.alb = vec3(0.02, 0.2, 0.06); m.rough = 0.6; m.sss = 0.4;
        float tw = noise(l*5.0 + gInf.y*10.0);
        m.emit = lin(xpal(floor(tw*25.0)/6.0))*smoothstep(0.8, 0.86, tw)*(2.0 + sin(uTime*4.0 + tw*40.0));
        if(n.y > 0.55) m.alb = vec3(0.6, 0.64, 0.72);
      }
      else if(part < 3.5){ m.alb = GOLD; m.metal = 1.0; m.emit = vec3(1.0, 0.8, 0.3)*(2.0 + 2.0*k); }
      else if(part < 4.5){ m.alb = vec3(0.95, 0.96, 1.0); m.rough = 0.7; m.sss = 0.6; }
      else if(part < 5.5){ m.alb = vec3(1.0, 0.35, 0.02); m.rough = 0.5; }
      else if(part < 6.5){ m.alb = vec3(0.02); m.rough = 0.3; }
      else if(part < 7.5){ m.alb = vec3(0.5, 0.2, 0.08); m.rough = 0.7; if(fract(l.x*2.5) < 0.3 && l.y > -gInf.z*0.42 + 0.6) m.emit = vec3(1.0, 0.7, 0.3)*2.0; }
      else { m.alb = vec3(0.95); m.rough = 0.6; m.sss = 0.5; }
    } else if(uW == 5){
      float band = mod(floor(gInf.y*24.0/PI), 4.0);
      vec3 tc = band < 0.5 ? vec3(0.9, 0.05, 0.08) : band < 1.5 ? GOLD : band < 2.5 ? vec3(0.05, 0.75, 0.25) : vec3(0.9, 0.92, 1.0);
      tc = mix(tc, lin(dpal(f)), 0.25);
      if(part < 0.5){
        m.alb = tc; m.metal = 1.0; m.rough = 0.18;
        float gl = hash(vec3(floor(gInf.y*40.0), floor(gLoc.y*6.0), 0.0));
        m.emit = tc*step(0.9, gl)*(0.5 + 0.5*sin(uTime*8.0 + gl*80.0))*3.0 + tc*pow(0.5 + 0.5*sin(gLoc.y*1.2 - uTime*4.0), 24.0)*2.0;
      } else if(part < 1.5){
        vec3 bc = lin(xpal(hash(vec3(gInf.z, 1.0, 2.0)) + uHue));
        m.alb = bc; m.metal = 1.0; m.rough = 0.08; m.emit = bc*pow(1.0 - ndv, 3.0)*(0.6 + 2.5*k);
      } else { m.alb = GOLD; m.metal = 1.0; m.rough = 0.3; m.emit = vec3(1.0, 0.7, 0.3)*0.4; }
    } else if(uW == 6){
      if(part < 1.5){
        float hsh = gInf.y;
        vec3 bc = lin(xpal(hsh*5.0 + uHue));
        m.alb = mix(bc, vec3(0.95), 0.08); m.metal = 1.0; m.rough = 0.05;
        // glitter bands and painted swirls
        vec3 l = gLoc;
        float bandY = abs(fract(l.y*1.6 + hsh) - 0.5);
        if(bandY < 0.06){ m.alb = GOLD; m.rough = 0.35; m.emit = vec3(1.0, 0.8, 0.4)*glitter(l, 40.0)*1.5; }
        float sw = sin(atan(l.z, l.x)*5.0 + l.y*6.0 + hsh*20.0);
        if(gInf.z > 0.45 && gInf.z < 0.75 && sw > 0.8){ m.alb = vec3(0.95, 0.95, 0.9); m.metal = 0.0; m.rough = 0.4; }
        m.emit += bc*pow(1.0 - ndv, 4.0)*(0.3 + 1.5*k);
      } else { m.alb = vec3(0.95, 0.85, 0.6); m.metal = 1.0; m.rough = 0.3; }
    } else if(uW == 7){
      if(part < 0.5){
        float soot = smoothstep(0.3, 0.8, noise(gLoc*vec3(0.6, 0.25, 1.0)));
        m.alb = mix(vec3(0.16, 0.03, 0.015), vec3(0.26, 0.07, 0.03), gInf.y)*(1.0 - 0.8*soot);
        if(gInf.z > 0.02) m.alb = vec3(0.09, 0.08, 0.07)*(1.0 - 0.6*soot);
        m.rough = 0.85;
        m.emit = vec3(1.0, 0.22, 0.02)*step(0.985, gInf.y)*smoothstep(0.35, 0.8, noise(gLoc*vec3(4.0, 4.0, 4.0) + uTime*0.5))*(0.5 + 0.5*sin(uTime*3.0 + gInf.y*50.0))*0.6;
      } else {
        float cuff = step(0.35, gInf.z);
        m.alb = mix(mix(RED*1.3, GREEN*1.5, step(0.5, gInf.y)), WHITE, cuff); m.rough = 0.85; m.sss = 0.3;
        if(cuff < 0.5 && fract(gLoc.z*3.0 + gLoc.y*2.0) < 0.2) m.alb = WHITE;
      }
    } else if(uW == 8){
      if(part < 0.5){ m.alb = vec3(0.4, 0.46, 0.62); m.rough = 0.6; m.sss = 0.15; m.emit = vec3(0.7, 0.85, 1.0)*glitter(gLoc, 2.5)*1.2; }
      else if(part < 1.5){
        m.alb = vec3(0.01, 0.12, 0.05); m.rough = 0.7; m.sss = 0.3;
        if(n.y > 0.35 + 0.2*noise(gLoc*2.0)) m.alb = vec3(0.45, 0.5, 0.65);
        float tw = noise(gLoc*1.6 + gInf.y*20.0);
        if(gInf.y > 0.45) m.emit = lin(xpal(floor(tw*25.0)/6.0))*smoothstep(0.8, 0.85, tw)*(2.5 + 1.5*sin(uTime*3.0 + tw*50.0));
        if(gInf.z > 0.97) m.emit = vec3(1.0, 0.8, 0.3)*5.0;
      } else { m.alb = vec3(0.2, 0.1, 0.05); m.rough = 0.9; }
    } else if(uW == 10){
      vec3 l = gLoc;
      float fireF = 0.75 + 0.25*sin(uTime*9.0 + gInf.y*20.0)*sin(uTime*4.3);
      if(part < 0.5){ m.alb = vec3(0.13, 0.13, 0.17)*(0.8 + 0.3*noise(p*0.8)); m.rough = 0.6; m.sss = 0.1; }   // dirty, trampled snow
      else if(part < 1.5 || part > 4.5 && part < 5.5){
        float needle = noise(vec3(l.x*9.0, l.y*2.0, l.z*9.0) + vec3(0.0, atan(l.z, l.x)*3.0, 0.0));
        m.alb = mix(vec3(0.004, 0.045, 0.02), vec3(0.02, 0.12, 0.05), needle); m.rough = 0.75; m.sss = 0.25;
        if(n.y > 0.7 + 0.15*noise(l*2.0)) m.alb = vec3(0.25, 0.27, 0.34);    // snow only on the tops of the boughs
        if(part < 1.5){
          float tw = noise(l*1.4 + gInf.y*20.0);
          // fairy lights gone wrong: red, flickering
          m.emit = mix(vec3(1.0, 0.05, 0.02), vec3(1.0, 0.6, 0.1), step(0.7, fract(tw*13.0)))*smoothstep(0.8, 0.85, tw)*(1.5 + 2.0*step(0.4, fract(sin(floor(uTime*8.0) + tw*90.0)*43.7)));
        }
      }
      else if(part < 2.5){ m.alb = vec3(0.1, 0.05, 0.025)*(0.6 + 0.6*noise(l*vec3(3.0, 14.0, 3.0))); m.rough = 0.9; }   // bark
      else if(part < 3.5){ m.alb = vec3(0.05, 0.01, 0.0); m.rough = 0.9; m.emit = mix(vec3(1.0, 0.45, 0.06), vec3(0.9, 0.08, 0.01), noise(l*3.0 + vec3(0.0, uTime*2.0, 0.0)))*1.3*fireF; }      // the fire inside
      else if(part < 4.5){ m.alb = vec3(0.75, 0.85, 0.95); m.rough = 0.08; m.sss = 0.6; m.emit = vec3(1.0, 0.3, 0.05)*0.25*fireF; }   // icicle teeth
      else if(part > 6.5){
        // cracked baubles: dull red and gold glass, split by dark cracks
        vec3 bc = mix(vec3(0.5, 0.02, 0.03), GOLD*0.7, step(0.5, fract(gInf.y*7.0 + floor(l.y)*0.37)));
        float crack = smoothstep(0.03, 0.0, abs(noise(l*6.0) - 0.5));
        m.alb = mix(bc, vec3(0.01), crack); m.metal = 0.8*(1.0 - crack); m.rough = 0.15;
      }
      else { m.alb = vec3(0.5, 0.0, 0.0); m.emit = vec3(1.0, 0.05, 0.02)*3.0*(0.6 + 0.4*sin(uTime*5.0)); }               // a red star on top
    } else if(uW == 11){
      if(part < 0.5){ m.alb = vec3(0.4, 0.42, 0.5); m.rough = 0.6; m.sss = 0.15; m.emit = vec3(0.8, 0.9, 1.0)*glitter(p/uScale, 6.0)*0.6; }
      else if(part < 9.5){
        vec3 l = gLoc;
        float row = floor(l.y*2.2), br = fract(l.x*1.2 + 0.5*mod(row, 2.0));
        m.alb = mix(vec3(0.3, 0.07, 0.04), vec3(0.4, 0.12, 0.06), hash2(vec2(row, floor(l.x*1.2 + 0.5*mod(row, 2.0)) + l.z*3.0)));
        if(fract(l.y*2.2) < 0.08 || br < 0.05) m.alb = vec3(0.5, 0.46, 0.42);
        if(l.y > 3.3) m.alb = vec3(0.55, 0.58, 0.68);
        m.rough = 0.85;
      } else {
        float ep = part - 10.0, hsh = gInf.y;
        vec3 l = gLoc;
        if(ep > 7.5){ m.alb = vec3(0.9, 0.86, 0.7); m.rough = 0.3; }                                                     // teeth
        else if(ep > 6.5){ m.alb = vec3(0.16, 0.01, 0.02); m.rough = 0.4; }                                              // inside the mouth
        else if(ep > 5.5){
          // bloodshot eyes, pinprick pupils darting about
          vec3 hq = gLoc2;
          vec3 el = vec3(abs(hq.x), hq.yz) - vec3(0.15, 0.12, 0.37);
          vec3 dir = normalize(el);
          vec3 g = normalize(vec3(0.3*sin(uTime*7.0 + hsh*30.0), 0.22*cos(uTime*5.0 + hsh*17.0), 1.0));
          float ca = dot(dir, g);
          float veins = smoothstep(0.05, 0.0, abs(noise(el*40.0) - 0.5))*smoothstep(0.92, 0.4, ca);
          m.alb = mix(vec3(0.95, 0.92, 0.88), vec3(0.8, 0.05, 0.05), veins*0.9); m.rough = 0.05;
          if(ca > 0.94){ m.alb = vec3(0.25, 0.4, 0.62); }
          if(ca > 0.985){ m.alb = vec3(0.0); }
        }
        else if(ep > 4.5){ m.alb = vec3(0.85, 0.2, 0.18); m.rough = 0.3; m.sss = 0.6; }                                 // the nose
        else if(ep > 3.5){ m.alb = WHITE*1.2*(0.8 + 0.35*noise(l*30.0)); m.rough = 0.95; m.sss = 0.4; }                 // fur, beard, brows
        else if(ep > 2.9){
          m.alb = vec3(0.8, 0.5, 0.4); m.rough = 0.45; m.sss = 0.75;                                                       // skin
          vec3 fq = vec3(abs(gLoc2.x), gLoc2.yz);
          m.alb = mix(m.alb, vec3(0.9, 0.3, 0.28), smoothstep(0.17, 0.05, length(fq - vec3(0.19, -0.06, 0.32)))*0.7);   // rosy cheeks
        }
        else if(ep > 2.5){ m.alb = GOLD; m.metal = 1.0; m.rough = 0.25; }                                                // buckle
        else if(ep > 2.1){ m.alb = vec3(0.03, 0.1, 0.05); m.rough = 0.8; }                                               // mittens
        else if(ep > 1.75){ m.alb = vec3(0.02, 0.015, 0.012); m.rough = 0.25; }                                         // belt and boots
        else { m.alb = vec3(0.62, 0.0, 0.012); m.rough = 0.75; m.sss = 0.08; m.emit = vec3(0.5, 0.02, 0.03)*0.4*pow(1.0 - ndv, 3.0); }   // deep red velvet coat and hat, with a soft sheen at the edges
      }
    } else {
      // wrapping paper at three scales; every small cube is a little present with a ribbon
      vec3 q = gLoc;
      vec3 ql = mod(q*3.0 + 1.0, 2.0) - 1.0;
      vec3 cid = floor(q*1.5 + 0.5);
      float hp = hash(cid + gInf.y*10.0);
      float pk = floor(fract(hp + uHue)*5.0);
      vec3 paper = pk < 1.0 ? RED*1.3 : pk < 2.0 ? GOLD*0.55 : pk < 3.0 ? GREEN*1.7 : pk < 4.0 ? vec3(0.55, 0.04, 0.22) : vec3(0.04, 0.12, 0.4);
      vec3 pq = q*9.0;
      float patt = hp < 0.33 ? step(0.5, fract((pq.x + pq.y + pq.z)*0.5))
                 : hp < 0.66 ? smoothstep(0.32, 0.26, length(fract(pq.xz + pq.y*0.5) - 0.5))
                 : step(0.5, fract(pq.x*0.5))*step(0.5, fract(pq.z*0.5 + pq.y*0.5));
      m.alb = mix(paper, WHITE*0.8, patt*0.6); m.rough = 0.35;
      vec3 aq = abs(ql);
      float rib = min(min(aq.x, aq.y), aq.z);
      if(min(aq.x, aq.z) < 0.16){ m.alb = lin(xpal(hp*3.0 + 0.4)); m.metal = 0.8; m.rough = 0.15; m.emit = m.alb*glitter(q, 60.0)*1.5; }
      vec3 bq = abs(q);
      if(min(bq.x, bq.z) < 0.09){ m.alb = GOLD; m.metal = 1.0; m.rough = 0.2; m.emit = GOLD*(0.15 + 0.8*k); }
    }
    return m;
  }
  float calcAO(vec3 p, vec3 n){
    float o = 0.0, s = 1.0;
    for(int i=0;i<5;i++){ float h = 0.04 + 0.2*float(i); o += (h - map(p + n*h))*s; s *= 0.7; }
    return clamp(1.0 - 1.4*o, 0.0, 1.0);
  }
  float softShadow(vec3 ro, vec3 rd){
    float res = 1.0, t = 0.06;
    for(int i=0;i<16;i++){
      float h = map(ro + rd*t);
      res = min(res, 9.0*h/t);
      t += clamp(h, 0.05, 0.7);
      if(res < 0.02 || t > 9.0) break;
    }
    return clamp(res, 0.0, 1.0);
  }
  vec3 calcNormal(vec3 p, float t){
    float eps = 0.0015 + 0.0012*t;
    vec2 e = vec2(eps, -eps);
    return normalize(e.xyy*map(p+e.xyy) + e.yyx*map(p+e.yyx) + e.yxy*map(p+e.yxy) + e.xxx*map(p+e.xxx));
  }
  // ornaments reflecting each other: one real bounce, shaded simply
  vec3 reflTrace(vec3 ro, vec3 rd){
    float t = 0.05; bool hit = false;
    for(int i=0;i<20;i++){
      float d = map(ro + rd*t);
      if(d < 0.004*t + 0.003){ hit = true; break; }
      t += d*0.9;
      if(t > 45.0) break;
    }
    if(!hit) return lin(sky(rd))*0.9;
    vec3 p = ro + rd*t;
    vec3 n = calcNormal(p, t*2.0);
    sdWorld(warpSpace(p));
    vec3 bc = gInf.x < 1.5 ? lin(xpal(gInf.y*5.0 + uHue)) : vec3(0.95, 0.85, 0.6);
    vec3 c = bc*(0.15 + 0.85*max(dot(n, KEY), 0.0))*1.6 + bc*envL(reflect(rd, n))*0.6 + bc*pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
    return mix(lin(sky(rd))*0.7, c, exp(-t*0.02));
  }
  vec3 fractalWorld(vec3 ro, vec3 rd){
    float t = 0.0, glow = 0.0, shell = 0.0, snow = 0.0, d = 1e3; bool hit = false;
    for(int i=0;i<120;i++){
      if(i >= uSteps){ hit = d < 0.004*t && !(uW == 4 && gShell < 0.25); break; }      // out of steps while skimming a surface: call it a hit, not a hole to the sky
      vec3 p = ro + rd*t;
      d = map(p);
      glow += 1.0/(1.0 + d*d*400.0);
      if(uW == 4 && gShell < 1.0){
        shell += exp(-gShell*25.0);
        if(gShell < 0.3 || length(gLoc) < gInf.z){ snow += pow(noise(gLoc*2.6 + vec3(0.0, uTime*0.7, 0.0)), 5.0)*min(d, 2.0); }
      }
      if(d < 0.0012*t + 0.0015){ hit = true; break; }
      t += d*0.75*(1.0 - 0.55*uCollapse);
      if(t > uFar) break;
    }
    vec3 p = ro + rd*t;
    vec3 q = warpSpace(p);
    float f = dot(q, vec3(0.03, 0.05, 0.02)) + uTime*0.02 + uHue + float(uW)*0.17;
    vec3 acc = lin(dpal(f + 0.4));
    vec3 sk = lin(sky(collapseDir(rd)));
    float fl = 0.8 + 0.2*sin(uTime*7.0)*sin(uTime*3.1 + 1.0);
    vec3 fogC = sk*0.6;
    if(uW == 7){ sk = lin(skyEmber(rd))*vec3(1.0, 0.6, 0.4)*1.4*fl; fogC = vec3(0.3, 0.06, 0.012)*fl; }       // the fire below
    if(uW == 10) fogC = vec3(0.012, 0.02, 0.03);                                             // a cold, black wood
    if(uW == 11) fogC = vec3(0.1, 0.015, 0.012);                                             // red murk
    if(uW == 2) fogC = mix(vec3(0.16, 0.07, 0.025), vec3(0.07, 0.006, 0.004), smoothstep(0.55, 0.9, uMad));   // warm workshop haze, later a dark red murk
    // the sky and the haze: dusk, then blood
    vec3 dusk = mix(vec3(1.0), vec3(0.5, 0.42, 0.62), smoothstep(0.25, 0.6, uMad));
    vec3 skyBad = mix(dusk, vec3(0.5, 0.07, 0.05), smoothstep(0.6, 0.95, uMad));
    if(uW != 7){ sk *= skyBad; fogC *= skyBad; }
    vec3 col = sk;
    if(hit){
      vec3 n = calcNormal(p, t);
      vec3 V = -rd;
      float ndv = max(dot(n, V), 0.0);
      sdWorld(q);                                  // refresh what was hit (part, local coords)
      Mat m = material(p, n, f, ndv);
      // as the night goes bad, colour drains toward rust and black, and every light turns red and starts to flicker
      // (the evil set pieces, the workshop, the killer trees, the Santas and the chimney, are already designed dark, so they take less of it)
      float setPiece = (uW == 2 || uW == 7 || uW == 10 || uW == 11 || (uW == 0 && gInf.x > 0.5)) ? 1.0 : 0.0;   // (the candy-cane weapons keep their colours)
      float rotA = smoothstep(0.35, 1.0, uMad)*(1.0 - 0.65*setPiece);
      float la = dot(m.alb, vec3(0.3, 0.55, 0.15));
      m.alb = mix(m.alb, la*vec3(0.75, 0.16, 0.13), rotA*0.7);          // rusty, dark, bloodless
      float le = dot(m.emit, vec3(0.3, 0.55, 0.15));
      float flick = 1.0 - smoothstep(0.5, 0.9, uMad)*0.8*step(0.55, hash(floor(vec3(uTime*7.0) + floor(p*0.25))));
      m.emit = mix(m.emit, le*vec3(1.6, 0.12, 0.05), smoothstep(0.3, 0.8, uMad)*(1.0 - 0.6*setPiece))*mix(flick, 1.0, setPiece*0.5);
      float ao = calcAO(p, n);
      float sh = uShadows > 0.5 ? softShadow(p + n*0.03, KEY) : mix(0.55, 1.0, ao);
      float ndl = dot(n, KEY);
      float diff = max((ndl + m.sss)/(1.0 + m.sss), 0.0);
      vec3 H = normalize(KEY + V);
      float ndh = max(dot(n, H), 0.0);
      float a = max(m.rough*m.rough, 0.004), a2 = a*a, dd = ndh*ndh*(a2 - 1.0) + 1.0;
      float D = min(a2/(3.14159*dd*dd), 150.0);
      vec3 F0 = mix(vec3(0.04), m.alb, m.metal);
      vec3 F = F0 + (1.0 - F0)*pow(1.0 - ndv, 5.0);
      vec3 keyC = (uW == 8 || uW == 1 || uW == 10) ? vec3(0.6, 0.7, 1.0)*1.6 : vec3(1.0, 0.92, 0.8)*2.6;   // moonlight on the night worlds
      if(uW == 2) keyC *= mix(vec3(1.0), vec3(0.55, 0.3, 0.28), smoothstep(0.55, 0.9, uMad));
      keyC *= mix(vec3(1.0), vec3(0.55, 0.62, 1.0), smoothstep(0.25, 0.6, uMad));       // the warm light cools at dusk
      keyC *= mix(vec3(1.0), vec3(1.0, 0.38, 0.32)*0.8, smoothstep(0.6, 1.0, uMad));   // then goes red
      vec3 surf = m.alb*(1.0 - m.metal)*diff*keyC*sh;
      surf += D*F*keyC*sh*max(ndl, 0.0)*0.25;
      surf += m.alb*(1.0 - m.metal)*envL(n)*0.45*ao;
      vec3 rf = reflect(rd, n);
      vec3 refl = (uW == 6 && uRefl > 0.5) ? reflTrace(p + n*0.06, rf) : envL(rf);
      surf += refl*F*mix(1.0, 0.15, m.rough)*mix(0.4, 1.0, ao);
      surf += m.alb*m.sss*acc*pow(1.0 - ndv, 2.0)*0.5*ao;
      if(uW == 7){
        // inside the chimney the only light is the fire below (ahead of you) and a little moonlight from the top
        vec3 toFire = normalize(vec3(0.0, -0.35, -1.0));
        float fd = max(dot(n, toFire)*0.6 + 0.4, 0.0);
        surf = m.alb*vec3(1.0, 0.42, 0.12)*2.0*fd*fl*ao*(0.4 + 0.6*exp(-t*0.02)) + m.alb*vec3(0.25, 0.3, 0.5)*0.25*ao;
        surf += D*F*vec3(1.0, 0.5, 0.2)*fl*0.3;
      }
      surf += m.emit;
      col = mix(fogC, surf, exp(-t*uFog));
    }
    col += acc*glow*0.0035;
    col += acc*exp(-abs(t - uKickAge*18.0))*exp(-uKickAge*2.2)*uPulse*0.9;
    if(uW == 4){
      vec3 badGlass = mix(vec3(1.0), vec3(0.9, 0.12, 0.06)*0.6, smoothstep(0.45, 0.9, uMad));   // late: the glass glows red, the snow inside is ash
      col += (vec3(0.6, 0.8, 1.0) + rainbow(dot(rd, vec3(0.5)) + uTime*0.05)*0.3)*shell*0.11*badGlass;
      col += vec3(0.9, 0.95, 1.0)*snow*0.1*badGlass;
    }
    if(uWaveAge < 8.0){
      float wr = length(p - uWaveOrigin) - uWaveAge*13.0;
      col += lin(mix(vec3(0.7, 0.9, 1.0), rainbow(uWaveAge*0.3 + t*0.05), 0.4))*exp(-wr*wr*0.3)*exp(-uWaveAge*0.4)*2.5;
    }
    return col;
  }

  void main(){
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vWorld - cameraPosition);
    vec3 rdView = rd;
    if(uFold > 0){
      vec3 f = uKAxis, r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(r, f);
      vec2 q = vec2(dot(rd, r), dot(rd, u));
      float seg = TAU/float(uFold), a = atan(q.y, q.x), l = length(q);
      a = abs(mod(a + uTime*0.06, seg) - seg*0.5) - seg*0.25;
      rd = normalize(r*cos(a)*l + u*sin(a)*l + f*dot(rd, f));
    }
    vec3 col = fractalWorld(ro, rd);
    float c = uCollapse;
    // the night going bad, over the whole picture:
    // early on extra rich and bright; at dusk the colour cools; late it drains to blood red and breathes
    float happy = 1.0 - smoothstep(0.05, 0.35, uMad);
    float lumC = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(vec3(lumC), col, 1.0 + 0.3*happy - 0.35*smoothstep(0.3, 0.7, uMad));
    col *= 1.0 + 0.15*happy;
    float mg = smoothstep(0.6, 1.0, uMad)*((uW == 2 || uW == 7 || uW == 10 || uW == 11) ? 0.45 : 1.0);
    col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2)))*vec3(1.4, 0.4, 0.35), mg*0.55);
    col = mix(col, col*col*1.8, mg*0.5);                                   // harsher: the shadows sink, only the glows survive
    col *= (1.0 - 0.3*mg)*(1.0 + 0.12*mg*sin(uTime*1.3));
    col *= 1.0 - 0.15*smoothstep(0.3, 0.6, uMad)*(1.0 - mg);               // dusk is a little dimmer
    // darkness closes in from the edges of your view
    vec3 camF = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    float edgeV = 1.0 - max(dot(rdView, camF), 0.0);
    col *= 1.0 - smoothstep(0.4, 1.0, uMad)*smoothstep(0.08, 0.45, edgeV)*0.7*(1.0 - uIsPortal);
    if(uIsPortal > 0.5){
      // a portal is a window into the next world: shown brighter, so it never reads as a dark hole,
      // with a ring of swirling golden light just inside the wreath
      col = col*1.8 + vec3(0.02, 0.012, 0.004);
      vec3 pr = vWorld - uPortalPos;
      float r = length(pr)/max(uPortalR, 1e-3);
      vec3 pR = normalize(cross(uPortalN, vec3(0.0, 1.0, 0.0)) + vec3(1e-4)), pU = cross(pR, uPortalN);
      float a = atan(dot(pr, pU), dot(pr, pR));
      float swirl = 0.55 + 0.45*sin(a*5.0 - r*9.0 + uTime*3.0);
      float ring = smoothstep(0.72, 0.98, r)*swirl;
      vec3 glowC = mix(vec3(1.0, 0.78, 0.35), vec3(1.0, 0.25, 0.08), smoothstep(0.6, 1.0, uMad));
      col += glowC*ring*1.1 + glowC*smoothstep(0.9, 1.0, r)*0.6;
    }
    float expo = 1.3;
    // the bridge between worlds: a short snow squall. Flakes thicken and swirl into a soft white-out
    // (which hides the swap), then clear. Late in the night the snow is ash and embers instead.
    float br = smoothstep(0.35, 0.95, c);
    if(br > 0.0){
      vec3 F = uKAxis, Rr = normalize(cross(F, vec3(0.0, 1.0, 0.0))), Uu = cross(Rr, F);
      vec2 sp = vec2(atan(dot(rdView, Rr), dot(rdView, F)), asin(clamp(dot(rdView, Uu), -1.0, 1.0)));
      float ash = smoothstep(0.55, 0.9, uMad);
      vec3 flakeC = mix(vec3(1.0, 1.0, 1.0), vec3(1.0, 0.14, 0.03), ash);
      vec3 fieldC = mix(vec3(0.78, 0.86, 0.98), vec3(0.03, 0.004, 0.003), ash);
      float flakes = 0.0;
      for(int l = 0; l < 3; l++){
        float fl = float(l);
        float sc = 5.0 + fl*4.0;
        vec2 g = sp*sc;
        g.y += uTime*(1.2 + 0.5*fl) + c*c*6.0;                           // falling, faster as it thickens
        g.x += sin(g.y*0.6 + fl*2.0 + uTime*0.7)*0.6*br + c*c*4.0*(fl - 1.0);   // and swirling
        vec2 id = floor(g), fq = fract(g) - 0.5;
        float h = hash2(id + fl*17.3);
        if(h > mix(0.25, 0.98, br)) continue;                           // more flakes as the squall builds
        vec2 o = (vec2(hash2(id + 3.1), hash2(id + 7.7)) - 0.5)*0.5;
        vec2 dq = fq - o;
        float r = length(dq), an = atan(dq.y, dq.x) + uTime*(h - 0.5)*2.0;
        float sz = (0.1 + 0.16*h)*(1.0 - 0.3*fl/2.0);
        float shape = mix(sz*(0.45 + 0.55*pow(abs(cos(an*3.0)), 4.0)), sz*0.7, ash);   // six-armed flakes; round embers
        flakes = max(flakes, smoothstep(shape, shape*0.6, r)*(0.6 + 0.4*(1.0 - fl/2.0)));
      }
      float out_ = smoothstep(0.78, 1.0, c);                           // the white-out at the switch
      col = mix(col, flakeC*(1.4 - ash*0.6), flakes*smoothstep(0.0, 0.4, br));
      col = mix(col, fieldC + flakeC*flakes*mix(0.35, 0.6, ash), out_);
    }
    vec3 ci = clamp(col, 0.0, 1.0);
    col = mix(col, (vec3(1.0) - ci.gbr)*1.1, uInvert);
    col = aces(col*expo*uIntensity);
    col = pow(col, vec3(1.0/2.2));
    col = mix(col, vec3(1.0, 0.97, 0.95), uFlash*0.55);
    col += (hash(vec3(gl_FragCoord.xy, fract(uTime)*91.0)) - 0.5)/255.0;
    gl_FragColor = vec4(col, 1.0);
  }`;

// ---------------------------------------------------------------------------
// Floating candy canes: drift and turn slowly. Later in the night the stripes
// darken to blood red and black and start to crawl.
// ---------------------------------------------------------------------------
export const caneVert = /* glsl */`
  // As the night turns, each cane becomes a weapon: the straight end grows into a long spike,
  // and the hook flattens into a sickle blade with a sharp outer edge and a point.
  uniform float uMad;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vEdge;
  void main(){
    vUv = uv; vSeed = instanceColor.r;
    float sharp = smoothstep(0.35, 0.7, uMad);
    float u = uv.x;                                   // 0 at the straight end, 1 at the end of the hook
    vec3 ctr = position - normal*0.1;                 // the tube's centre line (the tube radius is 0.1)
    float sp = 1.0 - smoothstep(0.0, 0.24, u);
    ctr.y -= sharp*0.9*sp*sp;                         // the spike grows longer
    float rs = mix(1.0, smoothstep(0.0, 0.24, u)*smoothstep(1.0, 0.86, u), sharp);   // both ends taper to points
    float hook = smoothstep(0.44, 0.52, u);
    vec2 toC = ctr.xy - vec2(0.38, 0.3);
    toC = length(toC) > 1e-4 ? normalize(toC) : vec2(0.0, 1.0);
    float outer = pow(max(dot(normal.xy, toC), 0.0), 4.0);
    float flatK = mix(1.0, 0.28, sharp*hook);
    vec3 off = normal*0.1*rs;
    off.z *= flatK;                                   // the hook flattens into a blade
    off.xy += toC*outer*0.2*sharp*hook*smoothstep(1.0, 0.7, u);   // and its outer edge draws out sharp, tapering to a hooked point
    vEdge = outer*hook*sharp;
    mat4 m = modelMatrix * instanceMatrix;
    vec4 wp = m * vec4(ctr + off, 1.0);
    vW = wp.xyz; vN = normalize(mat3(m) * vec3(normal.xy, normal.z/flatK));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
export const caneFrag = /* glsl */`
  precision highp float;
  uniform float uTime, uIntensity, uMad;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vEdge;
  vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    if(!gl_FrontFacing) n = -n;
    const vec3 KEY = vec3(0.3487, 0.8468, 0.3985);
    float crawl = uTime*uMad*uMad*0.8;
    float f = fract(vUv.x*16.0 + vUv.y + crawl + vSeed);
    float wide = smoothstep(0.0, 0.03, f) * smoothstep(0.36, 0.33, f);
    float pin = smoothstep(0.5, 0.52, f) * smoothstep(0.6, 0.58, f);
    vec3 white = mix(vec3(0.95, 0.93, 0.9), vec3(0.62, 0.56, 0.5), smoothstep(0.55, 1.0, uMad));   // late: a dirty bone white, so the blood shows
    vec3 red = mix(vec3(0.85, 0.04, 0.07), vec3(0.45, 0.0, 0.02), smoothstep(0.55, 1.0, uMad));
    vec3 green = mix(vec3(0.05, 0.55, 0.2), red, smoothstep(0.4, 0.8, uMad));
    vec3 alb = lin(white);
    alb = mix(alb, lin(red), wide);
    alb = mix(alb, lin(green), pin*0.9);
    // blood: it coats both points and runs back along the cane in ragged streaks, and lines the blade's edge
    float bloodA = smoothstep(0.45, 0.85, uMad);
    float hh = fract(sin(floor(vUv.y*12.0)*12.9898 + vSeed*78.233)*43758.5453);
    float fromTip = min(vUv.x*1.25, 1.0 - vUv.x);
    float run = (0.08 + 0.38*hh*hh)*bloodA;
    float blood = bloodA > 0.0 ? 1.0 - smoothstep(run, run + 0.01, fromTip) : 0.0;
    blood = max(blood, smoothstep(0.3, 0.7, vEdge)*bloodA);
    float drop = smoothstep(0.012, 0.004, abs(fromTip - run - 0.012))*step(0.6, hh)*bloodA;   // a bead at the end of the longer runs
    blood = max(blood, drop);
    alb = mix(alb, lin(vec3(0.24, 0.0, 0.006)), blood);   // dark, almost black-red, so it can't be mistaken for a stripe
    float ndl = max(dot(n, KEY), 0.0), ndv = max(dot(n, v), 0.0);
    vec3 sky = mix(vec3(0.05, 0.06, 0.1), vec3(0.35, 0.4, 0.5), n.y*0.5 + 0.5);
    vec3 col = alb*(ndl*vec3(1.0, 0.94, 0.86)*2.2 + sky*0.9);
    vec3 h = normalize(KEY + v);
    col += vec3(1.0)*pow(max(dot(n, h), 0.0), 90.0)*(1.6 + 4.0*blood);      // wet blood shines
    col += vec3(0.9, 0.1, 0.08)*pow(1.0 - ndv, 3.0)*blood*0.5;                 // and has a red sheen at the edges
    col += vec3(1.0, 0.9, 0.85)*pow(max(dot(n, h), 0.0), 20.0)*smoothstep(0.3, 0.9, vEdge)*0.8;   // the blade's edge glints
    col += vec3(0.6, 0.65, 0.8)*pow(1.0 - ndv, 4.0)*0.35*(1.0 - blood*0.7);
    col += lin(red)*wide*smoothstep(0.7, 1.0, uMad)*0.6;          // late at night the red glows
    col = aces(col*1.2*uIntensity);
    gl_FragColor = vec4(pow(col, vec3(1.0/2.2)), 1.0);
  }`;

// Blood dripping from the candy-cane weapons: dark teardrops that fall and fade
export const dripVert = /* glsl */`
  attribute float birth; uniform float uNow, uScale;
  varying float vA;
  void main(){
    float age = uNow - birth;
    vec3 p = position; p.y -= 2.4*age*age;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vA = step(0.0, age)*(1.0 - smoothstep(1.1, 1.7, age));
    gl_PointSize = 0.08*(0.8 + 0.5*fract(birth*13.7))*uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
export const dripFrag = /* glsl */`
  precision highp float; uniform float uIntensity; varying float vA;
  void main(){
    vec2 pc = gl_PointCoord - 0.5;                       // y runs downward
    float body = length(pc - vec2(0.0, 0.12)) - 0.26;     // the round bottom of the drop
    float tip = abs(pc.x) - 0.26*clamp((pc.y + 0.42)/0.54, 0.0, 1.0);   // tapering up to a point
    float inside = step(min(body, max(tip, pc.y - 0.12)), 0.0);
    float a = inside*vA;
    if(a < 0.01) discard;
    vec3 c = vec3(0.3, 0.0, 0.01) + vec3(0.9, 0.5, 0.5)*smoothstep(0.07, 0.0, length(pc - vec2(-0.08, 0.06)));
    gl_FragColor = vec4(c*uIntensity, a);
  }`;

// ---------------------------------------------------------------------------
// Fairy-light flock: a string of Christmas bulbs that has come loose and flies
// ---------------------------------------------------------------------------
export const flockVert = /* glsl */`
  varying float vSeed; varying float vZ;
  void main(){
    vSeed = instanceColor.r; vZ = position.z;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }`;
export const flockFrag = /* glsl */`
  precision highp float;
  uniform float uHue, uIntensity, uTime, uMad;
  varying float vSeed; varying float vZ;
  void main(){
    float k = floor(fract(vSeed*7.0 + uHue)*5.0);
    vec3 c = k < 0.5 ? vec3(1.0, 0.12, 0.1) : k < 1.5 ? vec3(0.15, 1.0, 0.3) : k < 2.5 ? vec3(1.0, 0.75, 0.15) : k < 3.5 ? vec3(0.25, 0.45, 1.0) : vec3(1.0, 0.35, 0.8);
    c = mix(c, vec3(1.0, 0.08, 0.03), smoothstep(0.4, 0.85, uMad));       // late in the night every bulb burns red
    float blink = 0.55 + 0.45*step(0.5, fract(uTime*0.6 + vSeed*3.0));
    blink *= 1.0 - smoothstep(0.5, 0.9, uMad)*0.8*step(0.7, fract(sin(floor(uTime*9.0) + vSeed*91.0)*43758.5));
    float head = smoothstep(-0.06, 0.06, vZ);
    gl_FragColor = vec4(c * (0.4 + 1.3*head) * blink * uIntensity, 1.0);
  }`;

// ---------------------------------------------------------------------------
// Motes: falling snow (or embers rising, in the chimney)
// ---------------------------------------------------------------------------
export const moteVert = /* glsl */`
  attribute float seed; uniform float uTime, uScale, uKick, uEmber, uStorm; uniform vec3 uCenter;
  varying float vSeed; varying float vA;
  void main(){
    float fall = uTime*(0.9 + seed*0.8)*(1.0 + uStorm*2.5);
    vec3 p = position + vec3(sin(uTime*0.4 + seed*40.0)*(0.6 + uStorm*2.0), mix(-fall, fall*1.4, uEmber), cos(uTime*0.35 + seed*33.0)*(0.6 + uStorm*2.0));
    p = mod(p - uCenter + 20.0, 40.0) - 20.0;
    float edge = smoothstep(20.0, 15.0, max(abs(p.x), max(abs(p.y), abs(p.z))));
    p += uCenter;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vSeed = seed;
    vA = (0.6 + 0.4*sin(uTime*(0.3 + seed) + seed*80.0)) * edge * (1.0 + uKick);
    gl_PointSize = min((0.05 + seed*0.06) * (1.0 + 0.4*uKick) * uScale / -mv.z, uScale*0.04);
    gl_Position = projectionMatrix * mv;
  }`;
export const moteFrag = /* glsl */`
  precision highp float; uniform float uHue, uIntensity, uEmber; varying float vSeed; varying float vA;
  void main(){
    vec2 pc = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(pc));
    // a hint of six arms on the bigger flakes
    float ang = atan(pc.y, pc.x);
    a *= mix(1.0, 0.65 + 0.35*abs(cos(ang*3.0)), step(0.6, vSeed)*(1.0 - uEmber));
    vec3 snow = mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.85, 0.6), step(0.93, vSeed));
    vec3 ember = mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.8, 0.3), vSeed);
    gl_FragColor = vec4(mix(snow, ember, uEmber) * a * a * vA * 0.8 * uIntensity, 1.0);
  }`;

// ---------------------------------------------------------------------------
// Mirrored light painting: six-fold, so whatever you draw becomes a snowflake
// ---------------------------------------------------------------------------
export const trailVert = /* glsl */`
  attribute float birth; attribute float hand; uniform float uNow, uScale;
  varying float vA; varying float vB; varying float vH;
  void main(){
    float age = uNow - birth;
    vec3 p = position;
    vec2 dir = normalize(p.xz + vec2(1e-4));
    p.xz += dir * age * 0.09; p.y -= age * 0.04;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vA = exp(-age*0.3) * step(0.0, age);
    vB = birth; vH = hand;
    gl_PointSize = (0.045 + 0.07*exp(-age*2.0)) * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
export const trailFrag = /* glsl */`
  precision highp float; uniform float uHue, uIntensity; varying float vA; varying float vB; varying float vH;
  void main(){
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
    float k = fract(vB*0.15 + vH*0.5 + uHue);
    vec3 c = mix(vec3(0.6, 0.85, 1.0), vec3(1.0, 0.98, 0.95), smoothstep(0.2, 0.5, k));
    c = mix(c, vec3(1.0, 0.75, 0.3), smoothstep(0.65, 0.9, k));
    gl_FragColor = vec4(c * a * a * vA * 0.6 * uIntensity, 1.0);
  }`;

// ---------------------------------------------------------------------------
// Comfort vignette (head-locked, strengthens with speed)
// ---------------------------------------------------------------------------
export const vignetteVert = /* glsl */`
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const vignetteFrag = /* glsl */`
  precision highp float; uniform float uAmt; varying vec2 vUv;
  void main(){
    float r = length(vUv - 0.5) * 2.0;
    gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(0.25, 0.7, r) * uAmt);
  }`;

// sleigh glitter trail
export const sparkVert = /* glsl */`
  attribute float birth; uniform float uNow, uScale;
  varying float vA; varying float vS;
  void main(){
    float age = uNow - birth;
    vec3 p = position; p.y -= age*age*0.6;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vA = exp(-age*0.9) * step(0.0, age);
    vS = fract(birth*7.31);
    gl_PointSize = (0.08 + 0.12*exp(-age*1.5)) * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
export const sparkFrag = /* glsl */`
  precision highp float; uniform float uIntensity, uEvil; varying float vA; varying float vS;
  void main(){
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
    vec3 c = mix(mix(vec3(1.0, 0.85, 0.4), vec3(0.8, 0.9, 1.0), vS), mix(vec3(1.0, 0.08, 0.02), vec3(0.5, 0.0, 0.0), vS), uEvil);
    gl_FragColor = vec4(c * a * a * vA * 1.2 * uIntensity, 1.0);
  }`;
