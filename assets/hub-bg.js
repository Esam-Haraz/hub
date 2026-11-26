/* Ribbon Glow, adapted from the Originkit source supplied by the site owner.
   Original field composition retained. Vanilla WebGL2; no runtime dependencies.
   Bounded pixel budget, adaptive quality, static reduced-motion mode, and pause
   while hidden prevent a decorative effect from owning the page. */
(function () {
  "use strict";
  const canvas = document.getElementById("hub-hero-canvas");
  const hero = document.getElementById("hub-background");
  if (!canvas || !hero) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = matchMedia("(pointer: coarse)");
  /* Retain query objects for live preference changes after rendering settles. */
  canvas._hubMediaQueries = { reduce, coarse };
  const constrained = (navigator.deviceMemory || 8) <= 2;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const gl = canvas.getContext("webgl2", {
    alpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: "low-power", preserveDrawingBuffer: false
  });
  if (!gl) {
    hero.dataset.ribbonMode = "css-fallback";
    return;
  }
  const vertex = `#version 300 es
  const vec2 P[3] = vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));
  void main(){gl_Position=vec4(P[gl_VertexID],0.,1.);}`;
  const fieldSource = `#version 300 es
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform float uSize;
  uniform float uAngle;
  uniform vec2 uMouse;
  uniform float uOn;
  uniform float uReach;
  uniform vec2 uVel;
  out vec4 o;
  const float LAYERS=84.0;
  const float TWIST=1.25;
  const float DRAG=.18;
  const float GAIN=.62;
  const vec2 CENTRE=vec2(-.62,.24);
  const float TILT=.6;
  const float ZOOM=1.05;
  const float THETA=2.13;
  const float SHEAR=.963;
  const float SHRINK=.953;
  const vec2 WARP_FREQ=vec2(.42,2.4);
  const vec2 WARP_AMP=vec2(.13,.027);
  const vec2 ASPECT=vec2(2.1,.17);
  const float OFFSET=.36;
  const float GLOW=.0021;
  const float SOFT=.0019;
  const float FALLOFF=.37;
  const float PHASE=12.;
  const float CYCLE=.16;
  const float HUE_TRAVEL=2.;
  mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  void main(){
    vec2 pos=(gl_FragCoord.xy-.5*uRes)/uRes.y;
    vec2 d=pos-uMouse;
    float w=uOn*exp(-dot(d,d)/(uReach*uReach));
    if(w>1e-4)pos=uMouse+rot(w*TWIST)*d*(1.-.3*min(w,1.))-uVel*min(w,1.)*DRAG;
    pos=rot(uAngle)*pos/uSize;
    float t=uTime*.49+PHASE;
    float breath=(-sin(uTime*.735)+sin(uTime*.49+1.))*.25+.5;
    vec2 u=rot(TILT)*((pos-CENTRE)*(ZOOM-breath*.085));
    mat2 fold=mat2(cos(THETA),sin(THETA),-SHEAR,cos(THETA));
    vec3 col=vec3(0.);
    for(float i=1.;i<=LAYERS;i+=1.){
      u.x-=sin(u.y*WARP_FREQ.x+t+i*.007)*WARP_AMP.x;
      u.y-=sin(u.x*WARP_FREQ.y-t+i*.02)*WARP_AMP.y;
      u=fold*u*SHRINK;
      vec2 q=(u-vec2(OFFSET+breath*.1,0.))*ASPECT;
      float g=GLOW/(dot(q,q)+SOFT)*(.25+breath*.4);
      float r=length(u);
      float k=sin(i*CYCLE+t*1.2+r*HUE_TRAVEL)*.5+.5;
      col+=g*mix(uC1,uC2,k)*(.62+.5*k)*exp2(-r*FALLOFF);
    }
    vec3 x=max(col*GAIN,0.);
    col=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    col=pow(clamp(col,0.,1.),vec3(.85,.92,.98));
    col*=1.-smoothstep(.5,1.6,length(pos))*.07;
    o=vec4(col,1.);
  }`;
  const finishSource = `#version 300 es
  precision highp float;
  uniform sampler2D uField;
  uniform vec2 uRes;
  uniform float uTime;
  uniform vec3 uBg;
  uniform float uPaper;
  out vec4 o;
  float ign(vec2 p,float f){
    p+=5.588238*mod(f,64.);
    return fract(52.9829189*fract(.06711056*p.x+.00583715*p.y));
  }
  void main(){
    vec2 frag=gl_FragCoord.xy;
    vec3 L=max(texture(uField,frag/uRes).rgb,0.);
    vec3 dark=uBg+L*(1.-uBg);
    float strength=clamp(max(L.r,max(L.g,L.b)),0.,1.);
    vec3 paper=uBg*(1.-strength)+L*.96;
    vec3 col=mix(dark,paper,uPaper);
    col+=(ign(frag,floor(uTime*24.))-.5)/255.;
    o=vec4(clamp(col,0.,1.),1.);
  }`;

  function compileProgram(source) {
    const shaders = [];
    const program = gl.createProgram();
    if (!program) return null;
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type);
      if (!shader) {
        shaders.forEach((item) => gl.deleteShader(item));
        gl.deleteProgram(program);
        return null;
      }
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      shaders.push(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        shaders.forEach((item) => gl.deleteShader(item));
        gl.deleteProgram(program);
        return null;
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    shaders.forEach((item) => gl.deleteShader(item));
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    return program;
  }
  const field = compileProgram(fieldSource);
  const finish = compileProgram(finishSource);
  if (!field || !finish) {
    if (field) gl.deleteProgram(field);
    if (finish) gl.deleteProgram(finish);
    hero.dataset.ribbonMode = "css-fallback";
    return;
  }
  function uniforms(program, names) {
    return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
  }
  const uf = uniforms(field, ["uRes", "uTime", "uC1", "uC2", "uSize", "uAngle", "uMouse", "uOn", "uReach", "uVel"]);
  const un = uniforms(finish, ["uField", "uRes", "uTime", "uBg", "uPaper"]);
  const vao = gl.createVertexArray();
  const fbo = gl.createFramebuffer();
  const texture = gl.createTexture();
  if (!vao || !fbo || !texture) {
    gl.deleteVertexArray(vao); gl.deleteFramebuffer(fbo); gl.deleteTexture(texture);
    gl.deleteProgram(field); gl.deleteProgram(finish);
    hero.dataset.ribbonMode = "css-fallback";
    return;
  }
  gl.bindVertexArray(vao);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  let width = 1, height = 1, fw = 1, fh = 1, cssW = 1, cssH = 1;
  let raf = 0, lastDraw = 0, clock = 0, visible = true, lost = false;
  let quality = coarse.matches ? 0.65 : 1;
  let slowFrames = 0, adaptiveStatic = false;
  let rgbOne = [0, 0.8, 0.9], rgbTwo = [0.1, 0.4, 0.9], rgbBg = [0, 0, 0];
  const pointer = { x: 0, y: 0, mx: 0, my: 0, vx: 0, vy: 0, on: 0, inside: false };
  const staticOnly = () => reduce.matches || constrained || saveData || adaptiveStatic;
  function rgb(hex) {
    const n = parseInt(hex.trim().slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function palette() {
    const style = getComputedStyle(document.documentElement);
    rgbOne = rgb(style.getPropertyValue("--ribbon-one"));
    rgbTwo = rgb(style.getPropertyValue("--ribbon-two"));
    rgbBg = rgb(style.getPropertyValue("--ribbon-background"));
  }
  function resize() {
    if (lost) return;
    const rect = hero.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    const scale = Math.min(devicePixelRatio || 1, 1.25) * quality;
    const budget = Math.min(1, Math.sqrt(1400000 / (cssW * cssH * scale * scale)));
    width = Math.max(1, Math.round(cssW * scale * budget));
    height = Math.max(1, Math.round(cssH * scale * budget));
    fw = Math.max(1, Math.round(width / 2));
    fh = Math.max(1, Math.round(height / 2));
    canvas.width = width;
    canvas.height = height;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      lost = true;
      stop();
      delete hero.dataset.ribbonReady;
      hero.dataset.ribbonMode = "css-fallback";
      return;
    }
    draw(0);
  }
  function draw(dt) {
    if (lost) return;
    const influence = pointer.inside && !staticOnly() && !coarse.matches ? 1 : 0;
    pointer.on += (influence - pointer.on) * (1 - Math.exp(-dt * 5));
    const nx = pointer.mx + (pointer.x - pointer.mx) * (1 - Math.exp(-dt * 16));
    const ny = pointer.my + (pointer.y - pointer.my) * (1 - Math.exp(-dt * 16));
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 8);
      pointer.vx += ((nx - pointer.mx) / dt - pointer.vx) * k;
      pointer.vy += ((ny - pointer.my) / dt - pointer.vy) * k;
    }
    pointer.mx = nx; pointer.my = ny;
    const speed = Math.hypot(pointer.vx, pointer.vy) / cssH;
    const cap = speed > 3 ? 3 / speed : 1;
    gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, fw, fh);
    gl.useProgram(field);
    gl.uniform2f(uf.uRes, fw, fh);
    gl.uniform1f(uf.uTime, clock);
    gl.uniform3fv(uf.uC1, rgbOne);
    gl.uniform3fv(uf.uC2, rgbTwo);
    gl.uniform1f(uf.uSize, 1);
    gl.uniform1f(uf.uAngle, -Math.PI);
    gl.uniform2f(uf.uMouse, (pointer.mx - cssW / 2) / cssH, (cssH / 2 - pointer.my) / cssH);
    gl.uniform1f(uf.uOn, pointer.on);
    gl.uniform1f(uf.uReach, 240 / cssH);
    gl.uniform2f(uf.uVel, pointer.vx / cssH * cap, -pointer.vy / cssH * cap);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(finish);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(un.uField, 0);
    gl.uniform2f(un.uRes, width, height);
    gl.uniform1f(un.uTime, clock);
    gl.uniform3fv(un.uBg, rgbBg);
    const lum = rgbBg[0] * 0.2126 + rgbBg[1] * 0.7152 + rgbBg[2] * 0.0722;
    gl.uniform1f(un.uPaper, Math.min(1, Math.max(0, (lum - 0.35) / 0.3)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hero.dataset.ribbonReady = "true";
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    lastDraw = 0;
  }
  function frame(now) {
    raf = 0;
    if (lost || !visible || document.hidden || staticOnly()) return;
    const interval = 1000 / (coarse.matches ? 24 : 30);
    const gap = now - lastDraw;
    if (!lastDraw || gap >= interval - 1) {
      const dt = lastDraw ? Math.min(gap / 1000, 0.05) : 0;
      slowFrames = gap > 95 && lastDraw ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 24) {
        slowFrames = 0;
        if (quality > 0.4) {
          quality *= 0.7;
          resize();
        } else {
          adaptiveStatic = true;
          hero.dataset.ribbonMode = "adaptive-static";
          draw(0);
          return;
        }
      }
      lastDraw = now;
      clock = (clock + dt * 0.65) % 3600;
      draw(dt);
    }
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    stop();
    if (lost) return;
    hero.dataset.ribbonMode = staticOnly() ? "static" : "animated";
    if (!document.hidden && visible) {
      if (staticOnly()) { pointer.on = 0; draw(0); }
      else raf = requestAnimationFrame(frame);
    }
  }
  document.addEventListener("pointermove", (event) => {
    if (coarse.matches || staticOnly() || !visible) return;
    const r = hero.getBoundingClientRect();
    pointer.x = event.clientX - r.left;
    pointer.y = event.clientY - r.top;
    if (!pointer.inside) { pointer.mx = pointer.x; pointer.my = pointer.y; }
    pointer.inside = true;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer.inside = false; });
  window.addEventListener("blur", () => { pointer.inside = false; });
  document.addEventListener("visibilitychange", sync);
  reduce.addEventListener("change", sync);
  coarse.addEventListener("change", sync);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault(); lost = true; stop();
    delete hero.dataset.ribbonReady;
    hero.dataset.ribbonMode = "css-fallback";
  });
  const themeObserver = new MutationObserver(() => { palette(); if (!document.hidden && visible) draw(0); });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; sync(); }, { threshold: 0 }).observe(hero);
  }
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(resize).observe(hero);
  else window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", sync);
  palette();
  resize();
  sync();
})();
