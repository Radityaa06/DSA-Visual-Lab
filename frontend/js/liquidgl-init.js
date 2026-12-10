(function(){
 "use strict";
 let initialized=false,refreshTimer=0;
 function currentTint(){
  return document.body.dataset.theme==="dark"?"rgba(10, 16, 32, 0.38)":"rgba(255, 255, 255, 0.16)";
 }
 function syncLiquidGlassTheme(){
  const r=window.__liquidGLRenderer__;
  if(!r||!Array.isArray(r.lenses))return;
  const tint=currentTint();
  r.lenses.forEach(l=>{try{if(typeof l.setTint==="function")l.setTint(tint)}catch(_e){}});
  scheduleRefresh(true);
 }
 function scheduleRefresh(recapture=false){
  const r=window.__liquidGLRenderer__;
  if(!r)return;
  clearTimeout(refreshTimer);
  refreshTimer=setTimeout(()=>{
   try{
    if(recapture&&typeof r.captureSnapshot==="function")r.captureSnapshot();
    if(Array.isArray(r.lenses))r.lenses.forEach(l=>{try{l.updateMetrics()}catch(_e){}});
    if(typeof r.render==="function")r.render();
   }catch(_e){}
  },80);
 }
 function initLiquidGL(){
  if(initialized||typeof window.liquidGL!=="function")return;
  const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced)return;
  const intro=document.getElementById("tracelab-intro");
  if(intro&&intro.parentNode){
   setTimeout(initLiquidGL,260);
   return;
  }
  const targets=["header.top > .lgl-glass-pane"];
  if(window.matchMedia&&window.matchMedia("(max-width:600px)").matches){
   targets.push("#tracelab-mobile-app-nav > .lgl-glass-pane");
  }else{
   targets.push("#tlFloatingDock > .lgl-glass-pane");
  }
  initialized=true;
  try{
   window.liquidGL({
    engine:"auto",
    snapshot:"body",
    target:targets.join(", "),
    resolution:1.5,
    zIndex:99,
    refraction:0.012,
    aberration:0.01,
    bevelDepth:0.065,
    bevelWidth:0.14,
    frost:2.2,
    shadow:false,
    specular:true,
    reveal:"none",
    tilt:false,
    draggable:false,
    interaction:"none",
    magnify:1,
    tint:currentTint()
   });
   if(typeof window.liquidGL.syncWith==="function")window.liquidGL.syncWith();
  }catch(_e){}
 }
 window.addEventListener("tracelab:app-ready",()=>setTimeout(initLiquidGL,350),{once:true});
 window.addEventListener("load",()=>setTimeout(initLiquidGL,600),{once:true});
 const themeBtn=document.getElementById("theme");
 if(themeBtn)themeBtn.addEventListener("click",()=>setTimeout(syncLiquidGlassTheme,40));
 document.addEventListener("click",e=>{
  if(e.target.closest("#tabs button, #tree button.topic, #subjectMenu button, #labs, #walkthroughBtn, #homeBtn, #dockHome, #dockPrev, #dockNext, #dockDone, #dockBookmark, #prevTopicBtn, #nextTopicBtn, #brandHome, #tlStartLearning, #tlResumeBtn, #tlQuickViz, #tlQuickLabs, [data-home-subject], [data-open-unit], [data-expand-unit], [data-pin-open], [data-hit], [data-wt-course], [data-wt-unit], [data-wt-step], #wtToggleFlagship, #wtExpandTopics, #wtSoundToggle, #wtOpenSyllabusTopic, #wtOpenSyllabusTopicTop, #wtGoHome, #courseMapToggle, #courseMapReopen")){
   scheduleRefresh(true);
  }
 });
 window.addEventListener("resize",()=>scheduleRefresh(false),{passive:true});
})();
