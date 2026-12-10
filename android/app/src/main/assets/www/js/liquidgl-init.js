(function(){
 "use strict";
 // Pure CSS hardware-composited glass mode: avoids heavy html2canvas DOM rasterization on clicks/scroll.
 function syncLiquidGlassTheme(){
  const tint=document.body.dataset.theme==="dark"?"rgba(10, 16, 32, 0.38)":"rgba(255, 255, 255, 0.22)";
  document.documentElement.style.setProperty("--lgl-tint",tint);
 }
 window.addEventListener("tracelab:app-ready",syncLiquidGlassTheme,{once:true});
 const themeBtn=document.getElementById("theme");
 if(themeBtn)themeBtn.addEventListener("click",()=>setTimeout(syncLiquidGlassTheme,16));
})();
