(function(){
 const nav=document.getElementById("tracelab-mobile-app-nav"),backdrop=document.getElementById("tracelab-mobile-map-backdrop"),sidebar=document.getElementById("courseMapSidebar");
 if(!nav||!sidebar||!backdrop)return;
 const mobile=()=>window.matchMedia("(max-width:600px)").matches;
 const closeMap=()=>{
  document.body.classList.remove("mobile-map-open");
  backdrop.setAttribute("aria-hidden","true");
  if(mobile()){sidebar.inert=true;sidebar.setAttribute("aria-hidden","true");}
  else{sidebar.inert=false;sidebar.setAttribute("aria-hidden","false");}
 };
 const openMap=()=>{sidebar.inert=false;sidebar.setAttribute("aria-hidden","false");document.body.classList.add("mobile-map-open");backdrop.setAttribute("aria-hidden","false");};
 nav.addEventListener("click",e=>{
  const b=e.target.closest("[data-mobile-action]");if(!b)return;
  const action=b.dataset.mobileAction;
  if(action==="topics"){
   if(document.body.classList.contains("mobile-map-open"))closeMap();
   else{openMap();nav.querySelectorAll("button").forEach(x=>x.classList.toggle("is-active",x===b));}
   return;
  }
  closeMap();
  nav.querySelectorAll("button").forEach(x=>x.classList.toggle("is-active",x===b));
  if(action==="learn"){if(typeof window.__tracelabOpenLearn==="function")window.__tracelabOpenLearn();else window.scrollTo({top:0,behavior:"smooth"});return;}
  if(action==="labs")document.getElementById("labs")?.click();
 });
 backdrop.addEventListener("click",closeMap);
 sidebar.addEventListener("click",e=>{
  if(e.target.closest("button.topic")&&mobile()&&document.body.classList.contains("mobile-map-open")){
   sidebar.inert=false;
   sidebar.setAttribute("aria-hidden","false");
   nav.querySelectorAll("button").forEach(x=>x.classList.toggle("is-active",x.dataset.mobileAction==="topics"));
  }
 });
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMap();});
 window.addEventListener("resize",()=>{if(!mobile())closeMap();});
})();
