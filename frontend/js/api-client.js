(function () {
 "use strict";
 const SUPABASE_URL = "https://lwzujhuudtdjhccqgtik.supabase.co";
 const SUPABASE_KEY = "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
 const CLIENT_KEY = "tracelab-client-id";
 const API_BASE_KEY = "tracelab-api-url";
 function getClientId() {
  try { let id=localStorage.getItem(CLIENT_KEY); if(!id){id="stu_"+Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem(CLIENT_KEY,id)} return id; }
  catch(_e){return "local"}
 }
 function resolveBaseUrl() {
  if(typeof window.TRACELAB_API_URL==="string"&&window.TRACELAB_API_URL.trim())return window.TRACELAB_API_URL.trim().replace(/\/+$/,"");
  try{const saved=localStorage.getItem(API_BASE_KEY);if(saved&&saved.trim())return saved.trim().replace(/\/+$/,"")}catch(_e){}
  const meta=document.querySelector('meta[name="tracelab-api-base"]'), metaUrl=meta?(meta.getAttribute("content")||"").trim():"";
  if(metaUrl)return metaUrl.replace(/\/+$/,"");
  const host=window.location?.hostname||"";
  if(host==="localhost"||host==="127.0.0.1")return window.location.port==="4000"?window.location.origin:"http://"+host+":4000";
  return window.location.origin;
 }
 const client=window.supabase?.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const state={baseUrl:resolveBaseUrl(),connected:false,info:null};
 async function authHeaders(){
  if(!client)return {};
  try{const {data}=await client.auth.getSession();const token=data.session?.access_token;return token?{authorization:"Bearer "+token}:{}}catch(_e){return {}}
 }
 async function checkHealth(){
  if(!state.baseUrl||typeof fetch!=="function"){state.connected=false;return null}
  const ctrl=typeof AbortController==="function"?new AbortController():null,tid=ctrl?setTimeout(()=>ctrl.abort(),2500):0;
  try{const res=await fetch(state.baseUrl+"/api/health",{headers:{accept:"application/json"},signal:ctrl?ctrl.signal:undefined});if(!res.ok)throw Error("status_"+res.status);const data=await res.json();if(data?.ok){state.connected=true;state.info=data;return data}}
  catch(_e){state.connected=false}finally{if(tid)clearTimeout(tid)}
  return null;
 }
 async function syncState(patch){
  if(!state.connected||!state.baseUrl||typeof fetch!=="function")return null;
  try{const headers=await authHeaders();if(!headers.authorization)return null;
   const res=await fetch(state.baseUrl+"/api/v1/state",{method:"PUT",headers:{"content-type":"application/json",...headers},body:JSON.stringify(patch||{})});
   if(!res.ok)return null;return await res.json()
  }catch(_e){return null}
 }
 async function loadState(){
  if(!state.connected||!state.baseUrl||typeof fetch!=="function")return null;
  try{const headers=await authHeaders();if(!headers.authorization)return null;
   const res=await fetch(state.baseUrl+"/api/v1/state",{headers});if(!res.ok)return null;return await res.json()
  }catch(_e){return null}
 }
 async function searchRemote(query){
  if(!state.connected||!state.baseUrl||typeof fetch!=="function")return null;
  try{const res=await fetch(state.baseUrl+"/api/v1/search?q="+encodeURIComponent(query)+"&limit=9");if(!res.ok)return null;return await res.json()}catch(_e){return null}
 }
 window.TraceLabAPI={state,getClientId,checkHealth,syncState,loadState,searchRemote};
 window.addEventListener("tracelab:app-ready",checkHealth);
})();
