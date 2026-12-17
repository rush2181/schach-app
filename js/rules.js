const FILES='abcdefgh',VAL={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const KN=[[0,1],[0,2],[0,3],[0,4],[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]];

/* ---------- Regeln ---------- */
function backRank(n){
  const r=Array(8).fill(null);
  r[(n%4)*2+1]='b';n=Math.floor(n/4);
  r[(n%4)*2]='b';n=Math.floor(n/4);
  const empt=()=>r.map((x,i)=>x?-1:i).filter(i=>i>=0);
  r[empt()[n%6]]='q';n=Math.floor(n/6);
  const e=empt(),[a,c]=KN[n];r[e[a]]='n';r[e[c]]='n';
  const e2=empt();r[e2[0]]='r';r[e2[1]]='k';r[e2[2]]='r';
  return r;
}
function startPos(n){
  const br=backRank(n),b=Array(64).fill(null);
  for(let f=0;f<8;f++){b[f]=br[f].toUpperCase();b[8+f]='P';b[48+f]='p';b[56+f]=br[f]}
  const rf=br.map((x,i)=>x==='r'?i:-1).filter(i=>i>=0);
  return {b,turn:'w',cr:{w:[...rf],b:[...rf]},ep:-1,half:0,full:1};
}
const col=p=>p?(p===p.toUpperCase()?'w':'b'):null;
const typ=p=>p.toLowerCase();
const opp=c=>c==='w'?'b':'w';
const name=s=>FILES[s%8]+(Math.floor(s/8)+1);
const on=(f,r)=>f>=0&&f<8&&r>=0&&r<8;
const KD=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],KG=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const RD=KG.slice(0,4),BD=KG.slice(4);
function attacked(b,sq,by){
  const f=sq%8,r=Math.floor(sq/8),pr=by==='w'?-1:1;
  for(const df of[-1,1]){const ff=f+df,rr=r+pr;if(on(ff,rr)){const p=b[rr*8+ff];if(p&&col(p)===by&&typ(p)==='p')return true}}
  for(const[df,dr]of KD){const ff=f+df,rr=r+dr;if(on(ff,rr)){const p=b[rr*8+ff];if(p&&col(p)===by&&typ(p)==='n')return true}}
  for(const[df,dr]of KG){const ff=f+df,rr=r+dr;if(on(ff,rr)){const p=b[rr*8+ff];if(p&&col(p)===by&&typ(p)==='k')return true}}
  for(const[dirs,ts]of[[RD,'rq'],[BD,'bq']])for(const[df,dr]of dirs){let ff=f+df,rr=r+dr;while(on(ff,rr)){const p=b[rr*8+ff];if(p){if(col(p)===by&&ts.includes(typ(p)))return true;break}ff+=df;rr+=dr}}
  return false;
}
const kingSq=(b,c)=>b.findIndex(p=>p===(c==='w'?'K':'k'));
const inCheck=(P,c)=>attacked(P.b,kingSq(P.b,c),opp(c));
function pseudo(P){
  const {b,turn:c}=P,out=[];
  const add=(fr,to,pr)=>{if(pr)for(const q of'qrbn')out.push({from:fr,to,promo:q});else out.push({from:fr,to})};
  for(let s=0;s<64;s++){const p=b[s];if(!p||col(p)!==c)continue;
    const t=typ(p),f=s%8,r=Math.floor(s/8);
    if(t==='p'){const d=c==='w'?1:-1,last=c==='w'?7:0,st=c==='w'?1:6;
      if(on(f,r+d)&&!b[s+8*d]){add(s,s+8*d,r+d===last);if(r===st&&!b[s+16*d])add(s,s+16*d)}
      for(const df of[-1,1]){const ff=f+df,rr=r+d;if(!on(ff,rr))continue;const to=rr*8+ff;
        if((b[to]&&col(b[to])!==c)||to===P.ep)add(s,to,rr===last)}}
    else if(t==='n'||t==='k'){for(const[df,dr]of t==='n'?KD:KG){const ff=f+df,rr=r+dr;if(!on(ff,rr))continue;const to=rr*8+ff;if(!b[to]||col(b[to])!==c)add(s,to)}}
    else{const dirs=t==='r'?RD:t==='b'?BD:KG;for(const[df,dr]of dirs){let ff=f+df,rr=r+dr;while(on(ff,rr)){const to=rr*8+ff;if(b[to]){if(col(b[to])!==c)add(s,to);break}add(s,to);ff+=df;rr+=dr}}}
  }
  // Rochade (Chess960-Regeln)
  const rank=c==='w'?0:7,k=kingSq(b,c);
  if(Math.floor(k/8)===rank)for(const rf of P.cr[c]){const rs=rank*8+rf;if(b[rs]!==(c==='w'?'R':'r'))continue;
    const side=rf>k%8?'K':'Q',kTo=rank*8+(side==='K'?6:2),rTo=rank*8+(side==='K'?5:3);
    const lo=Math.min(k,kTo,rs,rTo),hi=Math.max(k,kTo,rs,rTo);let ok=true;
    for(let x=lo;x<=hi;x++)if(x!==k&&x!==rs&&b[x]){ok=false;break}
    if(ok)for(let x=Math.min(k,kTo);x<=Math.max(k,kTo);x++)if(attacked(b,x,opp(c))){ok=false;break}
    if(ok)out.push({from:k,to:rs,castle:side,kTo,rTo})}
  return out;
}
function make(P,m){
  const b=P.b.slice(),c=P.turn,cr={w:[...P.cr.w],b:[...P.cr.b]};let ep=-1,half=P.half+1;
  const p=b[m.from];
  if(m.castle){b[m.from]=null;b[m.to]=null;b[m.kTo]=c==='w'?'K':'k';b[m.rTo]=c==='w'?'R':'r';cr[c]=[]}
  else{
    if(b[m.to])half=0;
    if(typ(p)==='p'){half=0;if(m.to===P.ep)b[m.to+(c==='w'?-8:8)]=null;if(Math.abs(m.to-m.from)===16)ep=(m.to+m.from)/2}
    b[m.to]=m.promo?(c==='w'?m.promo.toUpperCase():m.promo):p;b[m.from]=null;
    if(typ(p)==='k')cr[c]=[];
    const hr={w:0,b:7};
    for(const cc of['w','b'])for(const sq of[m.from,m.to])if(Math.floor(sq/8)===hr[cc])cr[cc]=cr[cc].filter(f=>f!==sq%8);
  }
  return {b,turn:opp(c),cr,ep,half,full:P.full+(c==='b'?1:0)};
}
const legal=P=>pseudo(P).filter(m=>!inCheck(make(P,m),P.turn));
const key=P=>P.b.map(x=>x||'.').join('')+P.turn+P.cr.w.join('')+'/'+P.cr.b.join('')+(P.ep>=0&&legal(P).some(m=>m.to===P.ep&&typ(P.b[m.from])==='p')?P.ep:'');
const uci=m=>name(m.from)+name(m.to)+(m.promo||'');
function san(P,m,L){
  let s;
  if(m.castle)s=m.castle==='K'?'O-O':'O-O-O';
  else{const p=P.b[m.from],t=typ(p),cap=!!P.b[m.to]||(t==='p'&&m.to===P.ep);
    if(t==='p')s=(cap?FILES[m.from%8]+'x':'')+name(m.to)+(m.promo?'='+m.promo.toUpperCase():'');
    else{const amb=L.filter(o=>!o.castle&&o.to===m.to&&o.from!==m.from&&P.b[o.from]===p);let d='';
      if(amb.length){if(!amb.some(o=>o.from%8===m.from%8))d=FILES[m.from%8];else if(!amb.some(o=>Math.floor(o.from/8)===Math.floor(m.from/8)))d=String(Math.floor(m.from/8)+1);else d=name(m.from)}
      s=t.toUpperCase()+d+(cap?'x':'')+name(m.to)}}
  const N=make(P,m);if(inCheck(N,N.turn))s+=legal(N).length?'+':'#';
  return s;
}
function shredder(P){let s='';for(const f of P.cr.w.slice().sort().reverse())s+=FILES[f].toUpperCase();for(const f of P.cr.b.slice().sort().reverse())s+=FILES[f];return s||'-'}
function fen(P){let rows=[];for(let r=7;r>=0;r--){let row='',e=0;for(let f=0;f<8;f++){const p=P.b[r*8+f];if(!p)e++;else{if(e)row+=e;e=0;row+=p}}if(e)row+=e;rows.push(row)}
  return rows.join('/')+' '+P.turn+' '+shredder(P)+' '+(P.ep>=0?name(P.ep):'-')+' '+P.half+' '+P.full}
function insufficient(b){const ps=b.filter(p=>p&&typ(p)!=='k');return ps.length===0||(ps.length===1&&'nb'.includes(typ(ps[0])))}


/* ---------- FEN, SAN, PGN ---------- */
function parseFEN(str){
  const parts=str.trim().split(/\s+/);if(parts.length<2)throw new Error('FEN unvollständig');
  const b=Array(64).fill(null),rows=parts[0].split('/');if(rows.length!==8)throw new Error('FEN: 8 Reihen erwartet');
  for(let i=0;i<8;i++){let f=0;for(const ch of rows[i]){if(/\d/.test(ch))f+=+ch;else{if(!/[prnbqkPRNBQK]/.test(ch)||f>7)throw new Error('FEN: ungültige Figur');b[(7-i)*8+f]=ch;f++}}if(f!==8)throw new Error('FEN: Reihe '+(8-i)+' fehlerhaft')}
  if(b.filter(p=>p==='K').length!==1||b.filter(p=>p==='k').length!==1)throw new Error('FEN: je ein König nötig');
  const turn=parts[1]==='b'?'b':'w',cr={w:[],b:[]},cs=parts[2]||'-';
  for(const ch of cs){if(ch==='-')continue;const c=ch===ch.toUpperCase()?'w':'b',rank=c==='w'?0:7,R=c==='w'?'R':'r',k=kingSq(b,c)%8;let f=-1;
    if('Kk'.includes(ch)){for(let x=7;x>k;x--)if(b[rank*8+x]===R){f=x;break}}
    else if('Qq'.includes(ch)){for(let x=0;x<k;x++)if(b[rank*8+x]===R){f=x;break}}
    else f=FILES.indexOf(ch.toLowerCase());
    if(f>=0&&b[rank*8+f]===R&&!cr[c].includes(f))cr[c].push(f)}
  const ep=parts[3]&&parts[3]!=='-'?FILES.indexOf(parts[3][0])+(+parts[3][1]-1)*8:-1;
  return {b,turn,cr,ep,half:+parts[4]||0,full:+parts[5]||1};
}
const normSan=s=>s.replace(/[+#!?]/g,'').replace(/^0-0-0/,'O-O-O').replace(/^0-0/,'O-O').replace(/=?([QRBN])$/i,(m,p)=>/^[a-h]/.test(s)?'='+p.toUpperCase():m);
function parseMove(P,s){
  const L=legal(P),t=s.trim();
  const u=L.find(m=>uci(m)===t.toLowerCase());if(u)return u;
  // UCI castling in classic notation (e1g1)
  const c=L.find(m=>m.castle&&name(m.from)+name(m.kTo)===t.toLowerCase());if(c)return c;
  const n=normSan(t);return L.find(m=>normSan(san(P,m,L))===n)||null;
}
function material(b,c){const V={p:1,n:3,b:3,r:5,q:9,k:0};return b.reduce((s,p)=>s+(p&&col(p)===c?V[typ(p)]:0),0)}
function fenStd(P){ // Standard-FEN (KQkq) wenn möglich, sonst Shredder-FEN
  const f=fen(P).split(' ');let s='';
  for(const c of['w','b']){const k=kingSq(P.b,c)%8;for(const x of P.cr[c].slice().sort((a,b)=>b-a)){const ch=k===4&&(x===7||x===0)?(x===7?'K':'Q'):FILES[x].toUpperCase();s+=c==='w'?ch:ch.toLowerCase()}}
  f[2]=s||'-';return f.join(' ');
}
