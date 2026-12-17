(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var e=`<!-- @license lucide-static v1.94.0 - ISC -->
<svg
  class="lucide lucide-undo-2"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M9 14 4 9l5-5" />
  <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11" />
</svg>
`,t=`<!-- @license lucide-static v1.94.0 - ISC -->
<svg
  class="lucide lucide-rotate-ccw"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
  <path d="M3 3v5h5" />
</svg>
`,n=`<!-- @license lucide-static v1.94.0 - ISC -->
<svg
  class="lucide lucide-chevron-left"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m15 18-6-6 6-6" />
</svg>
`,r=`<!-- @license lucide-static v1.94.0 - ISC -->
<svg
  class="lucide lucide-chevron-right"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m9 18 6-6-6-6" />
</svg>
`;function i(i){let a=document.getElementById(`app`);a.innerHTML=`
    <header class="bar">
      <a class="icon-btn" href="../index.html" aria-label="All rules">${n}</a>
      <div class="title"><strong>${i.title}</strong><span class="dots" role="tablist"></span></div>
      <span class="spacer"></span>
    </header>
    <section class="rule" aria-label="Rule">
      <div class="demo">${i.ruleDemo}</div>
      <p>${i.ruleLine}</p>
    </section>
    <main class="board-wrap"><div class="board" id="board"></div></main>
    <footer class="bar bottom">
      <button class="icon-btn" id="undo" aria-label="Undo">${e}</button>
      <button class="icon-btn" id="restart" aria-label="Restart">${t}</button>
    </footer>
    <div class="sheet" id="sheet" hidden>
      <div class="sheet-card">
        <p class="sheet-title">Solved</p>
        <p class="sheet-sub" id="sheet-sub"></p>
        <button class="primary" id="next">Next level ${r}</button>
      </div>
    </div>`;let o=document.getElementById(`board`),s=a.querySelector(`.dots`),c=document.getElementById(`sheet`),l=new URLSearchParams(location.search),u=Math.min(i.levelCount-1,Math.max(0,Number(l.get(`level`)??1)-1)),d=[],f=i.init(u),p={at:performance.now()},m=()=>{s.innerHTML=[...Array(i.levelCount).keys()].map(e=>`<button class="dot ${e===u?`on`:``}" data-l="${e}" aria-label="Level ${e+1}"></button>`).join(``),i.render(o,f,h),o.classList.toggle(`done`,i.solved(f))},h=e=>{if(!i.solved(f)&&(d.push(f),f=e,m(),i.solved(f))){let e=Math.round((performance.now()-p.at)/1e3);document.getElementById(`sheet-sub`).textContent=`Level ${u+1} · ${Math.floor(e/60)}:${String(e%60).padStart(2,`0`)}`,document.getElementById(`next`).hidden=u===i.levelCount-1,setTimeout(()=>c.hidden=!1,650)}},g=e=>{u=e,d=[],f=i.init(u),p.at=performance.now(),c.hidden=!0,d.length=0,m()};s.addEventListener(`click`,e=>{let t=e.target.dataset.l;t!==void 0&&g(Number(t))}),document.getElementById(`undo`).onclick=()=>{let e=d.pop();e!==void 0&&(f=e,c.hidden=!0,m())},document.getElementById(`restart`).onclick=()=>g(u),document.getElementById(`next`).onclick=()=>g(u+1),c.addEventListener(`click`,e=>{e.target===c&&(c.hidden=!0)}),addEventListener(`resize`,m),m()}function a(e,t){let n=document.querySelector(`.board-wrap`),r=n.clientWidth-24,i=n.clientHeight-24,a=e+t.l+t.r,o=e+t.t+t.b,s=Math.floor(Math.min(r/a,i/o,72));return{cell:s,width:s*a,height:s*o,ox:t.l*s,oy:t.t*s}}var o={beam:[{rule:`beam`,n:4,regions:[2,2,3,3,2,1,3,3,1,1,3,0,1,1,1,0],torches:[{side:`L`,index:1},{side:`L`,index:2,value:3},{side:`T`,index:0},{side:`B`,index:2},{side:`B`,index:3}],solution:[0,1,0,1,0,0,0,0,0,0,0,1,0,1,0,0],tier2:0},{rule:`beam`,n:5,regions:[3,2,0,0,0,3,2,2,2,0,3,2,2,1,0,3,3,1,1,4,3,1,1,1,4],torches:[{side:`L`,index:0},{side:`L`,index:4},{side:`R`,index:1,value:2},{side:`R`,index:2},{side:`R`,index:3,value:2},{side:`T`,index:0,value:3},{side:`B`,index:1}],solution:[0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,0,1],tier2:0},{rule:`beam`,n:6,regions:[0,0,0,1,1,4,3,3,5,1,1,4,3,3,5,1,4,4,3,3,2,2,4,4,3,3,2,2,2,4,3,3,2,2,4,4],torches:[{side:`L`,index:1},{side:`L`,index:3,value:5},{side:`L`,index:4},{side:`R`,index:0},{side:`R`,index:4},{side:`R`,index:5},{side:`T`,index:1},{side:`T`,index:5},{side:`B`,index:3},{side:`B`,index:4}],solution:[1,0,0,0,0,0,0,0,0,0,1,0,1,0,1,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0],tier2:1},{rule:`beam`,n:7,regions:[0,0,0,0,0,0,0,5,0,6,0,0,6,3,5,6,6,6,6,6,3,5,1,6,6,6,6,3,4,1,1,1,1,1,3,4,4,4,2,2,1,3,4,4,4,2,2,1,3],torches:[{side:`L`,index:5},{side:`R`,index:1},{side:`T`,index:0,value:1},{side:`T`,index:1},{side:`T`,index:3,value:5},{side:`T`,index:4},{side:`T`,index:5},{side:`T`,index:6},{side:`B`,index:0},{side:`B`,index:2},{side:`B`,index:3}],solution:[0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],tier2:14},{rule:`beam`,n:8,regions:[0,0,0,0,0,0,0,0,0,0,3,3,0,0,0,4,3,3,3,3,1,1,4,4,3,3,1,1,1,1,1,4,2,7,7,1,1,1,1,5,2,7,7,7,1,6,1,5,2,7,7,6,6,6,6,5,2,2,2,2,6,6,6,6],torches:[{side:`L`,index:1},{side:`R`,index:3},{side:`R`,index:5},{side:`R`,index:6},{side:`R`,index:7,value:8},{side:`T`,index:0},{side:`T`,index:2,value:4},{side:`T`,index:5},{side:`T`,index:7},{side:`B`,index:1},{side:`B`,index:2},{side:`B`,index:3,value:8},{side:`B`,index:4},{side:`B`,index:6}],solution:[0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0],tier2:16}],span:[{rule:`span`,n:5,clues:[{axis:`row`,index:1,gap:1},{axis:`row`,index:2,gap:2},{axis:`col`,index:1,gap:2}],solution:[0,1,0,1,0,0,0,1,0,1,1,0,0,1,0,0,1,0,0,1,1,0,1,0,0],tier2:0},{rule:`span`,n:6,clues:[{axis:`row`,index:1,gap:1},{axis:`row`,index:3,gap:4},{axis:`col`,index:1,gap:1},{axis:`col`,index:2,gap:2},{axis:`col`,index:3,gap:2},{axis:`col`,index:5,gap:1}],solution:[0,1,0,0,1,0,1,0,1,0,0,0,0,1,0,1,0,0,1,0,0,0,0,1,0,0,1,0,1,0,0,0,0,1,0,1],tier2:0},{rule:`span`,n:6,clues:[{axis:`row`,index:0,gap:1},{axis:`row`,index:1,gap:1},{axis:`row`,index:2,gap:1},{axis:`row`,index:3,gap:2},{axis:`row`,index:4,gap:1},{axis:`row`,index:5,gap:2},{axis:`col`,index:0,gap:2},{axis:`col`,index:1,gap:1},{axis:`col`,index:2,gap:2},{axis:`col`,index:3,gap:1},{axis:`col`,index:4,gap:1},{axis:`col`,index:5,gap:1}],solution:[0,0,0,1,0,1,1,0,1,0,0,0,0,0,0,1,0,1,0,1,0,0,1,0,1,0,1,0,0,0,0,1,0,0,1,0],tier2:1},{rule:`span`,n:7,clues:[{axis:`row`,index:2,gap:4},{axis:`row`,index:4,gap:2},{axis:`row`,index:5,gap:1},{axis:`row`,index:6,gap:2},{axis:`col`,index:0,gap:1},{axis:`col`,index:4,gap:2},{axis:`col`,index:5,gap:2}],solution:[0,0,0,1,0,1,0,0,0,1,0,1,0,0,0,1,0,0,0,0,1,1,0,0,0,0,1,0,0,1,0,0,1,0,0,1,0,1,0,0,0,0,0,0,0,1,0,0,1],tier2:11},{rule:`span`,n:8,clues:[{axis:`row`,index:0,gap:1},{axis:`row`,index:2,gap:1},{axis:`row`,index:4,gap:5},{axis:`row`,index:7,gap:2},{axis:`col`,index:2,gap:1},{axis:`col`,index:3,gap:1},{axis:`col`,index:5,gap:1},{axis:`col`,index:6,gap:1},{axis:`col`,index:7,gap:2}],solution:[1,0,1,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,1,0,1,0,0,0,1,0,0,0,0,1,0,0,0,1,0,0,0,0,0,1,0,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0,0,0,0,1,0,0,1,0],tier2:17}],tether:[{rule:`tether`,n:4,pegs:[{cell:2,len:2},{cell:15,len:3},{cell:6,len:2},{cell:8,len:2},{cell:14,len:2}],solution:[3,0,3,1,3],lengths:[2,3,2,2,2],tier2:0},{rule:`tether`,n:5,pegs:[{cell:10,len:2},{cell:1,len:1},{cell:2,len:2},{cell:7,len:2},{cell:8,len:3},{cell:14,len:1},{cell:11,len:1},{cell:15,len:1},{cell:24,len:1},{cell:22,len:1}],solution:[0,2,1,2,2,0,2,2,0,3],lengths:[2,1,2,2,3,1,1,1,1,1],tier2:0},{rule:`tether`,n:6,pegs:[{cell:0,len:4},{cell:5,len:0},{cell:6,len:0},{cell:8,len:0},{cell:9,len:3},{cell:16,len:0},{cell:13,len:0},{cell:14,len:0},{cell:18,len:0},{cell:23,len:0},{cell:26,len:0},{cell:29,len:0},{cell:30,len:1},{cell:33,len:0}],solution:[1,2,2,3,2,0,2,2,2,3,2,3,1,1],lengths:[4,2,1,1,3,1,2,1,1,1,1,1,1,2],tier2:1},{rule:`tether`,n:7,pegs:[{cell:0,len:0},{cell:4,len:0},{cell:40,len:0},{cell:34,len:0},{cell:9,len:0},{cell:24,len:2},{cell:14,len:0},{cell:15,len:0},{cell:30,len:0},{cell:25,len:0},{cell:28,len:0},{cell:38,len:0},{cell:44,len:0},{cell:48,len:0},{cell:47,len:0}],solution:[1,2,0,0,3,0,2,2,0,2,2,0,0,0,3],lengths:[3,2,5,4,2,2,1,4,2,2,2,1,1,1,2],tier2:18},{rule:`tether`,n:8,pegs:[{cell:5,len:0},{cell:6,len:0},{cell:7,len:0},{cell:8,len:0},{cell:12,len:0},{cell:13,len:1},{cell:16,len:0},{cell:17,len:0},{cell:19,len:0},{cell:26,len:0},{cell:27,len:0},{cell:37,len:0},{cell:32,len:0},{cell:38,len:0},{cell:42,len:0},{cell:44,len:2},{cell:61,len:0},{cell:48,len:0},{cell:55,len:0}],solution:[3,2,2,1,2,2,2,2,3,2,2,0,2,2,2,2,0,2,2],lengths:[5,3,5,3,3,1,1,5,1,1,4,1,1,3,2,2,2,1,1],tier2:35}]};export{a as n,i as r,o as t};