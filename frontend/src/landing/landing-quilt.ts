// The sixth screen's quilt: a razai of patched cloth that fills the screen, each patch one of Kavach's limits. It's lit as a
// surface, not a photo: a shader works out how high the cloth stands at every point (folds, stuffing, rows of running stitch,
// the embroidery) and lights that. Plain WebGL2, no library. Loaded on its own, only by the landing page: the file name keeps
// its chunk under assets/landing-*, which vite.config.ts leaves out of the ASHA app's offline download.
//
// The cloth lies still, so it's painted once, in strips that scroll with the page, and after that only the piece somebody is
// pulling or a needle is sewing gets painted again.
import { PICTURES } from "./landing-quilt-threads"

export interface QuiltOptions {
  /** Less motion asked for: everything is sewn already, and nothing can be pulled. */
  still: boolean
  /** Lower resolution, for phones. */
  light: boolean
}
export interface QuiltHandle {
  dispose: () => void
}

/** Room under the cloth's foot for its shadow on the next screen's wall, in pixels. Same as `quilt-foot` in landing.css. */
const FOOT = 72
const STRIP = 640
const MOST = 30
const SHIELD = 12

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`

const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uAt, uAll; uniform float uPx, uHigh, uTurned, uFoot; uniform int uN;
uniform vec4 uRect[${MOST}], uDye[${MOST}], uMore[${MOST}], uCell[${MOST}];
uniform vec4 uPull; uniform float uReach;
uniform vec4 uNeedle; uniform vec2 uLast;
uniform sampler2D uThread, uRelief;
out vec4 o;

float hash(ivec2 q){ uint h = uint(q.x)*374761393u + uint(q.y)*668265263u; h = (h^(h>>13))*1274126177u; return float((h^(h>>16))&65535u)/65535.; }
float grad(ivec2 c, vec2 f){ float a = hash(c)*6.2831853; return dot(vec2(cos(a),sin(a)),f); }
float noise(vec2 p){ vec2 i = floor(p), f = p-i; ivec2 c = ivec2(i); vec2 u = f*f*f*(f*(f*6.-15.)+10.);
  return 1.4*mix(mix(grad(c,f),grad(c+ivec2(1,0),f-vec2(1,0)),u.x),mix(grad(c+ivec2(0,1),f-vec2(0,1)),grad(c+ivec2(1,1),f-vec2(1,1)),u.x),u.y); }

// How deep inside a patch a point lies (negative outside), and how far along its edge.
vec2 inRect(vec2 p, vec4 r){ vec2 h = r.zw*.5, q = abs(p-r.xy-h)-h;
  float d = -(length(max(q,0.))+min(max(q.x,q.y),0.)); return vec2(d, q.x>q.y ? p.y : p.x); }
vec2 inRound(vec2 p, vec4 r){ vec2 q = p-r.xy-r.zw*.5; return vec2(r.z*.5-length(q), atan(q.y,q.x)*r.z*.5); }

struct Spot { int i; float d; float s; vec2 p; };
vec2 pulled(vec2 p){ vec2 r = p-uPull.xy; return p-uPull.zw*exp(-dot(r,r)/(uReach*uReach)); }
Spot spot(vec2 p){
  // Sewn by hand: no seam is quite straight.
  p += 2.2*vec2(noise(p/74.), noise(p/74.+31.));
  for (int i = uN-1; i >= 0; i--) {
    vec2 e = i==1 ? inRound(p,uRect[i]) : inRect(p,uRect[i]);
    if (e.x > 0.) {
      int m = i+12;
      if (i > 1 && m < uN) { vec2 f = inRect(p,uRect[m]); if (-f.x < e.x) e = vec2(-f.x,f.y); }
      return Spot(i,e.x,e.y,p);
    }
  }
  vec2 a = inRect(p,uRect[0]), b = inRound(p,uRect[1]);
  vec2 e = b.x > a.x ? b : a; return Spot(-1,-e.x,e.y,p);
}

const float ROW = 15.;
float hem(float x){ return uTurned + 5.*sin(x/190.) + 3.*sin(x/71.+1.); }
float foot(float x){ return uFoot + 9. + 6.*sin(x/230.+2.) + 3.*sin(x/97.); }

vec2 cellAt(int i, vec2 p){ return uCell[i].xy + clamp((p-uRect[i].xy)/uRect[i].zw,0.,1.)*uCell[i].z; }

// Rows of running stitch: x is how near the row, y whether this bit of it is thread or a gap.
vec2 row(Spot k){
  float at = k.i < 0 ? k.d/ROW : (k.i==0 ? 9. : k.d/8.5); float n = floor(at+.5);
  float near = abs(at-n)*(k.i<0 ? ROW : 8.5);
  if (k.i >= 0 && n != 1.) return vec2(99.,0.);
  if (k.i < 0 && n < 1.) return vec2(99.,0.);
  float f = fract((k.s + n*37.)/10.); return vec2(near, smoothstep(0.,.1,f)*smoothstep(.62,.52,f));
}

float height(vec2 at){
  vec2 p = pulled(at); float h = 0.;
  // The way it hangs, and the small creases of cloth that's been slept under.
  vec2 w = p + 60.*vec2(noise(p/300.+7.), noise(p/300.));
  h += 34.*noise(vec2(w.x/270.,w.y/620.)) + 17.*noise(vec2(w.x/125.+9.,w.y/250.));
  h += 1.7*noise(w/vec2(34.,46.)) + .7*noise(w/15.+3.);
  vec2 r = at-uPull.xy; float l = length(r), pull = length(uPull.zw);
  h += pull*(.5*exp(-l*l/2600.) + .13*cos(atan(r.y,r.x)*9.+noise(r/60.)*2.)*exp(-l/uReach*1.3)*smoothstep(6.,60.,l));
  if (at.y > hem(at.x)) {
    // Turned up: the back of the cloth, rolled at the foot.
    float q = p.y-hem(p.x), b = clamp((foot(at.x)-at.y)/64.,0.,1.);
    h += 7.*(1.-exp(-q/6.)) + 44.*sqrt(max(0.,1.-(1.-b)*(1.-b)));
    if (q < 13.) h += 3.*sqrt(max(0.,1.-pow(q/6.5-1.,2.)));
    float y = abs(fract(p.y/ROW)-.5)*2.; h -= .8*smoothstep(.5,1.,y);
    h += .5*sin(p.x*.62+5.*noise(p/40.))*smoothstep(.2,1.,y);
    return h;
  }
  Spot k = spot(p);
  float lift = k.i >= 0 ? uMore[k.i].x : 0.;
  h += (k.i==0 ? 2.6 : 5.2)*(1.-exp(-k.d/6.)) + lift*9.*smoothstep(0.,40.,k.d);
  vec2 s = row(k);
  if (s.x < 90.) { float v = exp(-s.x*s.x/14.); h -= 1.7*v; h += .75*sin(k.s*.628+5.*noise(k.p/30.))*exp(-s.x*s.x/44.); h += .9*s.y*smoothstep(1.5,.2,s.x); }
  else if (k.i > 1 && k.i < 14) { float g = abs(fract((k.p.x+k.p.y)/30.)-.5)*2.; h -= .5*g*g*smoothstep(14.,30.,k.d); }
  if (k.i > 0 && uMore[k.i].y >= 0.) {
    vec4 t = texture(uRelief,cellAt(k.i,k.p));
    if (t.a > .02) h += (k.i==1 ? 1.5 : 2.)*t.r*step(t.g/t.a,uMore[k.i].z)*t.a;
  }
  return h;
}

float flower(vec2 q, float n, float a){ float r = length(q), t = atan(q.y,q.x); return smoothstep(1.,-1.,r-a*(.62+.38*cos(t*n))); }

vec3 cloth(Spot k, vec2 p, out float shine){
  shine = 0.; int i = k.i;
  vec3 c = i < 0 ? vec3(.128,.015,.019) : uDye[i].rgb; float kind = i < 0 ? 5. : uDye[i].a;
  vec3 light = c + (dot(c,vec3(.3,.6,.1)) > .22 ? -.45*c : .10+.35*c);
  if (kind == 1.) { // block print: flowers in a half-drop
    vec2 g = k.p/20.; g.y += mod(floor(g.x),2.)*.5; vec2 q = (fract(g)-.5)*20.; float turn = hash(ivec2(floor(g)));
    float worn = .72+.5*noise(k.p/9.);
    c = mix(c,vec3(.80,.62,.36),flower(q,5.,6.2)*worn); c = mix(c,vec3(.50,.045,.035),smoothstep(2.6,1.4,length(q))); c = mix(c,vec3(.80,.62,.36),smoothstep(1.4,.6,length(fract(g+.5)*20.-10.))*.8*step(.2,turn));
  } else if (kind == 2.) { float x = fract(k.p.x/11.); c = mix(c,light,.34*smoothstep(.08,.0,abs(x-.5)-.06)); }
  else if (kind == 3.) { vec2 x = abs(fract(k.p/23.)-.5); c = mix(c,light,.22*(smoothstep(.20,.16,x.x)+smoothstep(.20,.16,x.y))); }
  else if (kind == 4.) { vec2 g = k.p/17.; g.x += mod(floor(g.y),2.)*.5; float r = length((fract(g)-.5)*17.); c = mix(c,light,.5*smoothstep(1.1,.3,abs(r-2.6))); }
  else if (kind == 5.) { vec2 g = k.p/62.; g.x += mod(floor(g.y),2.)*.5; vec2 q = (fract(g)-.5)*62.; c = mix(c,vec3(.36,.11,.06),.75*flower(q,6.,4.4)); }
  // Khadi: no two threads of it are as thick.
  float slub = noise(vec2(k.p.x/34.,k.p.y/1.5))+noise(vec2(k.p.x/1.5,k.p.y/34.)); c *= 1.+.13*slub;
  c *= 1.-.10*noise(k.p/90.);
  vec2 s = row(k);
  if (s.x < 90.) { vec3 thread = i < 0 ? vec3(.40,.12,.085) : i==0 ? vec3(.8,.62,.36) : (dot(c,vec3(.3,.6,.1)) > .16 ? vec3(.27,.028,.026) : vec3(.78,.60,.35)); c = mix(c,thread,s.y*smoothstep(1.25,.65,s.x)*.92); }
  c *= mix(.42,1.,smoothstep(0.,4.,k.d));
  if (i > 0 && uMore[i].y >= 0.) {
    vec2 u = cellAt(i,k.p); vec4 t = texture(uThread,u), r = texture(uRelief,u); float ink = r.a;
    if (ink > .02) { bool on = r.g/r.a <= uMore[i].z; vec3 th = pow(t.rgb/max(t.a,.02),vec3(2.2));
      // Before it's sewn, the drawing to sew along, in chalk
      c = on ? mix(c,th,ink) : mix(c,light+.05,ink*.16); shine = on ? ink : 0.; }
  }
  return c;
}

vec3 turned(vec2 p, float q){
  vec3 c = vec3(.66,.54,.385);
  // What shows through from the front
  c *= 1.-.07*smoothstep(-.2,.4,noise(p/130.)); c *= 1.+.10*(noise(vec2(p.x/34.,p.y/1.5))+noise(vec2(p.x/1.5,p.y/34.)));
  float n = floor(p.y/ROW+.5), near = abs(p.y-n*ROW), f = fract((p.x+n*37.)/10.);
  c = mix(c, mod(n,3.)==0. ? vec3(.40,.07,.05) : vec3(.48,.31,.20), .34*step(20.,q)*smoothstep(1.2,.6,near)*smoothstep(0.,.1,f)*smoothstep(.42,.32,f));
  if (q < 13.) { c = vec3(.22,.022,.022); float g = fract(p.x/13.); c = mix(c,vec3(.8,.62,.36),smoothstep(1.2,.6,abs(q-10.))*step(g,.5)); c *= 1.+.12*noise(p/vec2(2.,20.)); }
  c *= mix(.5,1.,smoothstep(0.,3.5,abs(q-13.5)));
  return c;
}

float segment(vec2 p, vec2 a, vec2 b, out float t){ vec2 e = b-a; t = clamp(dot(p-a,e)/dot(e,e),0.,1.); return length(p-a-e*t); }

void main(){
  vec2 at = uAt + vec2(gl_FragCoord.x, uHigh-gl_FragCoord.y)/uPx;
  float f = foot(at.x);
  if (at.y > f) { o = vec4(.10,.045,.03,1.)*(.62*exp(-(at.y-f)/20.)*smoothstep(0.,30.,uAll.y-at.y)); return; }
  float e = 1./uPx; e = max(e,.6);
  float h = height(at); vec3 n = normalize(vec3(h-height(at+vec2(e,0)), h-height(at+vec2(0,e)), e));
  vec2 p = pulled(at); float edge = hem(at.x), shine = 0.; vec3 c;
  bool back = at.y > edge;
  Spot k = spot(p);
  if (back) c = turned(p,p.y-hem(p.x)); else c = cloth(k,p,shine);

  // Night at the head of the quilt, morning at its foot: the next screen is the morning after.
  float day = smoothstep(uTurned*.45,uTurned*1.02,at.y);
  vec3 L = normalize(mix(vec3(-.62,-.50,.60),vec3(-.55,-.62,.68),day));
  float lit = max(0.,dot(n,L))/L.z;
  vec3 sun = mix(vec3(1.06,.80,.55),vec3(1.16,.99,.80),day), sky = mix(vec3(.20,.15,.20),vec3(.30,.29,.32),day);
  vec3 col = c*(sun*lit + sky*(.55+.45*n.z));
  // Silk thread catches the light
  vec3 half_ = normalize(L+vec3(0,0,1)); col += shine*(.10+.35*c)*sun*pow(max(0.,dot(n,half_)),26.)*.8;
  // Dark between the stuffing, and under the turned-up foot
  if (!back) col *= 1.-.72*exp(-(edge-at.y)/15.);
  // A lamp's pool at the head, then the room goes dark at the sides
  float x = at.x/uAll.x-.5; col *= mix(1.06-1.7*x*x*smoothstep(700.,1500.,uAll.x)-.25*smoothstep(420.,40.,at.y), 1.02-.5*x*x, day);

  if (uNeedle.x > -1e4) {
    vec2 tip = uNeedle.xy, eye = uNeedle.zw; float t, u;
    // The thread runs slack from the last stitch to the needle's eye
    float d = 1e3; vec2 a = uLast, mid = mix(uLast,eye,.5)+vec2(10.,22.), prev = a; float s = 1e3;
    for (int i = 1; i <= 12; i++) { float v = float(i)/12.; vec2 b = mix(mix(a,mid,v),mix(mid,eye,v),v); d = min(d,segment(at,prev,b,u)); s = min(s,segment(at-vec2(5.,8.),prev,b,u)); prev = b; }
    float shade = segment(at-vec2(7.,11.),tip-vec2(7.,11.)*.9,eye,u); col *= 1.-.42*smoothstep(4.5,.5,shade)*u; col *= 1.-.30*smoothstep(3.,.3,s);
    col = mix(col,vec3(.86,.66,.36)*(.55+.6*smoothstep(1.4,0.,d)),smoothstep(1.5,.9,d));
    float m = segment(at,tip,eye,t), w = mix(.5,2.2,smoothstep(0.,.3,t));
    vec2 ax = normalize(eye-tip); float side = dot(at-tip,vec2(-ax.y,ax.x))/w;
    vec3 steel = mix(vec3(.22,.24,.30),vec3(.95,.93,.88),smoothstep(.6,-.5,side)); steel = mix(steel,vec3(1.35),smoothstep(.35,0.,abs(side+.35)));
    if (t > .88 && t < .97) steel = mix(steel,vec3(.05),smoothstep(.55,.2,abs(side)));
    col = mix(col,steel,smoothstep(w+.5,w-.4,m));
  }

  col = pow(max(col,0.),vec3(1./2.2));
  // It comes out of the green the fifth screen ends in (--color-baize).
  col = mix(vec3(18.,50.,42.)/255.,col,smoothstep(0.,1.,smoothstep(0.,230.,at.y)));
  col += (hash(ivec2(gl_FragCoord.xy))-.5)/200.;
  o = vec4(col,1.);
}`

const linear = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2) as [number, number, number]
}

/** Every picture's stitches on one sheet: what colour each is, and (in the second sheet) how high it stands and when it's sewn. */
function threadSheets(cell: number) {
  const sheet = () => {
    const c = document.createElement("canvas")
    c.width = c.height = cell * 4
    const g = c.getContext("2d")
    if (!g) throw new Error("no canvas")
    g.lineCap = "round"
    return g
  }
  const [color, relief] = [sheet(), sheet()]
  const place = (i: number) => (i === SHIELD ? { x: 2, y: 2, s: 2 } : i < 8 ? { x: i % 4, y: i >> 2, s: 1 } : { x: i % 2, y: i < 10 ? 2 : 3, s: 1 })
  PICTURES.forEach((stitches, i) => {
    const at = place(i)
    const k = (at.s * cell) / 100
    for (const g of [color, relief]) g.setTransform(k, 0, 0, k, at.x * cell, at.y * cell)
    stitches.forEach((t, j) => {
      const line = (g: CanvasRenderingContext2D, style: string, w: number, off = 0) => {
        g.strokeStyle = style
        g.lineWidth = w
        g.beginPath()
        g.moveTo(t.a[0] + off, t.a[1] + off)
        g.lineTo(t.b[0] + off, t.b[1] + off)
        g.stroke()
      }
      const n = parseInt(t.color.slice(1), 16)
      const tint = (m: number, add = 0) => `rgb(${[16, 8, 0].map((s) => Math.min(255, ((n >> s) & 255) * m + add)).join(" ")})`
      const wobble = 0.94 + 0.12 * ((j * 7919) % 13) / 13
      line(color, tint(0.6 * wobble), t.w * 1.12)
      line(color, tint(wobble), t.w * 0.84)
      line(color, tint(wobble, 26), t.w * 0.26, -t.w * 0.16)
      const when = Math.round(6 + (240 * j) / stitches.length)
      line(relief, `rgb(96 ${when} 0)`, t.w * 1.12)
      line(relief, `rgb(180 ${when} 0)`, t.w * 0.76)
      line(relief, `rgb(255 ${when} 0)`, t.w * 0.36)
    })
  })
  return { color: color.canvas, relief: relief.canvas, cellOf: (i: number) => { const a = place(i); return [a.x / 4, a.y / 4, a.s / 4] as const } }
}

export function createQuilt(section: HTMLElement, host: HTMLElement, opts: QuiltOptions): QuiltHandle {
  const px = window.devicePixelRatio >= 1.75 ? (opts.light ? 1.5 : 2) : window.devicePixelRatio >= 1.25 ? 1.5 : 1
  const glass = document.createElement("canvas")
  const gl = glass.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true })
  if (!gl) throw new Error("no WebGL")

  const program = gl.createProgram()
  for (const [type, text] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type)
    if (!s) throw new Error("no shader")
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader")
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program")
  gl.useProgram(program)
  const U = (name: string) => gl.getUniformLocation(program, name)
  const u = Object.fromEntries(["uAt", "uAll", "uPx", "uHigh", "uTurned", "uFoot", "uN", "uRect", "uDye", "uMore", "uCell", "uPull", "uReach", "uNeedle", "uLast", "uThread", "uRelief"].map((n) => [n, U(n)]))
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(gl.getAttribLocation(program, "a"))
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0)

  const sheets = threadSheets(opts.light ? 256 : 384)
  ;[sheets.color, sheets.relief].forEach((c, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  })
  gl.uniform1i(u.uThread, 0)
  gl.uniform1i(u.uRelief, 1)

  /* ---------------------------------------------------------------- where the patches are on the page */

  interface Patch {
    el: HTMLElement
    x: number
    y: number
    w: number
    h: number
    /** Which picture is sewn on it, or -1. */
    slot: number
    lift: number
    lifted: boolean
  }
  let W = 0
  let H = 0
  let patches: Patch[] = []
  let strips: { g: CanvasRenderingContext2D; y: number; h: number; done: boolean }[] = []
  /** How much of each picture is sewn: 0 to 1. */
  const sewn = new Float32Array(PICTURES.length).fill(opts.still ? 1 : 0)

  const find = (q: string) => [...section.querySelectorAll<HTMLElement>(q)]
  /** The frame, the round patch, the twelve patches, then the twelve squares their pictures are sewn on. The shader counts on that order. */
  const pieces = () => [...find("[data-frame]"), ...find("[data-round]"), ...find("[data-patch]"), ...find("[data-picture]")]

  const measure = () => {
    const box = section.getBoundingClientRect()
    W = Math.floor(box.width)
    H = Math.round(box.height)
    const old = patches
    patches = pieces().map((el, i) => {
      // Not getBoundingClientRect alone: a patch being pulled is moved by a transform.
      const r = el.getBoundingClientRect()
      const pad = i === 0 ? Math.min(20, r.left - box.left + 6) : 0
      return { el, x: r.left - box.left - pad, y: r.top - box.top - pad, w: r.width + pad * 2, h: r.height + pad * 2, slot: el.dataset.slot ? Number(el.dataset.slot) : -1, lift: old[i]?.lift ?? 0, lifted: false }
    })
    const turned = find("[data-turned]")[0]
    gl.uniform2f(u.uAll, W, H)
    gl.uniform1f(u.uPx, px)
    gl.uniform1f(u.uTurned, turned ? turned.getBoundingClientRect().top - box.top : H)
    gl.uniform1f(u.uFoot, H - FOOT)
    gl.uniform1i(u.uN, patches.length)
    gl.uniform4fv(u.uRect, patches.flatMap((p) => [p.x, p.y, p.w, p.h]))
    gl.uniform4fv(u.uDye, patches.flatMap((p) => [...linear(p.el.dataset.dye ?? "#2a1412"), Number(p.el.dataset.weave ?? 0)]))
    gl.uniform4fv(u.uCell, patches.flatMap((p) => (p.slot < 0 ? [0, 0, 0, 0] : [...sheets.cellOf(p.slot), 0])))
    gl.uniform1f(u.uReach, Math.min(170, W * 0.3))
  }

  const lay = () => {
    const count = Math.ceil(H / STRIP)
    glass.width = Math.round(W * px)
    glass.height = STRIP * px
    strips = Array.from({ length: count }, (_, i) => {
      const c = document.createElement("canvas")
      const h = Math.min(STRIP, H - i * STRIP)
      c.width = Math.round(W * px)
      c.height = h * px
      c.style.cssText = `position:absolute;left:0;top:${i * STRIP}px;width:${c.width / px}px;height:${h}px`
      const g = c.getContext("2d")
      if (!g) throw new Error("no canvas")
      g.globalCompositeOperation = "copy"
      return { g, y: i * STRIP, h, done: false }
    })
    host.replaceChildren(...strips.map((s) => s.g.canvas))
  }

  /* ---------------------------------------------------------------- painting a piece of it */

  const pull = { x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, held: false, toX: 0, toY: 0 }
  const paint = (x: number, y: number, w: number, h: number, needle?: { tip: [number, number]; eye: [number, number]; last: [number, number] }) => {
    // Whole pixels of the canvas, even at 1.5 to the CSS pixel, or the edge of each repaint would show as a line
    const [down, up] = [(v: number) => Math.floor(v / 2) * 2, (v: number) => Math.ceil(v / 2) * 2]
    const x0 = Math.max(0, down(x))
    const x1 = Math.min(W, up(x + w))
    if (x1 <= x0) return
    gl.uniform4fv(u.uMore, patches.flatMap((p) => [p.lift, p.slot, p.slot < 0 ? 0 : sewn[p.slot], 0]))
    gl.uniform4f(u.uPull, pull.x + pull.dx, pull.y + pull.dy, pull.dx, pull.dy)
    if (needle) {
      gl.uniform4f(u.uNeedle, ...needle.tip, ...needle.eye)
      gl.uniform2f(u.uLast, ...needle.last)
    } else gl.uniform4f(u.uNeedle, -1e5, 0, 0, 0)
    for (const s of strips) {
      const y0 = Math.max(s.y, down(y))
      const y1 = Math.min(s.y + s.h, up(y + h))
      if (y1 <= y0) continue
      const pw = Math.round((x1 - x0) * px)
      const ph = Math.round((y1 - y0) * px)
      gl.viewport(0, 0, pw, ph)
      gl.uniform2f(u.uAt, x0, y0)
      gl.uniform1f(u.uHigh, ph)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      // "copy" would clear the rest of the strip, so it's kept to this piece.
      s.g.save()
      s.g.beginPath()
      s.g.rect(x0 * px, (y0 - s.y) * px, pw, ph)
      s.g.clip()
      s.g.drawImage(glass, 0, glass.height - ph, pw, ph, x0 * px, (y0 - s.y) * px, pw, ph)
      s.g.restore()
    }
  }

  /** The strips on screen first, then the rest, one a frame. */
  const bake = (): boolean => {
    const top = -host.getBoundingClientRect().top
    const next = strips.filter((s) => !s.done).sort((a, b) => Math.abs(a.y + a.h / 2 - top - innerHeight / 2) - Math.abs(b.y + b.h / 2 - top - innerHeight / 2))[0]
    if (!next) return false
    next.done = true
    paint(0, next.y, W, next.h)
    return true
  }

  /* ---------------------------------------------------------------- sewing, pulling and lifting */

  interface Sewing {
    patch: Patch
    from: number
    time: number
    tip: [number, number]
  }
  let sewing: Sewing[] = []
  let raf = 0
  let last = 0
  let gone = false
  const words = find("[data-moves]").map((el) => ({ el, x: 0, y: 0 }))
  const place = () => {
    const box = section.getBoundingClientRect()
    for (const w of words) {
      w.el.style.transform = ""
      const r = w.el.getBoundingClientRect()
      w.x = r.left - box.left + r.width / 2
      w.y = r.top - box.top + r.height / 2
    }
  }

  const tick = (now: number) => {
    raf = 0
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016)
    last = now
    let busy = bake()

    // The cloth gives, then the stitches bring it back.
    const size = Math.hypot(pull.dx, pull.dy)
    if (pull.held || size > 0.15 || Math.hypot(pull.vx, pull.vy) > 2) {
      const [k, c] = pull.held ? [260, 26] : [210, 9]
      const [tx, ty] = pull.held ? [pull.toX, pull.toY] : [0, 0]
      pull.vx += ((tx - pull.dx) * k - pull.vx * c) * dt
      pull.vy += ((ty - pull.dy) * k - pull.vy * c) * dt
      pull.dx += pull.vx * dt
      pull.dy += pull.vy * dt
      const resting = !pull.held && Math.hypot(pull.dx, pull.dy) < 0.15 && Math.hypot(pull.vx, pull.vy) < 4
      if (resting) pull.dx = pull.dy = pull.vx = pull.vy = 0
      const reach = Math.min(170, W * 0.3)
      const far = reach * 2.3
      paint(pull.x - far, pull.y - far, far * 2, far * 2)
      for (const w of words) {
        const d = Math.exp(-((w.x - pull.x - pull.dx) ** 2 + (w.y - pull.y - pull.dy) ** 2) / reach ** 2)
        w.el.style.transform = d > 0.01 && !resting ? `translate(${(pull.dx * d).toFixed(2)}px, ${(pull.dy * d).toFixed(2)}px)` : ""
      }
      busy ||= !resting
    }

    for (const p of patches) {
      const to = p.lifted ? 1 : 0
      if (Math.abs(to - p.lift) < 0.004) continue
      p.lift += (to - p.lift) * Math.min(1, dt * 7)
      if (Math.abs(to - p.lift) < 0.01) p.lift = to
      paint(p.x - 6, p.y - 6, p.w + 12, p.h + 12)
      busy = true
    }

    sewing = sewing.filter((s) => {
      const { patch: p, from, time } = s
      const picture = PICTURES[p.slot]
      const t = Math.max(0, (now - from) / time)
      // Slow off the first stitch, quick along the rows
      const done = t >= 1.12
      const e = Math.min(1, t)
      sewn[p.slot] = done ? 1 : Math.min(1, (6 + 240 * (e * e * (3 - 2 * e)) ** 0.9) / 255)
      const at = picture[Math.min(picture.length - 1, Math.floor(((sewn[p.slot] * 255 - 6) / 240) * picture.length))] ?? picture[0]
      const k = p.w / 100
      const to: [number, number] = [p.x + at.b[0] * k, p.y + at.b[1] * k]
      s.tip = s.tip.map((v, i) => v + (to[i] - v) * Math.min(1, dt * 16)) as [number, number]
      const off = Math.max(0, t - 1) * 900
      const tip: [number, number] = [s.tip[0] + off * 0.6, s.tip[1] - off * 0.7]
      const long = p.slot === SHIELD ? 62 : 46
      paint(p.x - 16, p.y - 34, p.w + 66, p.h + 50, done ? undefined : { tip, eye: [tip[0] + long * 0.62, tip[1] - long * 0.72], last: to })
      busy = true
      return !done
    })

    if (busy || sewing.length) wake()
  }
  const wake = () => {
    if (!raf && !gone) raf = requestAnimationFrame(tick)
  }

  const seen = new IntersectionObserver(
    (entries) => {
      let wait = 0
      for (const e of entries) {
        if (!e.isIntersecting) continue
        seen.unobserve(e.target)
        const p = patches.find((x) => x.el === e.target)
        if (!p || p.slot < 0) continue
        sewing.push({ patch: p, from: performance.now() + 250 + wait, time: p.slot === SHIELD ? 3200 : 1700, tip: [p.x + p.w / 2, p.y + p.h / 2] })
        wait += 320
      }
      wake()
    },
    { threshold: 0.6 },
  )

  /* ---------------------------------------------------------------- hands on the cloth */

  const spotOf = (e: PointerEvent) => {
    const b = section.getBoundingClientRect()
    return [e.clientX - b.left, e.clientY - b.top] as const
  }
  let start: readonly [number, number] | null = null
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest("a, button")) return
    start = spotOf(e)
    // A new pull starts where the hand is; what's left of the last one is let go.
    if (Math.hypot(pull.dx, pull.dy) > 0.15) {
      const far = Math.min(170, W * 0.3) * 2.3
      const old = [pull.x, pull.y]
      pull.dx = pull.dy = 0
      paint(old[0] - far, old[1] - far, far * 2, far * 2)
    }
    place()
    ;[pull.x, pull.y] = start
    pull.vx = pull.vy = pull.toX = pull.toY = 0
    pull.held = true
    if (e.pointerType === "touch") pull.vy = 240
    wake()
  }
  const move = (e: PointerEvent) => {
    if (start) {
      const [x, y] = spotOf(e)
      const [dx, dy] = [x - start[0], y - start[1]]
      const l = Math.hypot(dx, dy)
      // It gives less the further it's pulled.
      const give = l ? (58 * (1 - Math.exp(-l / 90))) / l : 0
      pull.toX = dx * give
      pull.toY = dy * give
      wake()
      return
    }
    if (e.pointerType === "touch") return
    const under = (e.target as Element).closest("[data-patch]")
    let changed = false
    for (const p of patches) {
      const on = !!under && (p.el === under || (p.slot >= 0 && under.contains(p.el)))
      changed ||= on !== p.lifted
      p.lifted = on
    }
    if (changed) wake()
  }
  const up = () => {
    if (!start) return
    start = null
    pull.held = false
    wake()
  }
  const leave = () => {
    for (const p of patches) p.lifted = false
    wake()
  }
  // A drag on the cloth shouldn't also select the words on it.
  const noSelect = (e: Event) => start && e.preventDefault()

  const rebuild = () => {
    if (gone) return
    place()
    measure()
    if (!W || !H) return
    lay()
    sewing.forEach((s) => (s.patch = patches.find((p) => p.slot === s.patch.slot) ?? s.patch))
    while (strips.some((s) => !s.done && s.y < -host.getBoundingClientRect().top + innerHeight * 1.2 && s.y + s.h > -host.getBoundingClientRect().top - innerHeight * 0.2)) bake()
    wake()
  }
  let size = ""
  const watcher = new ResizeObserver(() => {
    const now = `${section.clientWidth} ${section.offsetHeight}`
    if (now === size) return
    size = now
    rebuild()
  })
  watcher.observe(section)
  size = `${section.clientWidth} ${section.offsetHeight}`
  rebuild()
  document.fonts?.ready.then(() => rebuild())

  if (!opts.still) {
    for (const p of patches) if (p.slot >= 0) seen.observe(p.el)
    section.addEventListener("pointerdown", down)
    section.addEventListener("pointermove", move)
    section.addEventListener("pointerleave", leave)
    section.addEventListener("selectstart", noSelect)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
  }

  return {
    dispose() {
      gone = true
      cancelAnimationFrame(raf)
      seen.disconnect()
      watcher.disconnect()
      section.removeEventListener("pointerdown", down)
      section.removeEventListener("pointermove", move)
      section.removeEventListener("pointerleave", leave)
      section.removeEventListener("selectstart", noSelect)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      for (const w of words) w.el.style.transform = ""
      host.replaceChildren()
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
  }
}
