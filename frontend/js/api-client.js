(function () {
 "use strict";
 const SUPABASE_URL="https://lwzujhuudtdjhccqgtik.supabase.co";
 const SUPABASE_KEY="sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
 const CLIENT_KEY="tracelab-client-id",API_BASE_KEY="tracelab-api-url";
 const WORKER_ORIGIN="https://tracelab.jyothiradithya6675.workers.dev";
 function getClientId(){try{let id=localStorage.getItem(CLIENT_KEY);if(!id){id="stu_"+Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem(CLIENT_KEY,id)}return id}catch(_e){return "local"}}
 function resolveBaseUrl(){
  if(typeof window.TRACELAB_API_URL==="string"&&window.TRACELAB_API_URL.trim())return window.TRACELAB_API_URL.trim().replace(/\/+$/,"");
  try{const saved=localStorage.getItem(API_BASE_KEY);if(saved&&saved.trim())return saved.trim().replace(/\/+$/,"")}catch(_e){}
  const meta=document.querySelector('meta[name="tracelab-api-base"]'),metaUrl=meta?(meta.getAttribute("content")||"").trim():"";
  if(metaUrl)return metaUrl.replace(/\/+$/,"");
  const host=window.location?.hostname||"";
  if(host==="localhost"||host==="127.0.0.1")return window.location.port==="4000"||window.location.port==="8787"||window.location.port==="18923"?window.location.origin:"http://"+host+":4000";
  if(host.endsWith(".github.io")||host.endsWith(".pages.dev")||!host.endsWith(".workers.dev"))return WORKER_ORIGIN;
  return window.location.origin;
 }
 function getSupabase(){
  if(!window.__tracelabSupabaseClient&&window.supabase?.createClient){
   try{window.__tracelabSupabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}})}catch(_e){}
  }
  return window.__tracelabSupabaseClient||null;
 }
 function cleanAuthCallbackUrl(){
  try{
   const url=new URL(window.location.href);
   const keys=["code","state","access_token","refresh_token","expires_in","expires_at","token_type","type","provider_token","provider_refresh_token"];
   let changed=false;
   for(const key of keys){if(url.searchParams.has(key)){url.searchParams.delete(key);changed=true;}}
   const hash=new URLSearchParams(url.hash.replace(/^#/,""));
   if(keys.some(key=>hash.has(key))){url.hash="";changed=true;}
   if(changed)window.history.replaceState(window.history.state,document.title,url.pathname+url.search+url.hash);
  }catch(_e){}
 }
 const state={baseUrl:resolveBaseUrl(),connected:false,info:null,authenticated:false,ready:false,profile:null,user:null,lastError:null};
 let healthPromise=null,bootstrapPromise=null;
 async function authHeaders(){
  const sb=getSupabase();if(!sb)return{};
  try{
   const{data,error}=await sb.auth.getSession();if(error)throw error;
   const token=data.session?.access_token;
   state.user=data.session?.user||null;state.authenticated=!!token;
   return token?{authorization:"Bearer "+token}:{};
  }catch(e){state.lastError=e.message||"session_unavailable";state.authenticated=false;state.user=null;return{}}
 }
 async function checkHealth(){
  if(!state.baseUrl||typeof fetch!=="function"){state.connected=false;return null}
  if(healthPromise)return healthPromise;
  healthPromise=(async()=>{
   const ctrl=typeof AbortController==="function"?new AbortController():null,tid=ctrl?setTimeout(()=>ctrl.abort(),6000):0;
   try{
    const res=await fetch(state.baseUrl+"/api/health",{headers:{accept:"application/json"},signal:ctrl?ctrl.signal:undefined});
    if(!res.ok)throw Error("health_status_"+res.status);
    const data=await res.json();if(!data?.ok)throw Error("invalid_health_response");
    state.connected=true;state.info=data;state.lastError=null;return data;
   }catch(e){state.connected=false;state.lastError=e.message||"health_check_failed";return null}
   finally{if(tid)clearTimeout(tid);healthPromise=null}
  })();
  return healthPromise;
 }
 async function request(path,options={}){
  const health=state.connected?state.info:await checkHealth();
  if(!health)throw Error(state.lastError||"api_unavailable");
  const headers={accept:"application/json",...(options.headers||{})};
  const res=await fetch(state.baseUrl+path,{...options,headers});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(data.error||("api_status_"+res.status));
  return data;
 }
 async function apiFetch(path,options={}){
  const auth=await authHeaders();
  const headers={...(options.headers||{}),...auth};
  if(options.body&&!headers["content-type"])headers["content-type"]="application/json";
  return request(path,{...options,headers});
 }
 async function syncState(patch){
  try{const headers=await authHeaders();if(!headers.authorization)return{ok:false,error:"authentication_required"};return await request("/api/v1/state",{method:"PUT",headers:{"content-type":"application/json",...headers},body:JSON.stringify(patch||{})})}
  catch(e){state.lastError=e.message||"state_sync_failed";return{ok:false,error:state.lastError}}
 }
 async function loadState(){
  try{const headers=await authHeaders();if(!headers.authorization)return{state:null,error:"authentication_required"};return await request("/api/v1/state",{headers})}
  catch(e){state.lastError=e.message||"state_load_failed";return{state:null,error:state.lastError}}
 }
 async function getProfile(){
  try{const headers=await authHeaders();if(!headers.authorization){state.profile=null;return null}const res=await request("/api/v1/me",{headers});state.profile=res.profile||null;return state.profile}
  catch(_e){return null}
 }
 async function getNotifications(){
  try{const headers=await authHeaders();return await request("/api/v1/notifications",{headers})}
  catch(_e){return{notifications:[],unreadCount:0}}
 }
 async function markNotificationRead(payload){
  try{const headers=await authHeaders();if(!headers.authorization)return{ok:false};return await request("/api/v1/notifications/read",{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(payload||{})})}
  catch(_e){return{ok:false}}
 }
 async function getSettings(){
  try{return await request("/api/v1/settings")}catch(_e){return null}
 }
 async function searchRemote(query){try{return await request("/api/v1/search?q="+encodeURIComponent(query)+"&limit=9")}catch(_e){return null}}
 async function bootstrap(){
  if(bootstrapPromise)return bootstrapPromise;
  bootstrapPromise=(async()=>{
   await checkHealth();
   const headers=await authHeaders();
   let result=null;
   if(headers.authorization){
    await getProfile();
    result=await loadState();
   }
   state.ready=true;
   window.dispatchEvent(new CustomEvent("tracelab:auth-change",{detail:{authenticated:state.authenticated,user:state.user,profile:state.profile}}));
   if(result?.state)window.dispatchEvent(new CustomEvent("tracelab:cloud-state",{detail:{state:result.state}}));
   else if(result?.error&&result.error!=="authentication_required")window.dispatchEvent(new CustomEvent("tracelab:sync-error",{detail:{error:result.error}}));
   return result;
  })().finally(()=>{bootstrapPromise=null});
  return bootstrapPromise;
 }
 const sb=getSupabase();
 if(sb)sb.auth.onAuthStateChange((event,session)=>{
  state.authenticated=!!session?.access_token;state.user=session?.user||null;
  if(!session)state.profile=null;
  if(["INITIAL_SESSION","SIGNED_IN","PASSWORD_RECOVERY","TOKEN_REFRESHED"].includes(event))cleanAuthCallbackUrl();
  if(["INITIAL_SESSION","SIGNED_IN","SIGNED_OUT","TOKEN_REFRESHED"].includes(event))Promise.resolve().then(bootstrap);
 });
 async function getSession(){const sb=getSupabase();if(!sb)return null;try{const{data}=await sb.auth.getSession();return data?.session||null}catch(_e){return null}}
 window.TraceLabAPI={state,getSupabase,getSession,syncMe:getProfile,getClientId,checkHealth,request,apiFetch,syncState,loadState,getProfile,getNotifications,markNotificationRead,getSettings,searchRemote,bootstrap};
 window.addEventListener("tracelab:app-ready",bootstrap);
})();
