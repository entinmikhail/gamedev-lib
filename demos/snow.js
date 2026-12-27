// Проминающийся снег. Карта деформации считается на процессоре и уходит в текстуру R16F,
// а WebGL 2 сдвигает по ней вершины и считает свет. Так демка работает и на слабых телефонах.
(() => {
  const CELL = 1 / 32; // размер ячейки карты в условных метрах
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uD; uniform vec2 uField; uniform float uDepth; uniform vec3 uSun; uniform vec3 uEye;
float hills(vec2 p){ return .13*sin(p.x*.62+1.3)*cos(p.y*.55)+.05*sin(p.x*1.7+p.y*1.1)+.018*sin(p.x*3.9-p.y*3.1+2.)+.35*smoothstep(6.,16.,length(p*vec2(.6,1.)))*sin(p.x*.3+p.y*.35); }
float dent(vec2 p){ return texture(uD,p/uField+.5).r; }
vec3 sky(float h){ return mix(vec3(1.,.80,.68),vec3(.55,.60,.95),clamp(h,0.,1.)); }
vec3 fog(vec3 c,float d){ return mix(c,sky(0.),1.-exp(-pow(max(d-9.,0.)*.052,1.6))); }`;

  const VS = COMMON + `
layout(location=0) in vec2 aGrid; uniform mat4 uVP; uniform float uCells; uniform int uGeo;
out vec3 vP; out vec2 vG;
float warp(float t,float h){ float u=abs(t); float x=u<.78? u/.78*h*1.04 : h*1.04+pow((u-.78)/.22,2.)*h*4.+(u-.78)/.22*h*.6; return sign(t)*x; }
void main(){
  vec2 p=vec2(warp(aGrid.x,uField.x*.5),warp(aGrid.y,uField.y*.5));
  float y=hills(p)+uDepth+(uGeo==1?dent(p):0.);
  vP=vec3(p.x,y,p.y); vG=(aGrid*.5+.5)*uCells; gl_Position=uVP*vec4(vP,1.);
}`;

  const FS = COMMON + `
in vec3 vP; in vec2 vG; uniform int uMode; uniform int uGeo; uniform vec4 uBall; out vec4 o;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float surf(vec2 p){ return hills(p)+dent(p)+.012*noise(p*9.)+.004*noise(p*31.); }
void main(){
  vec2 p=vP.xz; float d=dent(p), e=.028, dist=length(uEye-vP);
  vec3 n=normalize(vec3(surf(p-vec2(e,0))-surf(p+vec2(e,0)),2.*e,surf(p-vec2(0,e))-surf(p+vec2(0,e))));
  float lit=max(dot(n,uSun),0.), sh=1.;
  // Тень: идём по карте в сторону солнца и смотрим, не закрывает ли его борт
  vec2 dir=normalize(uSun.xz); float slope=uSun.y/length(uSun.xz);
  for(int i=1;i<=14;i++){ float t=float(i)*.05+float(i*i)*.0035; float over=dent(p+dir*t)-(d+slope*t+.012); sh=min(sh,1.-smoothstep(0.,.07,over)); }
  // Тень от снежного кома
  if(uBall.w>0.){ vec3 c=uBall.xyz-vP; float t=dot(c,uSun); float m=length(c-uSun*t); if(t>0.) sh*=smoothstep(uBall.w*.75,uBall.w*1.12,m); sh*=mix(.55,1.,smoothstep(uBall.w*.3,uBall.w*1.3,length(c.xz))); }
  float hole=clamp(-d/.55,0.,1.);
  vec3 amb=mix(vec3(.47,.50,.88),vec3(.27,.30,.72),hole)*(.72+.28*n.y);
  vec3 c=vec3(.95,.95,.97)*(amb*.72+vec3(1.12,.80,.58)*lit*sh);
  c+=vec3(.10,.13,.32)*hole*(1.-sh*.6);
  float left=uDepth+d; c=mix(vec3(.36,.24,.22)*(amb+lit*sh),c,smoothstep(.015,.07,left+.03*noise(p*7.)));
  float g=hash(floor(p*95.)); c+=step(.9965,g)*sh*lit*.75*smoothstep(11.,3.,dist);
  c=fog(c,dist);
  if(uMode==1){ float k=clamp(d/uDepth,-1.,1.); vec3 m=mix(vec3(.93),vec3(.13,.10,.42),clamp(-k,0.,1.)); m=mix(m,vec3(1.,.42,.22),clamp(d*4.5,0.,1.)); c=fog(m*(.82+.18*n.y),dist*.7); }
  if(uMode==2){ vec2 w=fwidth(vG), q=abs(fract(vG-.5)-.5)/w; float l=1.-min(min(q.x,q.y),1.); c=mix(c*.62+vec3(.05,.04,.16),vec3(1.,.95,.9),l*.75*smoothstep(1.1,.35,max(w.x,w.y))); }
  o=vec4(c,1.);
}`;

  const SKYVS = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); v=p; gl_Position=vec4(p,1.,1.); }`;
  const SKYFS = COMMON + `
in vec2 v; uniform vec4 uCam; uniform vec2 uYaw; out vec4 o;
float ridge(float x,float s){ return .5*sin(x*2.1+s)+.3*sin(x*4.7+s*2.3)+.16*abs(sin(x*9.+s))+.06*sin(x*23.+s); }
void main(){
  float a=(v.y-uCam.x)*uCam.y; float x=v.x*uCam.y*uCam.z; vec3 c=sky(a*2.4);
  vec2 s=vec2(x-uYaw.x,a-.16); c+=vec3(1.,.72,.42)*.55*exp(-dot(s,s)*26.); c=mix(c,vec3(1.,.96,.86),smoothstep(.040,.036,length(s)));
  c=mix(c,vec3(.80,.66,.80),step(a,.075+.045*ridge(x*2.,1.))); c=mix(c,vec3(.93,.74,.74),step(a,.03+.03*ridge(x*3.,4.)));
  o=vec4(c,1.);
}`;

  const BALLVS = COMMON + `
layout(location=0) in vec3 aP; uniform mat4 uVP; uniform vec4 uBall; uniform mat3 uRot; out vec3 vN; out vec3 vL; out vec3 vP;
void main(){ float b=1.+.05*sin(aP.x*7.+aP.y*3.)*sin(aP.y*6.+aP.z*5.); vec3 q=uRot*aP; vN=q; vL=aP; vP=uBall.xyz+q*uBall.w*b; gl_Position=uVP*vec4(vP,1.); }`;
  const BALLFS = COMMON + `
in vec3 vN; in vec3 vL; in vec3 vP; out vec4 o;
void main(){ vec3 g=vec3(sin(vL.y*13.+vL.z*8.),sin(vL.z*12.+vL.x*9.),sin(vL.x*14.+vL.y*7.)); vec3 n=normalize(normalize(vN)+g*.10);
  float l=max(dot(n,uSun),0.); vec3 amb=mix(vec3(.30,.32,.72),vec3(.52,.55,.92),n.y*.5+.5);
  o=vec4(fog(vec3(.96)*(amb*.74+vec3(1.12,.80,.58)*l),length(uEye-vP)),1.); }`;

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

  function engine(canvas, opt) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const phone = matchMedia('(pointer:coarse)').matches;
    const [FW, FD] = opt.field, NX = FW / CELL, NZ = FD / CELL;
    const D = new Float32Array(NX * NZ);
    const S = { depth: 0.5, rim: 0.5, refill: 0, sun: 0.62, pitch: opt.pitch, mode: 0, geo: 1, tool: 'hand', ...opt.state };
    let dirty = true, draw = true, alive = true, shown = true, raf = 0, ball = null, last = 0;

    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
        gl.attachShader(p, h);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    const pSnow = prog(VS, FS), pSky = prog(SKYVS, SKYFS), pBall = prog(BALLVS, BALLFS);

    const mesh = (data, size, idx) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      return { vao, n: idx.length };
    };
    const M = phone ? 190 : 260;
    const grid = (m, k, f) => {
      const v = [], ix = new Uint32Array(m * k * 6); let q = 0;
      for (let j = 0; j <= k; j++) for (let i = 0; i <= m; i++) v.push(...f(i / m, j / k));
      for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1; ix.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
      return [new Float32Array(v), ix];
    };
    const [gv, gi] = grid(M, M, (x, y) => [x * 2 - 1, y * 2 - 1]);
    const ground = mesh(gv, 2, gi);
    const [sv, si] = grid(36, 20, (x, y) => { const a = x * 6.28318, b = y * 3.14159; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; });
    const sphere = mesh(sv, 3, si);

    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, NX, NZ);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.enable(gl.DEPTH_TEST);

    // Главная операция. sdf(x, z) < 0 внутри следа; press — глубина; r — ширина спада по краю.
    function stamp(cx, cz, reach, r, press, sdf) {
      const i0 = Math.max(2, Math.floor((cx - reach + FW / 2) / CELL)), i1 = Math.min(NX - 3, Math.ceil((cx + reach + FW / 2) / CELL));
      const j0 = Math.max(2, Math.floor((cz - reach + FD / 2) / CELL)), j1 = Math.min(NZ - 3, Math.ceil((cz + reach + FD / 2) / CELL));
      let moved = 0, sum = 0; const ring = [];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * CELL - FW / 2 - cx, z = (j + 0.5) * CELL - FD / 2 - cz, s = sdf(x, z), k = j * NX + i;
        if (s < 0) {
          const q = clamp(1 + s / r, 0, 1), to = -Math.min(press * (1 - q * q * q * q), S.depth * 0.97);
          if (to < D[k]) { moved += D[k] - to; D[k] = to; }
        } else if (s < r * 0.95 && D[k] > -0.05) {
          const w = Math.sin((s / (r * 0.95)) * Math.PI) ** 2; ring.push(k, w); sum += w;
        }
      }
      // Вытесненный снег не исчезает: часть его уходит в борт вокруг следа
      if (sum > 0 && moved > 0) {
        const add = (moved * S.rim * 0.55) / sum;
        for (let n = 0; n < ring.length; n += 2) D[ring[n]] = Math.min(D[ring[n]] + add * ring[n + 1], 0.05 + S.rim * 0.3);
      }
      dirty = draw = true;
    }
    const circle = r => (x, z) => Math.hypot(x, z) - r;
    function boot(x, z, ang, side) {
      const c = Math.cos(ang), s = Math.sin(ang), ox = x - s * 0.23 * side, oz = z + c * 0.23 * side;
      const cap = (u, v, a, b, r) => Math.hypot(u - clamp(u, a, b), v) - r;
      stamp(ox, oz, 0.7, 0.155, S.depth * 0.66, (dx, dz) => {
        const u = dx * c + dz * s, v = -dx * s + dz * c;
        return Math.min(cap(u, v, 0.04, 0.24, 0.17), cap(u, v, -0.27, -0.2, 0.14));
      });
    }

    // Путь пальца превращаем в цепочку отпечатков, иначе при быстром свайпе будут дырки
    function stroke(tool) {
      let px = null, pz = null, rest = 0, side = 1;
      return (x, z) => {
        if (px === null) {
          px = x; pz = z;
          if (tool === 'hand') stamp(x, z, 0.62, 0.24, S.depth * 0.8, circle(0.24));
          if (tool === 'ball') ball = { x, z, r: 0.24, rot: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
          draw = true; return;
        }
        const len = Math.hypot(x - px, z - pz); if (len < 1e-4) return;
        const ux = (x - px) / len, uz = (z - pz) / len, gap = tool === 'boots' ? 0.72 : 0.06;
        let at = gap - rest;
        for (; at <= len; at += gap) {
          const sx = px + ux * at, sz = pz + uz * at;
          if (tool === 'hand') stamp(sx, sz, 0.62, 0.24, S.depth * 0.8, circle(0.24));
          if (tool === 'boots') { boot(sx, sz, Math.atan2(uz, ux), side); side = -side; }
          if (tool === 'ball') {
            const fresh = D[clamp(Math.floor((sz + FD / 2) / CELL), 0, NZ - 1) * NX + clamp(Math.floor((sx + FW / 2) / CELL), 0, NX - 1)] > -0.12;
            if (fresh) ball.r = Math.min(0.95, ball.r + 0.0045);
            const w = ball.r * 0.72; stamp(sx, sz, w * 2.1, w, Math.min(S.depth * 0.9, ball.r * 0.6), circle(w));
            const a = gap / ball.r, c = Math.cos(a), s = Math.sin(a), t = 1 - c, ax = uz, az = -ux; // ось поперёк движения
            const R = [t * ax * ax + c, s * az, t * ax * az, -s * az, c, s * ax, t * ax * az, -s * ax, t * az * az + c], B = ball.rot, N = [];
            for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) N.push(R[row] * B[col * 3] + R[3 + row] * B[col * 3 + 1] + R[6 + row] * B[col * 3 + 2]);
            ball.rot = N; ball.x = sx; ball.z = sz;
          }
        }
        rest = len - (at - gap); px = x; pz = z; draw = true;
      };
    }

    const hills = (x, z) => 0.13 * Math.sin(x * 0.62 + 1.3) * Math.cos(z * 0.55) + 0.05 * Math.sin(x * 1.7 + z * 1.1);
    let cam;
    function camera() {
      const asp = canvas.width / canvas.height, th = Math.tan(0.31), p = (S.pitch * Math.PI) / 180;
      const dist = opt.dist * Math.max(1, (opt.fit || 1.15) / asp), tz = opt.look || 0;
      const eye = [0, S.depth + Math.sin(p) * dist, tz + Math.cos(p) * dist], f = norm(sub([0, S.depth * 0.5, tz], eye));
      const r = norm(cross(f, [0, 1, 0])), u = cross(r, f), n = 0.1, far = 90;
      const a = 1 / (th * asp), b = 1 / th, c = (far + n) / (n - far), d = (2 * far * n) / (n - far);
      const vp = [r[0] * a, u[0] * b, -f[0] * c, f[0], r[1] * a, u[1] * b, -f[1] * c, f[1], r[2] * a, u[2] * b, -f[2] * c, f[2],
        -dot(r, eye) * a, -dot(u, eye) * b, dot(f, eye) * c + d, -dot(f, eye)];
      cam = { eye, f, r, u, th, asp, vp, horizon: Math.tan(p) / th };
    }
    function pick(ev) {
      const b = canvas.getBoundingClientRect(), x = ((ev.clientX - b.left) / b.width) * 2 - 1, y = 1 - ((ev.clientY - b.top) / b.height) * 2;
      camera();
      const d = cam.f.map((v, i) => v + cam.r[i] * x * cam.th * cam.asp + cam.u[i] * y * cam.th);
      if (d[1] > -0.02) return null;
      let t = (S.depth - cam.eye[1]) / d[1];
      for (let i = 0; i < 3; i++) t = (S.depth + hills(cam.eye[0] + d[0] * t, cam.eye[2] + d[2] * t) - cam.eye[1]) / d[1];
      const px = cam.eye[0] + d[0] * t, pz = cam.eye[2] + d[2] * t;
      return Math.abs(px) < FW / 2 + 1 && Math.abs(pz) < FD / 2 + 1 ? [px, pz] : null;
    }

    function render() {
      camera();
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
      const el = S.sun * 0.95 + 0.12, sun = norm([-0.62, Math.tan(el), -0.78]);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      if (dirty) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NZ, gl.RED, gl.FLOAT, D); dirty = false; }
      const B = ball ? [ball.x, hills(ball.x, ball.z) + Math.max(0.03, S.depth - Math.min(S.depth * 0.9, ball.r * 0.6)) + ball.r * 0.96, ball.z, ball.r] : [0, 0, 0, 0];
      const use = ({ p, u }) => {
        gl.useProgram(p); gl.uniform1i(u.uD, 0); gl.uniform2f(u.uField, FW, FD); gl.uniform1f(u.uDepth, S.depth);
        gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uEye, cam.eye); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform4fv(u.uBall, B); return u;
      };
      gl.disable(gl.DEPTH_TEST); let u = use(pSky);
      gl.uniform4f(u.uCam, cam.horizon, cam.th, cam.asp, 0); gl.uniform2f(u.uYaw, opt.sunX ?? -0.3, 0); gl.bindVertexArray(ground.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      u = use(pSnow); gl.uniform1f(u.uCells, M); gl.uniform1i(u.uMode, S.mode); gl.uniform1i(u.uGeo, S.geo);
      gl.bindVertexArray(ground.vao); gl.drawElements(gl.TRIANGLES, ground.n, gl.UNSIGNED_INT, 0);
      if (ball) { u = use(pBall); gl.uniformMatrix3fv(u.uRot, false, ball.rot); gl.bindVertexArray(sphere.vao); gl.drawElements(gl.TRIANGLES, sphere.n, gl.UNSIGNED_INT, 0); }
    }

    function frame(ts) {
      raf = 0; if (!alive || !shown) return;
      const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
      if (opt.tick) opt.tick(dt);
      if (S.refill > 0) {
        // Снегопад: каждый кадр возвращаем карту чуть ближе к нулю
        const k = S.refill * dt; let any = false;
        for (let i = 0; i < D.length; i++) { const v = D[i]; if (v !== 0) { D[i] = v < 0 ? Math.min(0, v + k) : Math.max(0, v - k); any = true; } }
        if (any) dirty = draw = true;
      }
      if (draw) { draw = false; render(); }
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && alive && shown) raf = requestAnimationFrame(frame); };

    const ro = new ResizeObserver(() => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      const k = Math.min(devicePixelRatio || 1, phone ? 1.6 : 2, Math.sqrt((phone ? 7e5 : 1.6e6) / (w * h)));
      canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); render(); wake();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(es => { shown = es[es.length - 1].isIntersecting; if (shown) { draw = true; wake(); } });
    io.observe(canvas);

    let active = null, id = null;
    const down = e => { if (id !== null) return; const p = pick(e); if (!p) return; id = e.pointerId; try { canvas.setPointerCapture(id); } catch {} active = stroke(S.tool); active(...p); opt.onTouch?.(); };
    const go = e => { if (e.pointerId !== id) return; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = pick(c); if (p) active(...p); } };
    const up = e => { if (e.pointerId === id) id = active = null; };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', go);
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

    return {
      S, stroke, stats: () => { let m = 0; for (const v of D) m = Math.min(m, v); return m; },
      set(o) {
        if (o.depth !== undefined && o.depth !== S.depth) { const k = o.depth / S.depth; for (let i = 0; i < D.length; i++) D[i] *= k; dirty = true; }
        Object.assign(S, o); draw = true; wake();
      },
      clear() { D.fill(0); ball = null; dirty = draw = true; },
      destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
  }

  const along = (go, f, n = 40) => { for (let i = 0; i <= n; i++) go(...f(i / n)); };
  const noGL = root => { root.innerHTML = '<p class="nogl">Этот браузер не дал запустить WebGL 2, поэтому снега здесь не видно. Попробуй открыть страницу в свежем Chrome или Safari.</p>'; return { destroy() {} }; };

  // Шапка главной: то же самое, но без настроек
  GDL.demos.snowHero = root => {
    const canvas = document.createElement('canvas'); canvas.style.touchAction = 'pan-y'; canvas.setAttribute('aria-hidden', 'true'); root.append(canvas);
    let auto = null, t = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const e = engine(canvas, { field: [18, 10], pitch: 15, dist: 8.8, fit: 1.35, look: -0.2, sunX: 0.34, state: { depth: 0.55 },
      onTouch: () => { auto = null; root.dispatchEvent(new CustomEvent('touched', { bubbles: true })); },
      tick: dt => { if (!auto) return; t += dt * 0.17; auto(...path(Math.min(t, 1))); if (t >= 1) auto = null; } });
    if (!e) return noGL(root);
    const path = k => [-4.6 + k * 6, 2.2 + Math.sin(k * 5.2) * 0.75 - k * 1.5];
    along(e.stroke('boots'), k => [5.2 - k * 5.4, -1.9 + k * 2.6 + Math.sin(k * 4) * 0.5]);
    e.S.tool = 'ball'; const go = e.stroke('ball');
    if (calm) along(go, path, 200); else auto = go;
    return e;
  };

  GDL.demos.snow = root => {
    root.innerHTML = `
      <div class="stage"><canvas aria-label="Поле снега. Проведи пальцем или мышью, чтобы промять его."></canvas><p class="hint">Проведи пальцем по снегу</p></div>
      <div class="panel">
        ${GDL.seg('tool', 'Чем мнём', [['hand', 'Рука'], ['boots', 'Ботинки'], ['ball', 'Снежный ком']])}
        ${GDL.seg('view', 'Что показать', [['0', 'Снег'], ['1', 'Карта высот'], ['2', 'Сетка']])}
        <div class="sliders">
          ${GDL.range('depth', 'Глубина снега', 10, 90, 50, ' см')}
          ${GDL.range('rim', 'Борт вокруг следа', 0, 100, 50, '%')}
          ${GDL.range('refill', 'Снегопад засыпает следы', 0, 100, 0, '%')}
          ${GDL.range('sun', 'Высота солнца', 5, 100, 55, '%')}
          ${GDL.range('pitch', 'Наклон камеры', 14, 80, 36, '°')}
        </div>
        <div class="row">${GDL.check('geo', 'Двигать геометрию', true)}<button type="button" class="btn" data-clear>Разгладить снег</button></div>
      </div>`;
    const canvas = root.querySelector('canvas'), hint = root.querySelector('.hint');
    const e = engine(canvas, { field: [10, 10], pitch: 36, dist: 8.2, fit: 1.25, look: 0.15, sunX: -0.3, onTouch: () => hint.classList.add('gone'), state: {} });
    if (!e) return noGL(root);
    const intro = () => {
      along(e.stroke('boots'), k => [-3.6 + k * 7.6, 1.5 - k * 3.1 + Math.sin(k * 5) * 0.5]);
      along(e.stroke('hand'), k => [-2.4 + Math.sin(k * 6.283) * 0.8, -1.4 + Math.cos(k * 6.283) * 0.8]);
    };
    const apply = v => e.set({ tool: v.tool, mode: +v.view, depth: v.depth / 100, rim: v.rim / 100, refill: (v.refill / 100) ** 2 * 0.5, sun: v.sun / 100, pitch: v.pitch, geo: v.geo ? 1 : 0 });
    const ui = GDL.bind(root, apply); apply(ui.get()); intro();
    root.querySelector('[data-clear]').onclick = () => e.clear();
    return { ...e, preset: v => ui.set(v) };
  };
})();
