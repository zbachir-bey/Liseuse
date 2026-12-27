/* Petits objets posés sur les étagères. g : couleur de la lumière qu'ils donnent. */
const O=[
  {n:'plante',w:62,h:84,s:'<g fill="none" stroke="#4f8a5b" stroke-width="2.4" stroke-linecap="round"><path d="M31 58C30 40 22 30 12 26M31 58C31 36 32 24 34 12M31 58c2-16 10-24 20-28"/></g><g fill="#6fb27a"><path d="M12 26c-8-1-11-7-11-13 8 0 13 5 11 13zM34 12c-6-3-6-9-3-12 6 2 8 7 3 12zM51 30c0-8 5-12 11-12 0 8-4 13-11 12zM22 40c-8 2-13-2-15-7 7-2 13 1 15 7zM40 40c2-7 8-9 14-7-2 6-8 9-14 7zM31 36c-6-3-8-8-6-13 6 2 8 7 6 13z"/></g><path d="M14 58h34l-4 24a3 3 0 0 1-3 2H21a3 3 0 0 1-3-2z" fill="#c9704a"/><path d="M12 55h38v7H12z" rx="2" fill="#dd8359"/>'},
  {n:'bougie',w:34,h:70,g:'255,190,95',s:'<path class="flame" d="M17 4c6 8 7 12 7 16a7 7 0 0 1-14 0c0-4 1-8 7-16z" fill="#ffb648"/><path class="flame" d="M17 13c3 4 3.5 6 3.5 8a3.5 3.5 0 0 1-7 0c0-2 .5-4 3.5-8z" fill="#fff3c9"/><path d="M17 26v6" stroke="#3a2d28" stroke-width="1.6"/><path d="M8 33q9-4 18 0v32H8z" fill="#f3e8d2"/><path d="M20 32.5q4 .2 6 .5v32h-6z" fill="#d9c8a8"/><path d="M11 33v10q0 2 1.5 2T14 43V32" fill="#fff8e8"/><path d="M2 64h30l-3 6H5z" fill="#b48a4c"/>'},
  {n:'lampe',w:70,h:104,g:'255,205,130',s:'<path d="M20 4h30l16 40H4z" fill="#f7dfae"/><path d="M20 4h30l16 40H4z" fill="url(#lg)"/><path d="M33 44h4v46h-4z" fill="#b48a4c"/><path d="M35 58a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" fill="#c79b58"/><path d="M17 98q18-14 36 0v6H17z" fill="#a67c40"/><path d="M52 44v16" stroke="#d9b273" stroke-width="1.4"/><circle cx="52" cy="62" r="2.2" fill="#d9b273"/><defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff6da"/></linearGradient></defs>'},
  {n:'sablier',w:42,h:74,s:'<path d="M9 8h24c0 14-9 19-9 29s9 15 9 29H9c0-14 9-19 9-29S9 22 9 8z" fill="#cfe0ee" opacity=".35"/><path d="M12 19h18c-2 7-8 10-9 17-1-7-7-10-9-17zM10 66c1-9 8-11 11-14 3 3 10 5 11 14z" fill="#e3bd74"/><path d="M21 36v18" stroke="#e3bd74" stroke-width="1.4"/><path d="M2 0h38v8H2zM2 66h38v8H2z" fill="#b48a4c"/><path d="M4 8h3v58H4zM35 8h3v58h-3z" fill="#8f6b37"/>'},
  {n:'lune',w:64,h:78,g:'190,205,255',s:'<circle cx="32" cy="32" r="31" fill="#eef0fb"/><path d="M32 1a31 31 0 0 1 0 62c14-8 20-19 20-31S46 9 32 1z" fill="#cdd2ea"/><g fill="#d5d9ee"><circle cx="21" cy="22" r="6"/><circle cx="30" cy="43" r="8"/><circle cx="13" cy="38" r="3.5"/><circle cx="38" cy="16" r="3"/></g><path d="M18 61q14 8 28 0l4 17H14z" fill="#b48a4c"/>'},
  {n:'tasse',w:54,h:60,s:'<path class="steam" d="M17 20c-5-6 5-9 0-16M28 20c-5-6 5-9 0-16" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.2" stroke-linecap="round"/><path d="M38 32h6a8 8 0 0 1 0 17h-7" fill="none" stroke="#e4e7f3" stroke-width="4"/><path d="M4 26h36v22a12 12 0 0 1-12 12H16A12 12 0 0 1 4 48z" fill="#f4f5fb"/><path d="M4 36h36v5H4z" fill="#c79b58"/>'},
  {n:'cactus',w:46,h:78,s:'<path d="M16 54V16a8 8 0 0 1 16 0v38z" fill="#5c9a6c"/><path d="M16 42H10a7 7 0 0 1-7-7v-6a3 3 0 0 1 6 0v5q0 2 2 2h5zM32 36h5q2 0 2-2v-8a3 3 0 0 1 6 0v9a7 7 0 0 1-7 7h-6z" fill="#4f8a5e"/><path d="M21 14v38M27 14v38" stroke="#81bd8e" stroke-width="1.2"/><circle cx="24" cy="7" r="4.5" fill="#ee8fa6"/><path d="M8 52h32l-3 24a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2z" fill="#e7dfd0"/><path d="M9.5 61h29l-1 7h-27z" fill="#8791c7"/>'},
  {n:'cadre',w:66,h:80,s:'<path d="M0 0h66v80H0z" fill="#b48a4c"/><path d="M4 4h58v72H4z" fill="#f2ead9"/><path d="M11 12h44v56H11z" fill="#26306f"/><circle cx="41" cy="26" r="7" fill="#f6e3b4"/><path d="M11 56l13-18 10 12 8-9 13 15v12H11z" fill="#111a4a"/><g fill="#fff"><circle cx="20" cy="22" r="1"/><circle cx="28" cy="30" r="1"/><circle cx="50" cy="40" r="1"/></g>'}
];
const order=[2,0,1,5,4,6,3,7];
/* objets de l'étagère n° i, à l'échelle k */
export function decor(i,k){
  const d=document.createElement('div');d.className='deco';
  for(const o of [O[order[i%8]],...(i%3===0?[O[order[(i+2)%8]]]:[])]){
    const s=document.createElement('span');s.className=o.g?'lit':'';if(o.g)s.style.setProperty('--g',o.g);s.style.width=o.w*k+'px';s.style.height=o.h*k+'px';
    s.innerHTML=`<svg viewBox="0 0 ${o.w} ${o.h}" aria-hidden="true">${o.s}</svg>`;d.append(s);
  }
  return d;
}
