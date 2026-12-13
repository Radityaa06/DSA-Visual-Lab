(function(){
 const nav=document.getElementById("tracelab-mobile-app-nav"),backdrop=document.getElementById("tracelab-mobile-map-backdrop"),sidebar=document.getElementById("courseMapSidebar"),practice=document.getElementById("tracelab-mobile-practice-panel");
 if(!nav||!sidebar||!backdrop||!practice)return;
 const mobile=()=>window.matchMedia("(max-width:600px)").matches;
 const setActive=action=>nav.querySelectorAll("[data-mobile-action]").forEach(x=>{
  const active=x.dataset.mobileAction===action;
  x.classList.toggle("is-active",active);
  if(active)x.setAttribute("aria-current","page");
  else x.removeAttribute("aria-current");
 });
 const syncActive=()=>setActive(practice.open?"practice":document.getElementById("tlCourseHome")?"home":"learn");
 const closeMap=()=>{
  document.body.classList.remove("mobile-map-open");
  backdrop.setAttribute("aria-hidden","true");
  nav.querySelector('[data-mobile-action="learn"]')?.setAttribute("aria-expanded","false");
  if(mobile()){sidebar.inert=true;sidebar.setAttribute("aria-hidden","true");}
  else{sidebar.inert=false;sidebar.setAttribute("aria-hidden","false");}
 };
 const openMap=()=>{
  if(practice.open)practice.close();
  sidebar.inert=false;
  sidebar.setAttribute("aria-hidden","false");
  document.body.classList.add("mobile-map-open");
  backdrop.setAttribute("aria-hidden","false");
  nav.querySelector('[data-mobile-action="learn"]')?.setAttribute("aria-expanded","true");
 };
 const openPractice=()=>{
  closeMap();
  setActive("practice");
  if(!practice.open)practice.showModal();
  practice.querySelector("[data-practice-close]")?.focus();
 };
 nav.addEventListener("click",e=>{
  const b=e.target.closest("[data-mobile-action]");if(!b)return;
  const action=b.dataset.mobileAction;
  if(action==="learn"){
   if(document.body.classList.contains("mobile-map-open"))closeMap();
   else openMap();
   setActive("learn");
   return;
  }
  closeMap();
  if(action==="home"){
   setActive("home");
   if(typeof window.__tracelabGoHome==="function")window.__tracelabGoHome();
   else window.scrollTo({top:0,behavior:"smooth"});
   return;
  }
  if(action==="practice")openPractice();
 });
 backdrop.addEventListener("click",closeMap);
 practice.addEventListener("click",e=>{
  const close=e.target.closest("[data-practice-close]");
  if(close){practice.close();return;}
  const button=e.target.closest("[data-practice-target]");
  if(!button)return;
  const targets={
   compiler:"#compilerSwitch",
   exam:"#examCenterBtn",
   daily:"#railDailyBtn",
   labs:"#labs",
   interview:"#railInterviewBtn",
   notes:"#notesBtn",
   vault:"#railVaultBtn"
  };
  const target=targets[button.dataset.practiceTarget];
  practice.close();
  if(target)document.querySelector(target)?.click();
  else if(button.dataset.practiceTarget==="visualizer")window.__tracelabOpenTopicIndex?.(0,"Visualize");
  setActive("practice");
 });
 practice.addEventListener("close",syncActive);
 window.addEventListener("tracelab:home-rendered",()=>setActive("home"));
 window.addEventListener("tracelab:topic-rendered",()=>{closeMap();setActive("learn");});
 window.addEventListener("keydown",e=>{if(e.key==="Escape")closeMap();});
 window.addEventListener("resize",()=>{if(!mobile()||!document.body.classList.contains("mobile-map-open"))closeMap();});
 document.querySelectorAll("[data-practice-target]").forEach(button=>{
  const target={
   compiler:"#compilerSwitch",exam:"#examCenterBtn",daily:"#railDailyBtn",labs:"#labs",
   interview:"#railInterviewBtn",notes:"#notesBtn",vault:"#railVaultBtn"
  }[button.dataset.practiceTarget];
  if(target&&document.querySelector(target)?.hidden)button.hidden=true;
 });
 closeMap();
 syncActive();
})();
