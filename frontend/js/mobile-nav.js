(function(){
 const nav=document.getElementById("tracelab-mobile-app-nav");
 const backdrop=document.getElementById("tracelab-mobile-map-backdrop");
 const sidebar=document.getElementById("courseMapSidebar");
 const practice=document.getElementById("tracelab-mobile-practice-panel");
 if(!nav||!sidebar||!backdrop||!practice)return;

 const mobile=()=>window.matchMedia("(max-width:600px)").matches;
 let selectedPracticeTool=false;
 const setActive=action=>nav.querySelectorAll("[data-mobile-action]").forEach(item=>{
  const active=item.dataset.mobileAction===action;
  item.classList.toggle("is-active",active);
  if(active)item.setAttribute("aria-current","page");
  else item.removeAttribute("aria-current");
 });
 const syncActive=()=>{
  if(practice.open||selectedPracticeTool)setActive("practice");
  else if(document.body.classList.contains("mobile-map-open"))setActive("learn");
  else setActive(document.getElementById("tlCourseHome")?"home":"learn");
 };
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
 const practiceTargets={
  compiler:"compilerSwitch",
  exam:"examCenterBtn",
  daily:"railDailyBtn",
  labs:"labs",
  interview:"railInterviewBtn",
  notes:"notesBtn",
  vault:"railVaultBtn"
 };
 const syncPracticeTargets=()=>{
  Object.entries(practiceTargets).forEach(([key,id])=>{
   const card=practice.querySelector('[data-practice-target="'+key+'"]');
   const target=document.getElementById(id);
   if(card)card.hidden=!target||target.hidden;
  });
 };
 const openPractice=()=>{
  closeMap();
  selectedPracticeTool=false;
  syncPracticeTargets();
  setActive("practice");
  if(!practice.open)practice.showModal();
  practice.querySelector("[data-practice-close]")?.focus();
 };

 nav.addEventListener("click",event=>{
  const button=event.target.closest("[data-mobile-action]");
  if(!button)return;
  const action=button.dataset.mobileAction;
  if(action==="learn"){
   selectedPracticeTool=false;
   if(document.body.classList.contains("mobile-map-open"))closeMap();
   else openMap();
   setActive("learn");
   return;
  }
  closeMap();
  if(action==="home"){
   selectedPracticeTool=false;
   if(typeof window.__tracelabGoHome==="function")window.__tracelabGoHome();
   else window.scrollTo({top:0,behavior:"smooth"});
   setActive("home");
   return;
  }
  if(action==="practice"){
   openPractice();
   return;
  }
  if(action==="me"){
   selectedPracticeTool=false;
   setActive("me");
  }
 });

 backdrop.addEventListener("click",()=>{closeMap();syncActive();});
 sidebar.addEventListener("click",event=>{
  if(event.target.closest("button.topic")&&mobile()&&document.body.classList.contains("mobile-map-open")){
   closeMap();
   selectedPracticeTool=false;
   setActive("learn");
  }
 });
 practice.addEventListener("click",event=>{
  if(event.target===practice||event.target.closest("[data-practice-close]")){
   practice.close();
   return;
  }
  const button=event.target.closest("[data-practice-target]");
  if(!button)return;
  practice.close();
  selectedPracticeTool=true;
  if(button.dataset.practiceTarget==="visualizer"){
   window.__tracelabOpenTopicIndex?.(0,"Visualize");
   selectedPracticeTool=false;
   setActive("learn");
   return;
  }
  const targetId=practiceTargets[button.dataset.practiceTarget];
  if(targetId)document.getElementById(targetId)?.click();
  setActive("practice");
 });
 practice.addEventListener("close",syncActive);
 window.addEventListener("tracelab:home-rendered",()=>{
  selectedPracticeTool=false;
  closeMap();
  setActive("home");
 });
 window.addEventListener("tracelab:topic-rendered",()=>{
  selectedPracticeTool=false;
  closeMap();
  setActive("learn");
 });
 window.addEventListener("keydown",event=>{if(event.key==="Escape")closeMap();});
 window.addEventListener("resize",closeMap);

 closeMap();
 syncActive();
})();
