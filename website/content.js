/* SPDX-License-Identifier: AGPL-3.0-only */
/* Interactive content of the rooms. The drawing lives in dig.js. */
(function(){
"use strict";
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var READERS=[
 {id:"quiet-lantern",name:"Quiet Lantern",sum:"Came from Hacker News, read two essays and copied a snippet.",dev:"macOS, Safari, Germany. 4m 12s reading.",steps:[
  ["","14:02","Arrived from Hacker News","news.ycombinator.com"],
  ["read","14:02","Read “Measuring real reading without cookies”","2m 54s reading, longest on the 40% line"],
  ["event","14:05","Copied a code snippet","copy_snippet, format: tsx"],
  ["read","14:06","Read “Keeping a reading tracker under 3 KB”","1m 18s reading"]]},
 {id:"amber-quill",name:"Amber Quill",sum:"Came back two hours later for the data.",dev:"Linux, Firefox, Türkiye. 5m 40s reading.",steps:[
  ["","09:14","Arrived directly","/blog/postgres-without-lock-in"],
  ["read","09:14","Read “Standard Postgres without vendor lock-in”","3m 22s reading, longest on compute-hour math"],
  ["","11:28","Returned after 2h 14m","Same day, so still the same name"],
  ["event","11:30","Downloaded the benchmark","download_benchmark, file: results.csv"]]},
 {id:"swift-badger",name:"Swift Badger",sum:"Reached the footer in 14 seconds. That is a skim.",dev:"iOS, Mobile Safari, United Kingdom. 14s reading.",steps:[
  ["","17:41","Arrived from LinkedIn","utm_source: linkedin"],
  ["","17:41","Skimmed “Measuring real reading without cookies”","Scrolled 100% in 14s. A read needs 2m 34s."]]},
 {id:"inky-scribe",name:"Inky Scribe",sum:"Spent almost half the visit on one section.",dev:"Windows, Chrome, Canada. 3m 02s reading.",steps:[
  ["","19:08","Arrived from GitHub","github.com"],
  ["read","19:08","Read “Measuring real reading without cookies”","1m 24s of it on the 40% line"],
  ["event","19:11","Clicked deploy","deploy_click, target: docker-compose"]]}
];
var SECTIONS=[["Why pageviews lie",190,29],["Honest engaged time",260,46],["The 40% reading line",340,65],["Capping forged beacons",290,52],["Read or skim",240,38],["Under 3 KB",160,22]];
var NAMES=[["quiet-lantern","Quiet Lantern"],["wandering-folio","Wandering Folio"],["calm-lamplighter","Calm Lamplighter"],["patient-archivist","Patient Archivist"],["inky-scribe","Inky Scribe"],["swift-badger","Swift Badger"],["amber-quill","Amber Quill"]];
var SNIPS=[
["Docker",'git clone https://github.com/Sezergumus/okur.git\ncd okur\n\nOKUR_DASHBOARD_PASSWORD="choose-a-strong-password" \\\n  docker compose up -d --build\n\n# Open http://localhost:3000/login and add your first site'],
["HTML",'<script\n  defer\n  src="https://okur.example.com/okur.js"\n  data-site="my-blog"\n></script>\n\n<article data-okur-article>\n  <section><h2 id="intro">Introduction</h2>...</section>\n  <div data-okur-end aria-hidden="true"></div>\n</article>'],
["Next.js",'npm install okur\n\n// app/layout.tsx\nimport { OkurScript } from "okur/next";\n\n<OkurScript\n  site="my-blog"\n  endpoint="https://okur.example.com/api/e"\n/>'],
["okur.yml",'sites:\n  - id: my-blog\n    name: My Technical Blog\n    domains:\n      - example.com\n      - "*.preview.example.com"\n    readingWpm: 230\n\n# pnpm site:sync']];

function mk(tag,text,cls){var e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function tabs(box,items,pick){
  function sel(i){items.forEach(function(b,j){b.setAttribute("aria-selected",i===j);b.tabIndex=i===j?0:-1});pick(i)}
  items.forEach(function(b,i){
    b.type="button";b.setAttribute("role","tab");b.addEventListener("click",function(){sel(i)});
    b.addEventListener("keydown",function(e){var d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();var n=(i+d+items.length)%items.length;sel(n);items[n].focus()});
    box.appendChild(b)});
  sel(0);
}
tabs($(".roster"),READERS.map(function(r){var b=mk("button"),i=mk("img");i.src="./assets/avatars/"+r.id+".svg";i.alt="";i.width=i.height=140;b.append(i,mk("span",r.name));return b}),function(k){
  var r=READERS[k],ol=mk("ol");$(".visit").replaceChildren(mk("h3",r.name+". "+r.sum),mk("p",r.dev),ol);
  r.steps.forEach(function(s){var li=mk("li",null,s[0]),d=mk("div");d.append(mk("b",s[2]),mk("span",s[3]));li.append(mk("time",s[1]),d);ol.append(li)});
});

SECTIONS.forEach(function(s){var h=mk("div",null,"hole"),p=mk("div",null,"pit");p.append(mk("i"),mk("b"));h.append(mk("span",s[0]),p);$(".holes").append(h)});
function dig(mode){
  var vals=SECTIONS.map(function(s){return mode==="per"?s[2]/s[1]*100:s[2]}),max=Math.max.apply(0,vals);
  $$(".hole").forEach(function(h,i){
    var f=vals[i]/max;h.classList.toggle("top",f===1);h.style.setProperty("--h",Math.round(50+f*340)+"px");h.style.setProperty("--w",(f*100).toFixed(1)+"%");
    $("b",h).textContent=mode==="per"?vals[i].toFixed(1)+"s":vals[i]>=60?Math.floor(vals[i]/60)+"m "+String(vals[i]%60).padStart(2,"0")+"s":vals[i]+"s"});
  $$(".seg button").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.mode===mode)});
}
$$(".seg button").forEach(function(b){b.addEventListener("click",function(){dig(b.dataset.mode)})});dig("total");

var who=0;
$("#midnightBtn").addEventListener("click",function(){
  who=(who+1)%NAMES.length;var i=$("#whoImg"),n=$("#whoName");i.src="./assets/avatars/"+NAMES[who][0]+".svg";n.textContent=NAMES[who][1];
  [i,n].forEach(function(e){e.classList.remove("swap");void e.offsetWidth;e.classList.add("swap")})});

var snip=0;
tabs($(".tabs"),SNIPS.map(function(s){return mk("button",s[0])}),function(k){snip=k;$("#code").textContent=SNIPS[k][1]});
$("#copy").addEventListener("click",function(){
  var b=this;function say(t){b.textContent=t;setTimeout(function(){b.textContent="Copy"},1600)}
  if(!navigator.clipboard)return say("Select it");
  navigator.clipboard.writeText(SNIPS[snip][1]).then(function(){say("Copied")},function(){say("Select it")})});
})();
