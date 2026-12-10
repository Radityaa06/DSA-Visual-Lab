(function(){
 const intro=document.getElementById("tracelab-intro");if(!intro)return;
 let seenIntro=false;try{seenIntro=sessionStorage.getItem("tracelab-intro-seen")==="1"}catch(_e){}
 const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const MIN_DURATION=(reduced||seenIntro)?0:220,startedAt=performance.now();
 let closed=false,ready=Boolean(window.__tracelabAppReady)||document.readyState==="complete",raf=0,resizeObserver=null,finishTimer=0,safetyTimer=0,particles=[],canvasSize={w:0,h:0};
 const canvas=document.getElementById("tracelab-particles"),ctx=canvas&&canvas.getContext?canvas.getContext("2d"):null;
 function resize(){if(!canvas||!ctx)return;const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.5),w=rect.width,h=rect.height;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);canvasSize={w,h};particles=Array.from({length:Math.min(22,Math.max(12,Math.round(w*h/28000)))},()=>({x:Math.random()*w,y:Math.random()*h,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,r:.8+Math.random()*1.6,a:.25+Math.random()*.5}));}
 const closeNow=()=>{if(closed)return;closed=true;clearTimeout(finishTimer);clearTimeout(safetyTimer);try{sessionStorage.setItem("tracelab-intro-seen","1")}catch(_e){}intro.classList.add("is-leaving");if(raf)cancelAnimationFrame(raf);if(resizeObserver)resizeObserver.disconnect();window.removeEventListener("resize",resize);window.setTimeout(()=>intro.remove(),reduced?50:320);};
 const finish=()=>{if(closed||!ready)return;const remaining=MIN_DURATION-(performance.now()-startedAt);if(remaining>0){clearTimeout(finishTimer);finishTimer=window.setTimeout(finish,remaining);return}closeNow();};
 intro.addEventListener("click",closeNow);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!closed)closeNow()},{once:true});
 const markReady=()=>{ready=true;finish()};
 if(ready){finish();}else{window.addEventListener("tracelab:app-ready",markReady,{once:true});window.addEventListener("DOMContentLoaded",markReady,{once:true});window.addEventListener("load",markReady,{once:true});}
 safetyTimer=window.setTimeout(closeNow,1400);
 if(!reduced&&ctx){resizeObserver=window.ResizeObserver?new ResizeObserver(resize):null;if(resizeObserver)resizeObserver.observe(canvas);else window.addEventListener("resize",resize);resize();const draw=now=>{if(closed)return;const {w,h}=canvasSize,dark=document.body.dataset.theme==="dark";ctx.clearRect(0,0,w,h);const t=(now-startedAt)/1000;for(let i=0;i<particles.length;i++){const p=particles[i];p.x+=p.vx+Math.sin(t*.8+i)*.08;p.y+=p.vy;if(p.x<0)p.x=w;if(p.x>w)p.x=0;if(p.y<0)p.y=h;if(p.y>h)p.y=0;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=(dark?"rgba(96,165,250,":"rgba(10,132,255,")+p.a+")";ctx.fill();for(let j=i+1;j<particles.length;j++){const q=particles[j],dx=p.x-q.x,dy=p.y-q.y,dist=Math.hypot(dx,dy);if(dist<105){ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.strokeStyle=(dark?"rgba(56,189,248,":"rgba(99,102,241,")+((1-dist/105)*.18)+")";ctx.lineWidth=.75;ctx.stroke();}}}raf=requestAnimationFrame(draw)};raf=requestAnimationFrame(draw);}
})();
