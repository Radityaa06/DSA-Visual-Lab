(function(){
 const nav=document.getElementById("tracelab-mobile-app-nav"),backdrop=document.getElementById("tracelab-mobile-map-backdrop"),sidebar=document.getElementById("courseMapSidebar");
 if(!nav||!sidebar||!backdrop)return;
 const mobile=()=>window.matchMedia("(max-width:600px)").matches;
 const setActive=action=>nav.querySelectorAll("button").forEach(x=>x.classList.toggle("is-active",x.dataset.mobileAction===action));
 const closeMap=()=>{
  document.body.classList.remove("mobile-map-open");
  backdrop.setAttribute("aria-hidden","true");
  if(mobile()){sidebar.inert=true;sidebar.setAttribute("aria-hidden","true");}
  else{sidebar.inert=false;sidebar.setAttribute("aria-hidden","false");}
 };
 const openMap=()=>{
  if(typeof window.__tracelabPrepareTopics==="function")window.__tracelabPrepareTopics();
  sidebar.hidden=false;
  sidebar.inert=false;
  sidebar.setAttribute("aria-hidden","false");
  document.body.classList.add("mobile-map-open");
  backdrop.setAttribute("aria-hidden","false");
 };
 nav.addEventListener("click",e=>{
  const b=e.target.closest("[data-mobile-action]");if(!b)return;
  const action=b.dataset.mobileAction;
  if(action==="topics"){
   if(document.body.classList.contains("mobile-map-open")){closeMap();}
   else{openMap();setActive("topics");}
   return;
  }
  closeMap();
  setActive(action);
  if(action==="learn"){if(typeof window.__tracelabOpenLearn==="function")window.__tracelabOpenLearn();else window.scrollTo({top:0,behavior:"smooth"});return;}
  if(action==="flow"){if(typeof window.__tracelabOpenFlow==="function")window.__tracelabOpenFlow();else document.getElementById("walkthroughBtn")?.click();return;}
  if(action==="labs"){if(typeof window.__tracelabOpenLabs==="function")window.__tracelabOpenLabs();else document.getElementById("labs")?.click();return;}
  if(action==="notes"){if(typeof window.__tracelabOpenNotes==="function")window.__tracelabOpenNotes();}
 });
 backdrop.addEventListener("click",closeMap);
 sidebar.addEventListener("click",e=>{
  if(e.target.closest("button.topic")&&mobile()&&document.body.classList.contains("mobile-map-open")){
   closeMap();
   setActive("learn");
  }
 });
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMap();});
 window.addEventListener("resize",()=>{if(!mobile())closeMap();});
})();
