/* ---------- Analyse: Gewinnchancen, Klassifizierung, Motive, Eröffnungen ---------- */
const SV={p:1,n:3,b:3,r:5,q:9,k:100};
const clampCp=v=>Math.max(-1500,Math.min(1500,v));
// Gewinnwahrscheinlichkeit aus Sicht von Weiß (Lichess-Formel)
const winPct=cp=>{const v=Math.abs(cp)>=MATE/2?(cp>0?1000:-1000):Math.max(-1000,Math.min(1000,cp));return 50+50*(2/(1+Math.exp(-0.00368208*v))-1)};
const moveAcc=loss=>Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*Math.max(0,loss))-3.1669));
const CLS={
  book:{n:'Buch',s:'',c:'#8a7b6a'},brilliant:{n:'Brillant',s:'!!',c:'#1fa6a0'},best:{n:'Bester Zug',s:'',c:'#4f8a3c'},
  excellent:{n:'Exzellent',s:'',c:'#6d9b4a'},good:{n:'Gut',s:'',c:'#8aa56a'},inaccuracy:{n:'Ungenauigkeit',s:'?!',c:'#d8a31c'},
  mistake:{n:'Fehler',s:'?',c:'#e2711d'},blunder:{n:'Patzer',s:'??',c:'#c9302c'}
};
const NAG={brilliant:'$3',inaccuracy:'$6',mistake:'$2',blunder:'$4'};
function fmtEval(v){if(v==null)return '–';if(Math.abs(v)>=MATE/2){const n=MATE-Math.abs(v);if(!n)return 'Matt';return (v>0?'#':'#-')+n}return (v>0?'+':'')+(v/100).toFixed(1)}
function attacksFrom(P,sq){const Q={...P,turn:col(P.b[sq]),ep:-1};return pseudo(Q).filter(m=>m.from===sq&&!m.castle&&P.b[m.to]).map(m=>m.to)}
function attackSet(P,c){const s=new Set();for(let i=0;i<64;i++)if(P.b[i]&&col(P.b[i])===c)for(const t of attacksFrom(P,i))s.add(i+'>'+t);return s}
function rayLines(P,c){const out=[];for(let s=0;s<64;s++){const p=P.b[s];if(!p||col(p)!==c||!'rbq'.includes(typ(p)))continue;const t=typ(p),dirs=t==='r'?RD:t==='b'?BD:KG;
  for(const[df,dr]of dirs){let f=s%8+df,r=Math.floor(s/8)+dr,first=-1;while(on(f,r)){const q=P.b[r*8+f];if(q){if(col(q)===c)break;if(first<0)first=r*8+f;else{const A=typ(P.b[first]),B=typ(q);
    if(B==='k'||SV[B]>SV[A])out.push('pin:'+s+':'+first);else if((A==='k'||A==='q')&&SV[A]>SV[B]&&B!=='p')out.push('skewer:'+s+':'+first);break}}f+=df;r+=dr}}}return out}
// Taktische Motive eines Zuges
function themesOf(P,m){
  const c=P.turn,N=make(P,m),T=new Set(),en=opp(c),to=m.castle?m.kTo:m.to,piece=typ(N.b[to]);
  if(!legal(N).length&&inCheck(N,en))T.add('mate');
  const tg=attacksFrom(N,to).filter(t=>{const v=typ(N.b[t]);return v==='k'||SV[v]>SV[piece]||(SV[v]>=3&&!attacked(N.b,t,en))});
  if(tg.length>=2&&piece!=='k')T.add('fork');
  const before=new Set(rayLines(P,c)),after=rayLines(N,c).filter(x=>!before.has(x));
  if(after.some(x=>x.startsWith('pin')))T.add('pin');if(after.some(x=>x.startsWith('skewer')))T.add('skewer');
  const bA=attackSet(P,c);
  for(let s=0;s<64;s++){if(s===to||!N.b[s]||col(N.b[s])!==c)continue;for(const t of attacksFrom(N,s)){const v=typ(N.b[t]);if((v==='k'||SV[v]>=3)&&!bA.has(s+'>'+t))T.add('discovered')}}
  if(!m.castle&&piece!=='k'&&SV[piece]>=3&&attacked(N.b,to,en)){const capV=P.b[m.to]?SV[typ(P.b[m.to])]:0;
    if(capV<SV[piece]){let cheap=false;for(const mm of legal(N))if(mm.to===to&&SV[typ(N.b[mm.from])]<SV[piece])cheap=true;if(cheap||!attacked(N.b,to,c))T.add('sacrifice')}}
  return T;
}
const THEME={mate:'Matt',fork:'Gabel',pin:'Fesselung',skewer:'Spieß',discovered:'Abzugsangriff',sacrifice:'Opfer',defense:'Verteidigung',advantage:'Vorteil',mateIn1:'Matt in 1',mateIn2:'Matt in 2',mateIn3:'Matt in 3',mateIn4:'Matt in 4'};
// Eröffnungsdatenbank (ECO), lazy aufgebaut
const Book={raw:null,byKey:new Map(),kids:new Map(),loading:null,
  load(){if(this.loading)return this.loading;
    this.loading=fetch('openings.json').then(r=>r.json()).then(d=>{this.raw=d;this.build();return this}).catch(e=>{this.err=e;throw e});return this.loading},
  build(){const S=startPos(518);
    for(const [eco,nm,mv] of this.raw){let P=S;const us=mv.split(' ');
      for(let i=0;i<us.length;i++){const k=key(P);const m=pseudo(P).find(x=>uci(x)===us[i]);if(!m)break;
        let ch=this.kids.get(k);if(!ch)this.kids.set(k,ch=new Map());const e=ch.get(us[i])||{n:0};e.n++;ch.set(us[i],e);P=make(P,m)}
      const k=key(P),prev=this.byKey.get(k);if(!prev||prev.len>us.length)this.byKey.set(k,{eco,name:nm,len:us.length,moves:mv})}},
  at(P){return this.byKey.get(key(P))||null},
  identify(hist){let best=null;for(let i=1;i<hist.length;i++){const o=this.at(hist[i].P);if(o)best={...o,ply:i}}return best}
};
// Klassifizierung eines Zuges hist[i] (i>=1)
function classify(g,i){
  const h=g.hist[i],pr=g.hist[i-1];if(!h.an||!pr.an)return null;
  const mover=pr.P.turn,sg=mover==='w'?1:-1;
  const wb=winPct(pr.an.cp),wa=winPct(h.an.cp),loss=Math.max(0,(wb-wa)*sg);
  const played=uci(h.m),isBest=played===pr.an.best;
  let cls;
  if(g.mode==='c'&&Book.raw&&i<=24&&Book.at(h.P)&&loss<8)cls='book';
  else if(loss>=30)cls='blunder';else if(loss>=20)cls='mistake';else if(loss>=10)cls='inaccuracy';
  else{const wMover=sg>0?wa:100-wa,wPrev=sg>0?wb:100-wb;
    if(isBest||(loss<1&&wPrev>5&&wPrev<95)){cls='best';if(wMover>=45&&wPrev<92&&themesOf(pr.P,h.m).has('sacrifice'))cls='brilliant'}
    else cls=loss<4?'excellent':'good'}
  const wPrevM=sg>0?wb:100-wb;
  return {cls,loss,acc:moveAcc(loss),wb,wa,mover,hopeless:wPrevM<5,won:wPrevM>95};
}
function pvSan(P,pv,max=8){const out=[];let Q=P;for(const u of pv.slice(0,max)){const L=legal(Q),m=L.find(x=>uci(x)===u);if(!m)break;out.push(san(Q,m,L));Q=make(Q,m)}return out}
function gameReport(g){
  const n=g.hist.length,rows=[],acc={w:[],b:[]},cnt={w:{},b:{}};
  for(let i=1;i<n;i++){const c=classify(g,i);rows.push(c);if(!c)continue;g.hist[i].cls=c.cls;acc[c.mover].push(c.acc);cnt[c.mover][c.cls]=(cnt[c.mover][c.cls]||0)+1}
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  // kritische Momente: größte Schwankungen der Gewinnchance
  const crit=rows.map((c,k)=>c?{i:k+1,d:Math.abs(c.wa-c.wb),c}:null).filter(x=>x&&x.d>=15).sort((a,b)=>b.d-a.d).slice(0,3).sort((a,b)=>a.i-b.i);
  const done=rows.filter(Boolean).length;
  return {acc:{w:avg(acc.w),b:avg(acc.b)},cnt,crit,done,total:n-1,rows};
}
