// Curves respond to a mouse, then stop rendering once the spring settles.
(() => {
  const canvas = document.querySelector("#hub-hero-canvas");
  if (!canvas) return;
  const mode = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  const root = document.documentElement;
  let ctx, width, height, ink, frame = 0, last = 0;
  let x = .72, y = .4, tx = x, ty = y, force = 0, targetForce = 0;
  function schedule(){
    if (!frame && mode.matches && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function resize(){
    if (!mode.matches || document.hidden) {
      cancelAnimationFrame(frame);
      frame=last=0;
      canvas.width=canvas.height=0;
      return;
    }
    width=innerWidth; height=innerHeight;
    const density=Math.min(1.5,devicePixelRatio,Math.sqrt(3000000/(width*height)));
    canvas.width=Math.round(width*density);
    canvas.height=Math.round(height*density);
    ctx=canvas.getContext("2d");
    if(!ctx)return;
    ctx.setTransform(density,0,0,density,0,0);
    ink=getComputedStyle(root).getPropertyValue("--tone").trim();
    schedule();
  }
  function draw(time){
    frame=0;
    const blend=1-Math.exp(-Math.min(time-last||16,48)/105);
    last=time;
    x+=(tx-x)*blend; y+=(ty-y)*blend; force+=(targetForce-force)*blend;
    ctx.clearRect(0,0,width,height);
    const px=x*width, py=y*height, reach=Math.min(width*.42,390);
    if(force>.01){
      const halo=ctx.createRadialGradient(px,py,0,px,py,reach);
      halo.addColorStop(0,ink);halo.addColorStop(1,"transparent");
      ctx.globalAlpha=.105*force;ctx.fillStyle=halo;
      ctx.fillRect(px-reach,py-reach,reach*2,reach*2);
    }
    ctx.strokeStyle=ctx.fillStyle=ink;
    // Warp two contour bands around the cursor without moving any page content.
    for(let band=0;band<2;band++){
      for(let i=0;i<15;i++){
        const d=(i-7)/7;
        ctx.beginPath();
        for(let u=-12;u<=width+12;u+=12){
          const t=u/width, phase=t*5.2+band*2.35+d*.38;
          const baseline=height*(.35+band*.43+.16*Math.sin(phase)+d*.088);
          const attraction=force*Math.exp(-((u-px)**2+(baseline-py)**2)/(reach*reach));
          const v=baseline+(py-baseline)*attraction*.52+force*22*Math.sin(phase+4*x+2*y);
          ctx.lineTo(u,v);
        }
        ctx.globalAlpha=(.14-.075*Math.abs(d))*(band?.85:1);
        ctx.lineWidth=i===7?1.6:.85;
        ctx.stroke();
      }
    }
    if(force>.01){
      for(let u=Math.max(0,Math.floor((px-reach)/32)*32);u<Math.min(width,px+reach);u+=32){
        for(let v=Math.max(0,Math.floor((py-reach)/32)*32);v<Math.min(height,py+reach);v+=32){
          const w=Math.max(0,1-Math.hypot(u-px,v-py)/reach)*force;
          if(w<.06)continue;
          ctx.globalAlpha=.48*w;
          ctx.fillRect(u+(px-u)*w*.15,v+(py-v)*w*.15,1+w*2,1+w*2);
        }
      }
    }
    if(Math.abs(tx-x)+Math.abs(ty-y)+Math.abs(force-targetForce)>.001)schedule();
    else last=0;
  }
  function move(e){
    if(!mode.matches || e.pointerType!=="mouse")return;
    tx=e.clientX/width;ty=e.clientY/height;targetForce=1;schedule();
  }
  function rest(){targetForce=0;tx=.72;ty=.4;schedule()}
  addEventListener("pointermove",move,{passive:true});
  root.addEventListener("pointerleave",rest);
  addEventListener("blur",rest);
  addEventListener("resize",resize,{passive:true});
  mode.addEventListener("change",resize);
  document.addEventListener("visibilitychange",resize);
  new MutationObserver(resize).observe(root,{attributes:true,attributeFilter:["data-theme"]});
  resize();
})();
