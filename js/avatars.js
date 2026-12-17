/* ---------- Porträts: selbst gezeichnete Illustrationen (fiktive Personen, keine echten Menschen) ---------- */
const AV={
  gm:  {bg:'#2e5a46',skin:'#e7c09c',hair:'#c9c6c0',style:'sides',cloth:'#23272b',collar:'#f4f1ea',beard:'#c9c6c0',brow:'flat',mouth:'flat',extra:'tie'},
  an:  {bg:'#2f5f93',skin:'#c68b62',hair:'#2a1b13',style:'long',cloth:'#e9e3d8',glasses:'round',mouth:'smile'},
  att: {bg:'#c2412f',skin:'#efc6a2',hair:'#5e220c',style:'spiky',cloth:'#1f1f22',brow:'angry',mouth:'grin'},
  prof:{bg:'#6a4b8d',skin:'#f1d0b4',hair:'#d4cfc8',style:'bun',cloth:'#96603d',glasses:'half',mouth:'smile'},
  tac: {bg:'#0f7d7a',skin:'#8b5838',hair:'#161616',style:'curly',cloth:'#f2b632',glasses:'rect',mouth:'smirk',extra:'phones'},
  fun: {bg:'#f0a51c',skin:'#f6cfb0',hair:'#d8602a',style:'messy',cloth:'#2e7bd6',mouth:'laugh',extra:'hat'},
  hon: {bg:'#3a4047',skin:'#d6a07a',hair:'#33241b',style:'buzz',cloth:'#c8262a',stubble:1,brow:'angry',mouth:'flat',extra:'whistle'},
  jakov:{bg:'#3e6fb8',skin:'#f0cdae',hair:'#3a2415',style:'wavy',cloth:'#4b505a',mouth:'smile',extra:'hood'},
  sergey:{bg:'#8c3a3a',skin:'#e6bb96',hair:'#9c7244',style:'short',cloth:'#1f5f4a',glasses:'rect',stubble:1,mouth:'smirk'}
};
function avatar(k){
  if(k==='sf')return '<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#1b2a38"/><path d="M18 52 C30 30 60 28 76 50 C60 72 30 72 18 52Z" fill="#5fc7e8"/><path d="M74 50 L90 36 L88 64Z" fill="#5fc7e8"/><path d="M34 40 C40 46 40 58 34 64" stroke="#1b2a38" stroke-width="3" fill="none"/><circle cx="28" cy="48" r="3.4" fill="#1b2a38"/><path d="M46 36 C50 40 50 44 48 48 M56 38 C60 42 60 48 58 52" stroke="#9fe2f4" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
  const a=AV[k]||AV.gm,s=a.skin,h=a.hair,d='#241a14';let o='<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="'+a.bg+'"/>';
  o+='<circle cx="82" cy="18" r="30" fill="#fff" opacity=".07"/>';
  o+='<g transform="translate(50 54) scale(1.16) translate(-50 -50)">';
  // Haare hinten
  if(a.style==='long')o+='<path d="M27 44 C25 18 75 18 73 44 L75 74 Q50 82 25 74Z" fill="'+h+'"/>';
  if(a.style==='bun')o+='<circle cx="50" cy="14" r="9" fill="'+h+'"/>';
  // Körper
  o+='<path d="M10 104 C12 80 30 70 50 70 C70 70 88 80 90 104Z" fill="'+a.cloth+'"/>';
  if(a.extra==='hood')o+='<path d="M24 82 C30 66 70 66 76 82 C68 76 32 76 24 82Z" fill="#3b3f48"/><path d="M44 78 L44 92 M56 78 L56 92" stroke="#d8d8d8" stroke-width="1.6"/>';
  if(a.collar)o+='<path d="M40 71 L50 84 L60 71 L56 69 L50 76 L44 69Z" fill="'+a.collar+'"/>';
  if(a.extra==='tie')o+='<path d="M48 76 L52 76 L54 92 L50 97 L46 92Z" fill="#8f1f24"/>';
  if(a.extra==='whistle')o+='<path d="M42 70 Q50 86 58 70" stroke="#e8e8e8" stroke-width="1.5" fill="none"/><rect x="47" y="83" width="7" height="5" rx="2" fill="#c9cdd2"/>';
  // Hals, Ohren, Kopf
  o+='<rect x="43" y="58" width="14" height="14" rx="4" fill="'+s+'"/><rect x="43" y="64" width="14" height="5" fill="#000" opacity=".1"/>';
  o+='<circle cx="31" cy="47" r="4.5" fill="'+s+'"/><circle cx="69" cy="47" r="4.5" fill="'+s+'"/>';
  o+='<ellipse cx="50" cy="44" rx="19" ry="22" fill="'+s+'"/>';
  // Bart
  if(a.beard)o+='<path d="M31 46 C31 66 41 72 50 72 C59 72 69 66 69 46 C66 56 59 60 50 60 C41 60 34 56 31 46Z" fill="'+a.beard+'"/>';
  if(a.stubble)o+='<path d="M32 48 C32 64 41 68 50 68 C59 68 68 64 68 48 C65 57 58 60 50 60 C42 60 35 57 32 48Z" fill="'+h+'" opacity=".35"/>';
  // Haare vorne
  const H={
    sides:'<path d="M30 46 C29 34 32 28 36 26 C34 34 34 40 33 47Z M70 46 C71 34 68 28 64 26 C66 34 66 40 67 47Z" fill="'+h+'"/>',
    long:'<path d="M31 40 C31 22 44 18 52 18 C62 18 70 24 69 40 C62 34 56 26 52 26 C46 30 38 34 31 40Z" fill="'+h+'"/>',
    spiky:'<path d="M30 42 L28 26 L36 31 L38 16 L45 26 L50 12 L55 25 L63 15 L64 30 L73 25 L70 42 C64 32 58 29 50 29 C42 29 35 33 30 42Z" fill="'+h+'"/>',
    bun:'<path d="M31 42 C30 24 42 19 50 19 C60 19 71 24 69 42 C64 31 58 27 50 27 C42 27 35 31 31 42Z" fill="'+h+'"/>',
    curly:[[34,30],[40,24],[47,21],[54,21],[61,24],[67,30],[31,38],[69,38]].map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="7.5" fill="'+h+'"/>').join(''),
    messy:'<path d="M28 42 C24 30 32 20 38 22 C38 14 50 12 52 18 C56 10 68 14 66 22 C74 22 76 34 72 42 C66 32 58 28 50 28 C42 28 34 32 28 42Z" fill="'+h+'"/>',
    buzz:'<path d="M31 40 C31 24 42 21 50 21 C59 21 69 24 69 40 C64 32 58 29 50 29 C42 29 36 32 31 40Z" fill="'+h+'" opacity=".85"/>',
    wavy:'<path d="M30 43 C27 26 38 17 50 17 C63 17 74 26 70 43 C68 36 66 31 61 30 C58 34 52 33 49 29 C45 33 38 33 35 31 C33 34 31 38 30 43Z" fill="'+h+'"/>',
    short:'<path d="M31 41 C30 25 41 19 50 19 C60 19 70 25 69 41 C66 33 62 29 57 28 C52 31 44 31 40 28 C35 30 32 35 31 41Z" fill="'+h+'"/>'
  };o+=H[a.style]||'';
  // Augenbrauen, Augen
  const br=a.brow==='angry'?'<path d="M38 37 L46 40 M62 37 L54 40" stroke="'+d+'" stroke-width="2.4" stroke-linecap="round"/>':a.brow==='flat'?'<path d="M37 38 L46 38 M54 38 L63 38" stroke="'+(a.beard||d)+'" stroke-width="3" stroke-linecap="round"/>':'<path d="M38 38 Q42 35.5 46 38 M54 38 Q58 35.5 62 38" stroke="'+d+'" stroke-width="2" fill="none" stroke-linecap="round"/>';
  o+=br+'<circle cx="42" cy="45" r="2.4" fill="'+d+'"/><circle cx="58" cy="45" r="2.4" fill="'+d+'"/><circle cx="42.8" cy="44.2" r=".7" fill="#fff"/><circle cx="58.8" cy="44.2" r=".7" fill="#fff"/>';
  // Brille
  if(a.glasses==='round')o+='<g fill="none" stroke="#1d1d1f" stroke-width="1.6"><circle cx="42" cy="45" r="6"/><circle cx="58" cy="45" r="6"/><path d="M48 45 L52 45 M36 44 L31 42 M64 44 L69 42"/></g>';
  if(a.glasses==='rect')o+='<g fill="none" stroke="#1d1d1f" stroke-width="1.8"><rect x="35" y="40.5" width="13" height="9" rx="2"/><rect x="52" y="40.5" width="13" height="9" rx="2"/><path d="M48 44 L52 44 M35 43 L31 42 M65 43 L69 42"/></g>';
  if(a.glasses==='half')o+='<g fill="none" stroke="#b08a3a" stroke-width="1.6"><path d="M36 46 L48 46 Q47 52 42 52 Q37 52 36 46Z M52 46 L64 46 Q63 52 58 52 Q53 52 52 46Z M48 47 L52 47"/></g>';
  // Nase, Mund
  o+='<path d="M50 47 Q48 52 50 53" stroke="#000" stroke-opacity=".22" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
  const M={smile:'<path d="M43 57 Q50 62 57 57" stroke="'+d+'" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
    grin:'<path d="M42 56 Q50 64 58 56Z" fill="#fff" stroke="'+d+'" stroke-width="1.8" stroke-linejoin="round"/>',
    laugh:'<path d="M41 55 Q50 68 59 55Z" fill="#6b1f1f" stroke="'+d+'" stroke-width="1.6"/><path d="M44 56 L56 56" stroke="#fff" stroke-width="2"/>',
    flat:'<path d="M44 58 L56 58" stroke="'+d+'" stroke-width="2.2" stroke-linecap="round"/>',
    smirk:'<path d="M44 58 Q52 60 57 55" stroke="'+d+'" stroke-width="2.2" fill="none" stroke-linecap="round"/>'};
  o+=M[a.mouth]||M.smile;
  if(a.extra==='phones')o+='<path d="M29 46 C27 22 73 22 71 46" stroke="#222" stroke-width="3.5" fill="none"/><rect x="25" y="41" width="7" height="12" rx="3" fill="#e2483d"/><rect x="68" y="41" width="7" height="12" rx="3" fill="#e2483d"/>';
  if(a.extra==='hat')o+='<path d="M40 24 L52 2 L62 22Z" fill="#7b3fd1"/><path d="M45 15 L57 13 M42 20 L60 18" stroke="#ffd34d" stroke-width="2.4"/><circle cx="52" cy="3" r="3.5" fill="#ffd34d"/>';
  return o+'</g></svg>';
}
