(() => {
 "use strict";
 const URL="https://lwzujhuudtdjhccqgtik.supabase.co";
 const KEY="sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
 const $=s=>document.querySelector(s);
 let client=null, signedIn=false, modal=null, dialog=null, lastFocus=null;
 try { client=window.supabase?.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}); } catch(e) {}
 const guest=()=>!signedIn;
 function build(){
  if($("#tlAccessOverlay"))return;
  modal=document.createElement("div");modal.id="tlAccessOverlay";modal.className="tl-access-overlay";modal.setAttribute("aria-hidden","true");
  modal.innerHTML='<section class="tl-access-dialog" role="dialog" aria-modal="true" aria-labelledby="tlAccessTitle" aria-describedby="tlAccessCopy" tabindex="-1"><button class="tl-access-close" type="button" aria-label="Close notice">×</button><div class="tl-access-mark"><img src="assets/tracelab-mark.svg?v=9" alt=""></div><div class="tl-access-kicker">TRACELAB ACCESS</div><h2 id="tlAccessTitle">Choose how you learn.</h2><p class="tl-access-copy" id="tlAccessCopy">Explore the learning workspace as a guest, or sign in to unlock the complete TraceLab experience and keep your learning progress with your account.</p><div class="tl-access-perks"><div class="tl-access-perk"><b>Learn</b><span>Guest access</span></div><div class="tl-access-perk"><b>Complexity</b><span>Guest access</span></div><div class="tl-access-perk"><b>Code</b><span>Guest access</span></div></div><div class="tl-access-notice"><b>Guest notice:</b> Visualizers, labs, notes, practice tools and other advanced features require a free TraceLab account.</div><div class="tl-access-actions"><button class="tl-access-primary" type="button" data-access="signup">Create free account</button><button class="tl-access-secondary" type="button" data-access="signin">Sign in</button><button class="tl-access-guest" type="button" data-access="guest">Continue as Guest</button></div></section>';
  document.body.appendChild(modal);dialog=modal.querySelector(".tl-access-dialog");
  modal.addEventListener("click",e=>{if(e.target===modal||e.target.closest(".tl-access-close")||e.target.closest('[data-access="guest"]'))close();});
  modal.querySelector('[data-access="signin"]').addEventListener("click",()=>location.href="login.html");
  modal.querySelector('[data-access="signup"]').addEventListener("click",()=>location.href="login.html?mode=signup");
  document.addEventListener("keydown",e=>{if(!modal.classList.contains("is-open"))return;if(e.key==="Escape"&&!dialog.classList.contains("is-upgrade"))close();if(e.key==="Tab"){const f=[...dialog.querySelectorAll("button:not([disabled])")];if(!f.length)return;const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
 }
 function open(upgrade=false){
  if(!modal)build();lastFocus=document.activeElement;
  dialog.classList.toggle("is-upgrade",upgrade);
  if(upgrade){$("#tlAccessTitle").textContent="Unlock the full TraceLab experience.";$("#tlAccessCopy").textContent="This feature is available to signed-in members. Create a free account to unlock visualizers, labs, notes, practice tools and more.";}
  else{$("#tlAccessTitle").textContent="Choose how you learn.";}
  modal.classList.add("is-open");modal.setAttribute("aria-hidden","false");document.body.classList.add("tl-access-open");dialog.focus();
 }
 function close(){if(!modal)return;modal.classList.remove("is-open");modal.setAttribute("aria-hidden","true");document.body.classList.remove("tl-access-open");if(lastFocus?.focus)lastFocus.focus();}
 function showUpgrade(){open(true);}
 function allowedTab(button){
  const label=(button.innerText||button.textContent||"").trim().toLowerCase().replace(/\s+/g," ");
  return /^(learn|complexity|code)(\s|$)/.test(label);
 }
 document.addEventListener("click",e=>{
  if(!guest())return;
  const target=e.target;
  const lockedAction=target.closest("#labs,#notesBtn,#mobileNotesBtn,#walkthroughBtn,#compilerSwitch,#headerFocusTimer,#markDone,#bookmarkBtn,#dockBookmark,#dockDone,#tlQuickViz,#tlQuickLabs,[data-mobile-action='labs'],[data-mobile-action='notes']");
  if(lockedAction){e.preventDefault();e.stopImmediatePropagation();showUpgrade();return;}
  const tab=target.closest("#tabs button, #tabs [role='tab']");
  if(tab&&!allowedTab(tab)){e.preventDefault();e.stopImmediatePropagation();showUpgrade();return;}
  const progressAction=target.closest("[data-pin-open],#tlClearPins,[data-focus-min],#tlTimerToggle,#tlTimerReset");
  if(progressAction){e.preventDefault();e.stopImmediatePropagation();showUpgrade();}
 },true);
 async function init(){
  build();
  if(client){try{const {data}=await client.auth.getSession();signedIn=!!data.session;client.auth.onAuthStateChange((_event,session)=>{signedIn=!!session;});}catch(e){}}
  if(!signedIn){open(false);}
 }
 init();
 window.TraceLabAccess={isSignedIn:()=>signedIn,showUpgrade};
})();