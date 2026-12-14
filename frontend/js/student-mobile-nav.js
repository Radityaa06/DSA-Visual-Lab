/* Accessible compact navigation for TraceLab student surfaces. */
(()=>{'use strict';
const path=location.pathname.toLowerCase();
const pages=[
{label:'Home',icon:'⌂',href:path.includes('/notes/')?'../index.html?home=1':'index.html?home=1',match:/\/index\.html$|\/$/},
{label:'Courses',icon:'▦',href:path.includes('/notes/')?'../browse.html':'browse.html',match:/browse\.html$/},
{label:'Notes',icon:'▤',href:path.includes('/notes/')?'index.html':'notes/index.html',match:/notes/},
{label:'Account',icon:'◉',href:path.includes('/notes/')?'../account.html':'account.html',match:/account\.html$/}
];
if(path.includes('/admin')||path.includes('/login'))return;
function mount(){
if(document.getElementById('tracelab-mobile-app-nav'))return;
const nav=document.createElement('nav');nav.id='tracelab-mobile-app-nav';nav.setAttribute('aria-label','Quick navigation');
nav.innerHTML=pages.map(p=>'<a href="'+p.href.replace(/&/g,'&amp;')+'"'+(p.match.test(path)?' class="is-active" aria-current="page"':'')+'><span aria-hidden="true">'+p.icon+'</span><small>'+p.label+'</small></a>').join('');
document.body.appendChild(nav);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();