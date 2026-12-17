/* ---------- Kern: Zustand, Brett, Partie, Navigation, Analyse-Ansicht ---------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pick=a=>a[Math.floor(Math.random()*a.length)];
const LEVELS=[{s:0,t:80,d:1,n:'Anfänger'},{s:3,t:150,d:3,n:'Gelegenheitsspieler'},{s:6,t:250,d:5,n:'Vereinsspieler'},{s:9,t:400,d:8,n:'Fortgeschritten'},{s:12,t:600,d:11,n:'Stark'},{s:15,t:900,d:14,n:'Experte'},{s:18,t:1400,d:18,n:'Meister'},{s:20,t:2500,d:30,n:'Maximal'}];
// Benannte Bots: Stockfish mit begrenzter Stärke und menschlicher Bedenkzeit. Die Elo ist eine Schätzung, nicht gemessen.
const BOTS={jakov:{name:'Jakov',elo:1600,lv:{s:5,t:600,d:7},think:[700,2600],
  note:'Jakov spielt etwa auf Elo 1600 (Schätzung): solide Eröffnungen, übersieht aber taktische Details. Er nimmt sich wie ein Mensch etwas Bedenkzeit.',
  hi:['Jakov setzt sich ans Brett: „Viel Glück – ich spiele fair, aber ich schenke nichts.“','Jakov nickt dir zu: „Na dann, zeig mal, was du kannst.“'],
  win:['Jakov: „Gut gespielt – diesmal hast du mich erwischt!“'],loss:['Jakov: „Danke für die Partie! Revanche?“'],draw:['Jakov: „Remis – fair verteilt.“'],
  tag:'Freundlich, macht taktische Fehler'},
 sergey:{name:'Sergey',elo:1700,lv:{s:7,t:800,d:9},think:[900,3200],
  note:'Sergey spielt etwa auf Elo 1700 (Schätzung): positionell sauber, bestraft lose Figuren und spielt Endspiele ordentlich. Auch er nimmt sich menschliche Bedenkzeit.',
  hi:['Sergey rückt seine Brille zurecht: „Schön. Spielen wir.“','Sergey: „Ich hoffe, du hast deine Eröffnung vorbereitet.“'],
  win:['Sergey: „Respekt. Das war stark gespielt.“'],loss:['Sergey: „Gute Partie. Schau dir die Analyse an – da steckt viel drin.“'],draw:['Sergey: „Remis. Ein fairer Ausgang.“'],
  tag:'Solide, bestraft Fehler'}};
const oppName=(g=G)=>g&&g.bot&&BOTS[g.bot]?BOTS[g.bot].name:'Stockfish';
const oppLabel=(g=G)=>g&&g.bot&&BOTS[g.bot]?BOTS[g.bot].name+' (Elo '+BOTS[g.bot].elo+')':'Stockfish Stufe '+(g?g.level:'');
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){toast('Speichern im Browser nicht möglich');return false}}};
const DEF={level:4,color:'w',mode:'c',persona:'gm',board:'green',pieces:'cburnett',sound:true,anim:true,coords:true,dots:true,evalbar:true,arrows:true,tab:'game',premove:true,tc:'0',opp:'sf'};
let store=Object.assign({},DEF,LS.get('fr960',{}));
// einmalig: neues Farbschema mit passendem grünem Turnierbrett
if(store.v3!==1){if(store.board==='walnut')store.board='green';store.v3=1;LS.set('fr960',store)}
const save=()=>LS.set('fr960',store);
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),2200)}
function modal(html,onClick){$('modalBox').innerHTML=html;$('modal').classList.add('on');modal.cb=onClick;const f=$('modalBox').querySelector('textarea,input,button');if(f)f.focus()}
function closeModal(){$('modal').classList.remove('on');modal.cb=null}
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')return closeModal();const b=e.target.closest('[data-act]');if(b&&modal.cb)modal.cb(b.dataset.act,b)});
const persona=()=>PERSONAS[store.persona]||PERSONAS.gm;

/* ---------- Klänge (WebAudio, synthetisch) ---------- */
const Snd={ctx:null,
  init(){if(this.ctx)return;try{this.ctx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}},
  tone(f,d,type='sine',g=.12,at=0){const c=this.ctx,o=c.createOscillator(),v=c.createGain();o.type=type;o.frequency.value=f;v.gain.setValueAtTime(g,c.currentTime+at);v.gain.exponentialRampToValueAtTime(.001,c.currentTime+at+d);o.connect(v).connect(c.destination);o.start(c.currentTime+at);o.stop(c.currentTime+at+d+.02)},
  knock(f,g,at=0){const c=this.ctx,n=c.sampleRate*.05,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,4);
    const s=c.createBufferSource(),fl=c.createBiquadFilter(),v=c.createGain();s.buffer=b;fl.type='bandpass';fl.frequency.value=f;fl.Q.value=1.2;v.gain.value=g;s.connect(fl).connect(v).connect(c.destination);s.start(c.currentTime+at)},
  play(k){if(!store.sound||!this.ctx)return;try{if(this.ctx.state==='suspended')this.ctx.resume();
    if(k==='move')this.knock(1500,.9);else if(k==='capture'){this.knock(900,1.2);this.knock(600,.8,.05)}
    else if(k==='check'){this.knock(1500,.8);this.tone(880,.12,'triangle',.08,.03);this.tone(660,.18,'triangle',.08,.15)}
    else if(k==='castle'){this.knock(1400,.8);this.knock(1200,.8,.09)}
    else if(k==='good'){this.tone(660,.12,'sine',.1);this.tone(990,.2,'sine',.1,.1)}
    else if(k==='bad'){this.tone(300,.25,'sawtooth',.05)}
    else if(k==='end'){[523,659,784].forEach((f,i)=>this.tone(f,.6,'sine',.08,i*.08))}}catch(e){}}
};
document.addEventListener('pointerdown',()=>Snd.init(),{once:true});
document.addEventListener('keydown',()=>Snd.init(),{once:true});
function moveSound(P,m){const N=make(P,m);if(inCheck(N,N.turn))return 'check';if(m.castle)return 'castle';if(P.b[m.to]||(typ(P.b[m.from])==='p'&&m.to===P.ep))return 'capture';return 'move'}

/* ---------- Zustand ---------- */
let G=null,ctx='game',view=0,preview=null,sel=-1,pendingPromo=null,posEdited=false,over=null,animMove=null,hintSq=-1;
const cur=()=>G.hist[G.hist.length-1].P;
const endIdx=()=>G.hist.length-1;
function newGame(){
  let n=posEdited?parseInt($('posIn').value,10):-1;posEdited=false;if(!(n>=0&&n<=959))n=Math.floor(Math.random()*960);
  if(store.mode==='c')n=518;else $('posIn').value=n;
  const c=store.color==='r'?(Math.random()<.5?'w':'b'):store.color;
  Eng.cancel();Ana.cancel('game');
  const P=startPos(n),tc=store.tc&&store.tc!=='0'?store.tc.split('+').map(Number):null;
  premove=null;userShapes=[];engWait=false;
  G={id:'g'+Date.now().toString(36)+Math.floor(Math.random()*1e4),created:Date.now(),n,mode:store.mode,me:c,level:store.level,persona:store.persona,start:P,startFen:fen(P),
     hist:[{P,san:null,m:null}],reps:{[key(P)]:1},talk:[],result:'*',review:false,bot:BOTS[store.opp]?store.opp:null,tc:tc?{base:tc[0]*60000,inc:tc[1]*1000,label:store.tc}:null,clock:tc?{w:tc[0]*60000,b:tc[0]*60000}:null,tickFrom:Date.now()};
  view=0;preview=null;sel=-1;over=null;hintSq=-1;setEval(0);
  ctx='game';flipBoard(c==='b');
  say(null,pick(G.mode==='c'?persona().startC:persona().start960).replace('#',n)+' '+pick(c==='w'?persona().youW:persona().youB).replace(/Stockfish/g,oppName()));
  if(G.bot)say(null,pick(BOTS[G.bot].hi));
  Eng.newGame();queueAnalysis();render();maybeEngine();
}
function flipBoard(v){flip=v}
let flip=false;
function play(m,fromEngine){
  const P=cur(),L=legal(P),s=san(P,m,L),N=make(P,m);
  Snd.play(moveSound(P,m));
  if(G.clock&&!G.review){const t=Date.now();if(G.hist.length>=3)G.clock[P.turn]=Math.max(0,G.clock[P.turn]-(t-G.tickFrom))+G.tc.inc;G.tickFrom=t}
  G.hist.push({P:N,san:s,m});const k=key(N);G.reps[k]=(G.reps[k]||0)+1;
  const atEnd=view===G.hist.length-2;if(atEnd||!fromEngine)view=endIdx();
  if(view===endIdx())animMove=m;
  if(!fromEngine)sel=-1;preview=null;checkOver();queueAnalysis();
  if(over){G.result=over.r;Snd.play('end');say(s,pick(persona()[over.k]));if(G.bot)say(null,pick(BOTS[G.bot][over.k]))}
  Arch.autosave();render();maybeEngine();
}
function checkOver(){
  const P=cur(),L=legal(P);over=null;
  if(G.resigned){over={t:G.resigned,r:G.result,k:G.result==='1/2-1/2'?'draw':G.result===(G.me==='w'?'1-0':'0-1')?'win':'loss'};return}
  if(!L.length){if(inCheck(P,P.turn)){const r=P.turn==='w'?'0-1':'1-0';over={t:G.review?'Schachmatt':(P.turn===G.me?'Schachmatt – '+oppName()+' gewinnt':'Schachmatt – du gewinnst!'),r,k:P.turn===G.me?'loss':'win'}}else over={t:'Patt – Remis',r:'1/2-1/2',k:'draw'}}
  else if(P.half>=100)over={t:'Remis durch 50-Züge-Regel',r:'1/2-1/2',k:'draw'};
  else if(G.reps[key(P)]>=3)over={t:'Remis durch dreifache Wiederholung',r:'1/2-1/2',k:'draw'};
  else if(insufficient(P.b))over={t:'Remis – ungenügendes Material',r:'1/2-1/2',k:'draw'};
  else if(G.review&&G.result&&G.result!=='*')over={t:G.result==='1-0'?'Weiß gewann':G.result==='0-1'?'Schwarz gewann':'Remis',r:G.result,k:'draw'};
}
function undo(){
  if(G.review||G.hist.length<2)return;
  Eng.cancel();Ana.cancel('game');premove=null;engWait=false;if(G.clock)G.tickFrom=Date.now();
  let n=0;while(G.hist.length>1&&(n===0||cur().turn!==G.me)){const h=G.hist.pop();G.reps[key(h.P)]--;n++}
  G.resigned=null;G.result='*';view=endIdx();sel=-1;preview=null;over=null;checkOver();say(null,pick(persona().undo));
  queueAnalysis();Arch.autosave();render();maybeEngine();
}
function resign(){
  if(!G||G.review||over||G.hist.length<2)return;
  Eng.cancel();G.result=G.me==='w'?'0-1':'1-0';G.resigned='Aufgegeben – '+oppName()+' gewinnt';checkOver();
  say(null,pick(persona().loss));Snd.play('end');Arch.autosave();render();
}
let engWait=false;
function maybeEngine(){
  if(!Eng.ready||over||Eng.thinking||engWait||!G||G.review||cur().turn===G.me)return;
  const B=G.bot&&BOTS[G.bot];let lv=B?B.lv:LEVELS[G.level-1];const gid=G.id,ply=G.hist.length,t0=Date.now(),timed=G.clock&&ply>=3;
  // mit Uhr: Stockfish teilt sich die Zeit ein
  if(timed)lv=Object.assign({},lv,{t:Math.max(40,Math.min(lv.t,Math.round(G.clock[cur().turn]/35+G.tc.inc*.5)))});
  // kurze Mindest-Denkzeit, damit Züge nicht „aus dem Nichts“ kommen und Premoves Sinn ergeben
  let minD=timed&&G.clock[cur().turn]<15000?0:350;
  if(B&&ply>2){const left=timed?G.clock[cur().turn]:1e9;minD=Math.min(B.think[0]+Math.random()*(B.think[1]-B.think[0]),left/40)}
  Eng.go(G.startFen,G.hist.slice(1).map(h=>uci(h.m)),lv,u=>{
    if(!G||G.id!==gid||G.hist.length!==ply){maybeEngine();return}
    engWait=true;
    setTimeout(()=>{engWait=false;
      if(!G||G.id!==gid||G.hist.length!==ply||over){maybeEngine();return}
      const m=legal(cur()).find(x=>uci(x)===u);if(m){play(m,true);if(premove)runPremove()}else render()},Math.max(0,minD-(Date.now()-t0)))});
  render();
}
/* ---------- Bedenkzeit ---------- */
function clockLeft(c){if(!G||!G.clock)return 0;let v=G.clock[c];if(!over&&!G.review&&G.hist.length>=3&&cur().turn===c)v-=Date.now()-G.tickFrom;return Math.max(0,v)}
function fmtClock(ms){if(ms<10000)return (Math.floor(ms/100)/10).toFixed(1).replace('.',',');const s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function flagFall(c){
  Eng.cancel();engWait=false;premove=null;G.clock[c]=0;const win=opp(c);
  const bare=cur().b.every(p=>!p||col(p)!==win||typ(p)==='k');
  G.result=bare?'1/2-1/2':win==='w'?'1-0':'0-1';
  G.resigned=bare?'Zeit abgelaufen – Remis (zu wenig Material)':c===G.me?'Zeit abgelaufen – '+oppName()+' gewinnt':oppName()+' hat die Zeit überschritten – du gewinnst!';
  checkOver();Snd.play('end');say(null,pick(persona()[over.k]));Arch.autosave();render()}
function renderClocks(){document.querySelectorAll('.pl .clk').forEach(el=>{const c=el.dataset.c,ms=clockLeft(c),run=!over&&!G.review&&G.hist.length>=3&&cur().turn===c;
  el.textContent=fmtClock(ms);el.classList.toggle('run',run);el.classList.toggle('low',ms<20000&&G.hist.length>=3)})}
setInterval(()=>{if(!G||!G.clock||G.review)return;renderClocks();if(over||G.hist.length<3)return;const t=cur().turn;if(clockLeft(t)<=0)flagFall(t)},100);
/* ---------- Spielerleisten: Name, geschlagene Figuren, Uhr ---------- */
const PV={q:9,r:5,b:3,n:3,p:1};
function renderPlayers(){
  const top=$('plTop'),bot=$('plBot');
  if(ctx!=='game'||!G){top.innerHTML=bot.innerHTML='';return}
  const P=preview?preview.Ps[preview.idx]:G.hist[view].P,cnt=b=>{const o={w:{},b:{}};b.forEach(p=>{if(p)o[col(p)][typ(p)]=(o[col(p)][typ(p)]||0)+1});return o};
  const s0=cnt(G.start.b),s1=cnt(P.b),mat={w:0,b:0};
  for(const c of['w','b'])for(const t in PV)mat[c]+=(s1[c][t]||0)*PV[t];
  const strip=c=>{const o=opp(c);let caps='';
    for(const t of['q','r','b','n','p']){const k=Math.max(0,(s0[o][t]||0)-(s1[o][t]||0));for(let i=0;i<k;i++)caps+='<piece class="'+VAL[t]+' '+(o==='w'?'white':'black')+'">'+(store.pieces==='glyph'?{q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}[t]:'')+'</piece>'}
    const d=mat[c]-mat[o];
    const nm=G.review?esc((c==='w'?G.white:G.black)||(c==='w'?'Weiß':'Schwarz')):c===G.me?'Du':G.bot?esc(BOTS[G.bot].name)+' <small>Elo '+BOTS[G.bot].elo+'</small>':'Stockfish <small>Stufe '+G.level+'</small>';
    const av=G.review||c===G.me?'':'<span class="ava sm">'+avatar(G.bot||'sf')+'</span>';
    return av+'<span class="nm">'+nm+'</span><span class="caps cg-wrap" aria-label="geschlagene Figuren">'+caps+(d>0?'<b>+'+d+'</b>':'')+'</span>'+(G.clock?'<span class="clk" data-c="'+c+'" role="timer" aria-label="Uhr '+(c==='w'?'Weiß':'Schwarz')+'"></span>':'')};
  top.innerHTML=strip(flip?'w':'b');bot.innerHTML=strip(flip?'b':'w');
  if(G.clock)renderClocks();
}
function onEngineReady(){Eng.newGame();render();maybeEngine()}
function onAnaFail(){toast('Analyse-Engine konnte nicht geladen werden')}

/* ---------- Analyse der Partie ---------- */
function queueAnalysis(){
  if(!G)return;const g=G;
  g.hist.forEach((h,i)=>{if(h.an||h.queued)return;h.queued=true;
    Ana.run(h.P,{group:'game',depth:12,movetime:g.review?900:1100}).then(r=>{
      h.queued=false;if(G!==g||g.hist[i]!==h)return;
      const l=r.lines[0]||{cp:0,pv:[]};h.an={cp:l.cp,best:r.best&&r.best!=='(none)'?r.best:null,pv:l.pv||[]};
      if(i===view&&!preview)setEval(h.an.cp);
      if(i>0&&g.hist[i-1].an&&!g.review)comment(i);
      if(i<g.hist.length-1&&g.hist[i+1].an&&!g.review&&!g.hist[i+1].commented)comment(i+1);
      dirty();
    }).catch(()=>{h.queued=false});
  });
}
let dirtyT=null;
function dirty(){clearTimeout(dirtyT);dirtyT=setTimeout(()=>{if(G)G.report=gameReport(G);renderPanels();renderGraph();renderMoves();Arch.autosave()},250)}
function setEval(cp){const pct=winPct(cp);$('evalfill').style.height=pct+'%';$('evalbar').title='Bewertung: '+fmtEval(cp)}

/* ---------- Kommentar ---------- */
function comment(i){
  const g=G,h=g.hist[i],pr=g.hist[i-1];if(h.commented)return;h.commented=true;
  if(over&&i===endIdx())return;
  const c=classify(g,i);if(!c)return;
  const mover=pr.P.turn,me=mover===g.me,P=persona(),k=c.cls;
  const th=themesOf(pr.P,h.m);let t;
  if(k==='book'){const o=Book.at(h.P);if(!o||(g.lastBook&&g.lastBook===o.name))return;g.lastBook=o.name;t='Theorie: '+o.name+' ('+o.eco+').';say(h.san,t);return}
  const map={brilliant:'brilliant',best:'best',excellent:'good',good:'good',inaccuracy:'inaccuracy',mistake:'mistake',blunder:'blunder'};
  if(me&&c.hopeless&&k!=='blunder'){if(g.hopelessSaid)return;g.hopelessSaid=true;say(moveLabel(i)+' · '+fmtEval(h.an.cp),pick(['Hier ist nicht mehr viel zu retten. Kämpf trotzdem – auch Engines auf niedriger Stufe patzen.','Die Stellung ist verloren. Lerne aus der Analyse, was vorher schiefging.']));return}
  if(me){t=pick(P[map[k]]);
    if(k==='mistake'||k==='blunder'){const L=legal(pr.P),bm=L.find(x=>uci(x)===pr.an.best);if(bm)t+=' '+P.better.replace('%',san(pr.P,bm,L))}}
  else{if(c.loss>=20)t=pick(P.sfBad);else if(i%3&&!h.m.castle&&!h.san.includes('+')&&!pr.P.b[h.m.to]&&!th.size)return;else t=pick(P.sfGood);if(g.bot){const N=oppName(g);t=t.replace(/Stockfish/g,N).replace(/der Engine/g,'von '+N).replace(/[Dd]ie (Maschine|Engine)/g,N)}}
  if(h.m.castle&&k!=='blunder'&&k!=='mistake')t=pick(P.castle);
  else if(me&&i<10&&typ(pr.P.b[h.m.from])==='q'&&!['best','brilliant','book'].includes(k))t+=' '+P.earlyQ[0];
  const shown=[...th].filter(x=>THEME_LINE[x]&&x!=='mate');
  if(shown.length&&(store.persona==='tac'||k==='brilliant'||k==='best'))t=THEME_LINE[shown[0]]+' '+t;
  if(h.san.endsWith('+')&&k!=='blunder')t+=' Schach!';
  say(moveLabel(i)+(me?'':' ('+oppName()+')')+' · '+fmtEval(h.an.cp)+(CLS[k].s?' · '+CLS[k].n:''),t.trim());
}
function moveLabel(i){const pr=G.hist[i-1].P;return pr.full+(pr.turn==='w'?'. ':'… ')+G.hist[i].san}
function say(mv,txt){if(!G)return;G.talk.unshift({mv,txt});G.talk=G.talk.slice(0,3);renderTalk()}
function renderTalk(){const P=persona();$('gmAva').innerHTML=avatar(store.persona);$('gmName').textContent=P.name;$('gmNote').textContent=P.note;
  $('talk').innerHTML=(G?G.talk:[]).map(c=>'<p>'+(c.mv?'<span class="mv">'+esc(c.mv)+'</span>':'')+esc(c.txt)+'</p>').join('')}

/* ---------- Brett ---------- */
const board=$('board');
function boardState(){
  if(ctx==='puzzle')return Pz.boardState();
  if(ctx==='explore'||ctx==='practice')return Ex.boardState();
  if(preview){const k=preview.idx;return {P:preview.Ps[k],last:k?preview.ms[k-1]:null,interactive:false,arrows:[]}}
  const h=G.hist[view],P=h.P,live=!G.review&&!over&&view===endIdx();
  const interactive=live&&P.turn===G.me&&!Eng.thinking&&Eng.ready;
  const arrows=[];
  if(store.arrows&&h.an&&h.an.best&&(!live||over||G.review)){const m=legal(P).find(x=>uci(x)===h.an.best);if(m)arrows.push({from:m.from,to:m.castle?m.kTo:m.to,c:'rgba(31,140,90,.8)'})}
  const premovable=live&&store.premove&&P.turn!==G.me&&!preview;
  return {P,last:h.m,interactive,premovable,me:G.me,arrows,onMove:m=>play(m)};
}
let lastBS=null;
function renderBoard(){
  if(!G)return;const S=boardState();lastBS=S;const P=S.P;
  const myc=myColor(S);if(sel>=0&&(!P.b[sel]||col(P.b[sel])!==myc))sel=-1;
  const targets=sel>=0?targetsOf(S,sel):[],pm=ctx==='game'&&!preview?premove:null;
  const sk=ctx+key(P);if(sk!==shapesKey){shapesKey=sk;userShapes=[]}
  const chk=inCheck(P,P.turn)?kingSq(P.b,P.turn):-1,last=S.last;
  const glyph=store.pieces==='glyph',GL={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
  let h='';
  for(let i=0;i<64;i++){
    const r=flip?Math.floor(i/8):7-Math.floor(i/8),f=flip?7-i%8:i%8,s=r*8+f,p=P.b[s];
    const cls=['sq'];if((r+f)%2===0)cls.push('d');
    if(last&&(s===last.from||s===(last.castle?last.kTo:last.to)))cls.push('last');
    if(s===sel)cls.push('sel');if(s===chk)cls.push('chk');if(s===hintSq||(S.hint===s))cls.push('hint');
    if(pm&&(s===pm.from||s===pm.to))cls.push('pre');
    if(targets.includes(s))cls.push(p&&col(p)!==myc?'cap':'mv');
    let lab='';if(flip?r===7:r===0)lab+='<span class="co f">'+FILES[f]+'</span>';if(flip?f===7:f===0)lab+='<span class="co r">'+(r+1)+'</span>';
    h+='<button class="'+cls.join(' ')+'" data-s="'+s+'" aria-label="'+name(s)+(p?' '+(col(p)==='w'?'weiß ':'schwarz ')+VAL[typ(p)]:'')+'">'+(p?'<piece class="'+VAL[typ(p)]+' '+(col(p)==='w'?'white':'black')+'">'+(glyph?GL[typ(p)]:'')+'</piece>':'')+lab+'</button>';
  }
  board.querySelectorAll('.sq').forEach(x=>x.remove());
  board.insertAdjacentHTML('afterbegin',h);
  board.style.setProperty('--sqz',(board.clientWidth/8)+'px');
  $('evalbar').classList.toggle('flip',flip);
  drawArrows(S.arrows||[]);
  if(drag&&drag.el){const e=pieceEl(drag.s);if(e)e.classList.add('ghost')}
  if(animMove&&!skipAnim&&store.anim&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animate(animMove);
  animMove=null;skipAnim=false;
}
const sqPos=s=>{const f=s%8,r=Math.floor(s/8);return flip?{x:7-f,y:r}:{x:f,y:7-r}};
function animate(m){
  const z=board.clientWidth/8,pairs=m.castle?[[m.from,m.kTo],[m.to,m.rTo]]:[[m.from,m.to]];
  for(const[a,b]of pairs){const el=board.querySelector('.sq[data-s="'+b+'"] piece');if(!el)continue;
    const A=sqPos(a),B=sqPos(b);el.style.transition='none';el.style.transform='translate('+(A.x-B.x)*z+'px,'+(A.y-B.y)*z+'px)';el.style.zIndex=5;
    el.getBoundingClientRect();el.style.transition='transform .18s ease-out';el.style.transform='';setTimeout(()=>{el.style.zIndex=''},200)}
}
function drawArrows(list){
  const W=board.clientWidth,z=W/8,svg=$('arrows');svg.setAttribute('viewBox','0 0 '+W+' '+W);
  svg.innerHTML='<defs><marker id="ah" markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill="context-stroke"/></marker></defs>'+
  list.concat(userShapes).map(a=>{if(a.from===a.to){const A=sqPos(a.from);return '<circle cx="'+(A.x+.5)*z+'" cy="'+(A.y+.5)*z+'" r="'+z*.44+'" fill="none" stroke="'+a.c+'" stroke-width="'+z*.07+'"/>'}const A=sqPos(a.from),B=sqPos(a.to),x1=(A.x+.5)*z,y1=(A.y+.5)*z,x2=(B.x+.5)*z,y2=(B.y+.5)*z,d=Math.hypot(x2-x1,y2-y1)||1,s=z*.32;
    return '<line x1="'+x1+'" y1="'+y1+'" x2="'+(x2-(x2-x1)/d*s)+'" y2="'+(y2-(y2-y1)/d*s)+'" stroke="'+a.c+'" stroke-width="'+(z*.16)+'" stroke-linecap="round" marker-end="url(#ah)"/>'}).join('');
}
/* ---------- Eingabe: Klicken, Ziehen (Drag & Drop), Premoves, eigene Pfeile ---------- */
let drag=null,premove=null,userShapes=[],shapesKey='',rDraw=null,skipAnim=false;
function sqAt(x,y){const r=board.getBoundingClientRect(),z=r.width/8,fx=Math.floor((x-r.left)/z),fy=Math.floor((y-r.top)/z);
  if(fx<0||fx>7||fy<0||fy>7)return -1;return flip?fy*8+(7-fx):(7-fy)*8+fx}
// Premove-Ziele wie bei Lichess: Bewegungsgeometrie der Figur, ohne Rücksicht auf Blockaden
function preTargets(P,s){const p=P.b[s];if(!p)return[];const c=col(p),t=typ(p),f=s%8,r=s>>3,out=[];
  for(let q=0;q<64;q++){if(q===s)continue;const o=P.b[q];if(o&&col(o)===c)continue;
    const f2=q%8,r2=q>>3,dx=Math.abs(f2-f),dy=Math.abs(r2-r);let ok=false;
    if(t==='n')ok=dx*dy===2;else if(t==='b')ok=dx===dy;else if(t==='r')ok=!dx||!dy;else if(t==='q')ok=dx===dy||!dx||!dy;else if(t==='k')ok=dx<2&&dy<2;
    else{const d=c==='w'?1:-1;ok=dx<2&&(r2-r===d||(!dx&&r2-r===2*d&&r===(c==='w'?1:6)))}
    if(ok)out.push(q)}
  if(t==='k'){const home=c==='w'?0:7;if(r===home)for(const rf of P.cr[c]){const rs=home*8+rf,ks=home*8+(rf>f?6:2);if(!out.includes(rs))out.push(rs);if(ks!==s&&!out.includes(ks))out.push(ks)}}
  return out}
const myColor=S=>!S?null:S.interactive?S.P.turn:S.premovable?S.me:null;
function targetsOf(S,s){if(!S)return[];if(S.interactive)return legal(S.P).filter(m=>m.from===s).flatMap(m=>m.castle?[m.to,m.kTo]:[m.to]);if(S.premovable)return preTargets(S.P,s);return[]}
function findMove(L,from,to,promo){return L.find(x=>x.from===from&&x.to===to&&!x.castle&&(!x.promo||!promo||x.promo===promo))||L.find(x=>x.from===from&&x.to===to)||L.find(x=>x.from===from&&x.castle&&x.kTo===to)}
function attempt(from,to,dropped){const S=lastBS;if(!S)return;
  if(S.interactive){const P=S.P,L=legal(P),m=findMove(L,from,to);sel=-1;
    if(!m){renderBoard();return}
    if(dropped)skipAnim=true;
    if(m.promo){renderBoard();askPromo(L.filter(x=>x.from===from&&x.to===m.to),S.onMove,col(P.b[from]));return}
    S.onMove(m);return}
  if(S.premovable&&preTargets(S.P,from).includes(to)){const p=S.P.b[from];
    premove={from,to,promo:typ(p)==='p'&&(to>>3)%7===0?'q':null};sel=-1;renderBoard();return}
  sel=-1;renderBoard()}
function clearPremove(){if(premove){premove=null;renderBoard()}}
// wird nach jedem Zug von Stockfish aufgerufen
function runPremove(){const pm=premove;premove=null;if(!pm||ctx!=='game'||!G||G.review||over||preview)return;
  const P=cur();if(P.turn!==G.me||view!==endIdx())return;
  const m=findMove(legal(P),pm.from,pm.to,pm.promo||'q');
  if(m){skipAnim=false;play(m)}else{toast('Premove nicht möglich – verworfen');renderBoard()}}
function tap(s,fromPointer){const S=lastBS,c=myColor(S);if(!c){sel=-1;return 'none'}
  const p=S.P.b[s];
  if(sel>=0&&s!==sel&&targetsOf(S,sel).includes(s)){attempt(sel,s,false);return 'moved'}
  if(p&&col(p)===c){if(!fromPointer&&sel===s){sel=-1;renderBoard();return 'desel'}if(premove&&premove.from!==s)premove=null;sel=s;renderBoard();return 'sel'}
  sel=-1;premove=null;renderBoard();return 'none'}
function pieceEl(s){const b=board.querySelector('.sq[data-s="'+s+'"]');return b&&b.querySelector('piece')}
board.addEventListener('contextmenu',e=>e.preventDefault());
board.addEventListener('pointerdown',e=>{
  if($('promo').classList.contains('on'))return;
  const s=sqAt(e.clientX,e.clientY);if(s<0)return;
  if(e.button===2){rDraw={s,c:e.shiftKey?'r':e.altKey||e.ctrlKey?'b':'g'};if(premove||sel>=0){premove=null;sel=-1;renderBoard()}e.preventDefault();return}
  if(e.button!==0)return;
  if(userShapes.length){userShapes=[];drawArrows(lastBS&&lastBS.arrows||[])}
  const wasSel=sel===s,r=tap(s,true);
  if(r==='sel'){drag={s,x:e.clientX,y:e.clientY,el:null,wasSel,id:e.pointerId};try{board.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()}
});
board.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.el){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
    const src=pieceEl(drag.s);if(!src){drag=null;return}
    const z=board.clientWidth/8,w=document.createElement('div');w.className='cg-wrap dragpc';w.style.setProperty('--sqz',z+'px');w.style.width=w.style.height=z+'px';
    w.innerHTML=src.outerHTML;document.body.appendChild(w);drag.el=w;src.classList.add('ghost');board.classList.add('dragging')}
  const z=drag.el.offsetWidth;drag.el.style.transform='translate('+(e.clientX-z/2)+'px,'+(e.clientY-z/2)+'px)';
  const o=sqAt(e.clientX,e.clientY);if(o!==drag.over){board.querySelectorAll('.sq.over').forEach(x=>x.classList.remove('over'));
    drag.over=o;if(o>=0&&targetsOf(lastBS,drag.s).includes(o)){const b=board.querySelector('.sq[data-s="'+o+'"]');if(b)b.classList.add('over')}}
});
function endDrag(e,cancel){
  const d=drag;drag=null;board.classList.remove('dragging');
  if(d.el){d.el.remove();const to=cancel?-1:sqAt(e.clientX,e.clientY);
    if(to>=0&&to!==d.s&&targetsOf(lastBS,d.s).includes(to)){attempt(d.s,to,true);return}
    if(to>=0&&to!==d.s)sel=-1;renderBoard();return}
  if(d.wasSel){sel=-1;renderBoard()}
}
board.addEventListener('pointerup',e=>{
  if(e.button===2&&rDraw){const a=rDraw;rDraw=null;const b=sqAt(e.clientX,e.clientY);if(b<0)return;
    const C={g:'rgba(21,120,27,.8)',r:'rgba(200,40,30,.8)',b:'rgba(0,48,136,.8)'}[a.c];
    const i=userShapes.findIndex(x=>x.from===a.s&&x.to===b);if(i>=0)userShapes.splice(i,1);else userShapes.push({from:a.s,to:b,c:C,user:1});
    drawArrows(lastBS&&lastBS.arrows||[]);return}
  if(drag&&e.pointerId===drag.id)endDrag(e,false)});
board.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.id)endDrag(e,true)});
// Tastatur (Enter/Leertaste auf einem Feld) – Mausklicks laufen über pointerdown
board.addEventListener('click',e=>{if(e.detail!==0)return;const b=e.target.closest('.sq');if(b)tap(+b.dataset.s,false)});
function askPromo(ms,cb,c){
  $('promoBox').innerHTML=['queen','rook','bishop','knight'].map((t,i)=>'<button data-q="'+'qrbn'[i]+'" aria-label="'+t+'"><piece class="'+t+' '+(c==='w'?'white':'black')+'"></piece></button>').join('');
  $('promo').classList.add('on');pendingPromo={ms,cb};
}
$('promo').addEventListener('click',e=>{const b=e.target.closest('button');$('promo').classList.remove('on');const pp=pendingPromo;pendingPromo=null;
  if(b&&pp){const m=pp.ms.find(x=>x.promo===b.dataset.q);if(m){skipAnim=true;pp.cb(m)}}else{sel=-1;renderBoard()}});

/* ---------- Navigation ---------- */
function go(i){
  if(ctx==='explore'||ctx==='practice')return Ex.nav(i);
  if(ctx!=='game'||!G)return;
  if(preview){const n=Math.max(0,Math.min(preview.Ps.length-1,i==='+'?preview.idx+1:i==='-'?preview.idx-1:i==='0'?0:i==='e'?preview.Ps.length-1:i));
    if(n===preview.idx+1)animMove=preview.ms[preview.idx];preview.idx=n;sel=-1;render();return}
  const e=endIdx();let n=i==='+'?view+1:i==='-'?view-1:i==='0'?0:i==='e'?e:i;n=Math.max(0,Math.min(e,n));
  if(n===view+1)animMove=G.hist[n].m;view=n;sel=-1;
  const h=G.hist[view];if(h.an)setEval(h.an.cp);
  render();
}
function startPreview(base,pv){
  const Ps=[G.hist[base].P],ms=[];let Q=Ps[0];
  for(const u of pv){const m=legal(Q).find(x=>uci(x)===u);if(!m)break;ms.push(m);Q=make(Q,m);Ps.push(Q)}
  preview={base,Ps,ms,idx:0,sans:pvSan(G.hist[base].P,pv,pv.length)};view=base;sel=-1;
  toast('Variante: mit ▶ durchgehen, ⏭ bzw. „Zur Partie“ beendet');setCtxBar();render();
}
function endPreview(){preview=null;render()}
['navStart','navPrev','navNext','navEnd'].forEach((id,k)=>$(id).addEventListener('click',()=>{if(preview&&k===3){endPreview();return}go(['0','-','+','e'][k])}));
$('flipBtn').addEventListener('click',()=>{flip=!flip;render()});

/* ---------- Bewertungskurve ---------- */
function renderGraph(){
  const svg=$('graph'),W=svg.clientWidth,H=svg.clientHeight;if(!W||!G)return;
  const n=G.hist.length,pts=G.hist.map((h,i)=>({i,wp:h.an?winPct(h.an.cp):null}));
  const x=i=>n<2?W/2:6+i/(n-1)*(W-12),y=wp=>4+(1-wp/100)*(H-8);
  const known=pts.filter(p=>p.wp!=null);
  let s='<rect x="0" y="0" width="'+W+'" height="'+H+'" fill="#17201b" opacity=".9"/>';
  if(known.length>1){
    s+='<path d="M'+x(known[0].i)+','+H+' '+known.map(p=>'L'+x(p.i)+','+y(p.wp)).join(' ')+' L'+x(known[known.length-1].i)+','+H+' Z" fill="#e9f0eb"/>';
    s+='<path d="'+known.map((p,k)=>(k?'L':'M')+x(p.i)+','+y(p.wp)).join(' ')+'" fill="none" stroke="#40c074" stroke-width="1.5"/>';
  }
  s+='<line x1="0" x2="'+W+'" y1="'+y(50)+'" y2="'+y(50)+'" stroke="#40c074" stroke-dasharray="3 4" opacity=".7"/>';
  for(let i=1;i<n;i++){const c=G.hist[i].cls;if(c&&['blunder','mistake','inaccuracy','brilliant'].includes(c)&&pts[i].wp!=null)s+='<circle cx="'+x(i)+'" cy="'+y(pts[i].wp)+'" r="'+(c==='inaccuracy'?3.5:5)+'" fill="'+CLS[c].c+'" stroke="#fff" stroke-width="1.5"><title>'+esc(moveLabel(i)+' – '+CLS[c].n)+'</title></circle>'}
  if(ctx==='game')s+='<line x1="'+x(view)+'" x2="'+x(view)+'" y1="0" y2="'+H+'" stroke="'+getComputedStyle(document.body).getPropertyValue('--acc')+'" stroke-width="2"/>';
  if(known.length<2)s+='<text x="'+W/2+'" y="'+(H/2+5)+'" text-anchor="middle" fill="#9fb3a7" font-size="13">'+(n<2?'Bewertungsverlauf erscheint nach den ersten Zügen':'Stockfish analysiert …')+'</text>';
  svg.innerHTML=s;
}
$('graph').addEventListener('click',e=>{if(!G||ctx!=='game')return;const r=$('graph').getBoundingClientRect(),n=G.hist.length;if(n<2)return;preview=null;go(Math.round((e.clientX-r.left-6)/(r.width-12)*(n-1)))});
const graphRO=new ResizeObserver(()=>{renderGraph();if(G)renderBoard()});graphRO.observe($('graphFig'));

/* ---------- Spiel-Tab ---------- */
function renderMoves(){
  if(!G)return;const hs=G.hist.slice(1);
  if(!hs.length){$('moves').innerHTML='<p class="empty">Noch keine Züge.</p>';return}
  let o='<ol>';const sb=G.start.turn==='b',arr=sb?[null,...hs]:hs;
  for(let i=0;i<arr.length;i+=2){
    const cell=(x,j)=>{if(!x)return '<span>…</span>';const ply=sb?j:j+1,c=x.cls&&CLS[x.cls];
      return '<span class="m'+(ply===view&&ctx==='game'&&!preview?' cur':'')+'" data-ply="'+ply+'">'+esc(x.san)+(c&&c.s?'<sup style="color:'+c.c+'">'+c.s+'</sup>':'')+(x.mark?' ★':'')+(x.note?' ✎':'')+'</span>'};
    o+='<li><span class="n">'+(G.start.full+i/2)+'.</span>'+cell(arr[i],i)+(arr[i+1]!==undefined?cell(arr[i+1],i+1):'<span></span>')+'</li>'}
  $('moves').innerHTML=o+'</ol>';
  const box=$('moves'),c=box.querySelector('.cur');if(c){const r=c.getBoundingClientRect(),b=box.getBoundingClientRect();if(r.top<b.top||r.bottom>b.bottom)box.scrollTop+=r.top-b.top-b.height/2}else if(view===endIdx())box.scrollTop=1e6;
}
$('moves').addEventListener('click',e=>{const s=e.target.closest('[data-ply]');if(s){preview=null;if(ctx!=='game')setCtx('game');go(+s.dataset.ply)}});
function renderAnnot(){
  const el=$('annot');if(!G||view<1||ctx!=='game'||preview){el.innerHTML='';return}
  const h=G.hist[view];
  el.innerHTML='<label class="l" for="noteIn">Notiz zu '+esc(moveLabel(view))+'</label><textarea id="noteIn" rows="2" style="min-height:60px" placeholder="Eigene Anmerkung …">'+esc(h.note||'')+'</textarea>'+
   '<div class="row" style="margin-top:6px"><button class="b s" id="markBtn" aria-pressed="'+!!h.mark+'">'+(h.mark?'★ Lesezeichen entfernen':'☆ Als Lesezeichen merken')+'</button></div>';
}
$('annot').addEventListener('input',e=>{if(e.target.id==='noteIn'){G.hist[view].note=e.target.value.slice(0,500);clearTimeout(renderAnnot.t);renderAnnot.t=setTimeout(()=>{renderMoves();Arch.autosave()},500)}});
$('annot').addEventListener('click',e=>{if(e.target.id==='markBtn'){const h=G.hist[view];h.mark=!h.mark;renderAnnot();renderMoves();Arch.autosave();toast(h.mark?'Lesezeichen gesetzt':'Lesezeichen entfernt')}});
function renderGamePanel(){
  if(!G)return;const P=cur();
  let st;
  if(!Eng.ready&&!G.review)st='Stockfish wird geladen…';
  else if(G.review)st=over?over.t:'Partie ansehen';
  else if(over)st=over.t;else if(Eng.thinking||engWait)st=oppName()+' denkt…'+(premove?' · Premove gesetzt':'');else st=P.turn===G.me?'Du bist am Zug':'…';
  $('status').textContent=st;
  const parts=[];
  if(G.review)parts.push(G.white&&G.black?G.white+' – '+G.black:'Archivierte Partie');
  parts.push(G.mode==='c'?'klassisch':'Chess960 Nr. '+G.n+' ('+backRank(G.n).join('').toUpperCase()+')');
  if(G.opening)parts.push(G.opening.eco+' '+G.opening.name);
  if(!G.review&&!over&&inCheck(P,P.turn))parts.unshift('Schach!');
  if(!G.review)parts.push((G.bot?oppLabel():'Stufe '+G.level)+(G.tc?' · '+G.tc.label:''));
  $('sub').textContent=parts.join(' · ');
  $('undoBtn').disabled=G.review||G.hist.length<2;$('resignBtn').disabled=G.review||!!over||G.hist.length<2;
  renderTalk();renderMoves();renderAnnot();
}

/* ---------- Analyse-Tab ---------- */
function summaryText(g,R){
  const me=g.review?null:g.me,res=g.result;const out=[];
  const resTxt=res==='1-0'?'Weiß gewann':res==='0-1'?'Schwarz gewann':res==='1/2-1/2'?'Die Partie endete remis':'Die Partie läuft noch';
  out.push(resTxt+(g.opening?' – gespielt wurde '+g.opening.name+' ('+g.opening.eco+')':g.mode==='960'?' – Chess960, Startposition Nr. '+g.n:'')+'.');
  const f=v=>v==null?'–':v.toFixed(1).replace('.',',')+' %';
  if(me)out.push('Deine Genauigkeit: '+f(R.acc[me])+', '+oppName(g)+': '+f(R.acc[opp(me)])+'.');
  else out.push('Genauigkeit Weiß '+f(R.acc.w)+', Schwarz '+f(R.acc.b)+'.');
  const who=me||'w',c=R.cnt[who]||{},bad=(c.blunder||0)+(c.mistake||0);
  if(me){
    if(!bad&&!(c.inaccuracy))out.push('Keine Fehler – eine saubere Partie.');
    else out.push((c.blunder?c.blunder+' Patzer':'')+(c.blunder&&c.mistake?', ':'')+(c.mistake?c.mistake+' Fehler':'')+((c.blunder||c.mistake)&&c.inaccuracy?' und ':'')+(c.inaccuracy?c.inaccuracy+' Ungenauigkeiten':'')+'.');
    if(c.brilliant)out.push(c.brilliant+'× brillant gespielt!');
    const firstBad=R.rows.findIndex((r,k)=>r&&r.mover===me&&(r.cls==='blunder'||r.cls==='mistake'));
    if(firstBad>=0){const i=firstBad+1;out.push('Der erste größere Fehler kam mit '+moveLabel(i)+(i<=20?' – schon in der Eröffnung.':i<=60?' im Mittelspiel.':' im Endspiel.'))}
    if(R.crit.length){const k=R.crit.reduce((a,b)=>b.d>a.d?b:a);out.push('Wendepunkt: '+moveLabel(k.i)+' (Gewinnchance Weiß '+Math.round(k.c.wb)+' % → '+Math.round(k.c.wa)+' %).')}
    if((c.blunder||0)>=2)out.push('Tipp: Prüfe vor jedem Zug alle Schachs, Schläge und Drohungen – das Taktiktraining hilft dabei.');
    else if(firstBad>=0&&firstBad<20&&g.mode==='c')out.push('Tipp: Festige deine Eröffnung im Eröffnungs-Tab.');
    else if((c.inaccuracy||0)>=4)out.push('Tipp: Viele kleine Ungenauigkeiten – nimm dir mehr Zeit für einen Plan.');
  }
  return out.join(' ');
}
function renderAnalysis(){
  const el=$('anaBody');if(!G)return;
  const g=G,R=g.report||gameReport(g),n=g.hist.length-1,doneA=g.hist.filter(h=>h.an).length;
  if(n<1){el.innerHTML='<div class="sheet"><h2>Partieanalyse</h2><p class="empty">Spiele ein paar Züge – Stockfish analysiert jede Stellung automatisch mit. Archivierte und importierte Partien kannst du im Archiv öffnen.</p></div>';return}
  const f=v=>v==null?'–':v.toFixed(1).replace('.',',')+' %';
  const me=g.review?'w':g.me,them=opp(me),lab=c=>g.review?(c==='w'?(g.white||'Weiß'):(g.black||'Schwarz')):(c===g.me?'Du':oppName(g));
  let h='<div class="sheet"><h2>Partieanalyse</h2>';
  if(doneA<g.hist.length)h+='<p class="sub">Stockfish analysiert … '+doneA+' von '+g.hist.length+' Stellungen</p><div class="bar" style="margin-bottom:12px"><i style="width:'+(doneA/g.hist.length*100)+'%;background:var(--acc)"></i></div>';
  h+='<div class="kpis"><div class="kpi"><b>'+f(R.acc[me])+'</b><span>Genauigkeit '+esc(lab(me))+' ('+(me==='w'?'Weiß':'Schwarz')+')</span></div><div class="kpi"><b>'+f(R.acc[them])+'</b><span>Genauigkeit '+esc(lab(them))+'</span></div></div>';
  h+='<p>'+esc(summaryText(g,R))+'</p>';
  const order=['brilliant','best','excellent','good','book','inaccuracy','mistake','blunder'];
  h+='<table><thead><tr><th>Bewertung</th><th class="num">'+esc(lab('w'))+'</th><th class="num">'+esc(lab('b'))+'</th></tr></thead><tbody>'+
    order.map(k=>'<tr><td><span class="dot" style="background:'+CLS[k].c+'"></span>'+CLS[k].n+(CLS[k].s?' '+CLS[k].s:'')+'</td><td class="num">'+((R.cnt.w||{})[k]||0)+'</td><td class="num">'+((R.cnt.b||{})[k]||0)+'</td></tr>').join('')+'</tbody></table>';
  h+='<p class="empty" style="margin-top:6px">Genauigkeit und Einstufung nach der Gewinnchancen-Formel von Lichess; Stockfish-Tiefe 12.</p></div>';
  // aktueller Zug
  h+='<div class="sheet"><h2>Zug im Detail</h2>';
  if(view<1||ctx!=='game')h+='<p class="empty">Wähle einen Zug in der Zugliste, mit ◀ ▶ oder in der Bewertungskurve.</p>';
  else{const hh=g.hist[view],pr=g.hist[view-1],c=classify(g,view);
    h+='<p style="margin:0 0 6px"><b>'+esc(moveLabel(view))+'</b>'+(c?' – <span class="badge" style="background:'+CLS[c.cls].c+'">'+CLS[c.cls].n+'</span>':'')+(hh.an?' · '+fmtEval(hh.an.cp):'')+'</p>';
    if(c)h+='<p class="sub" style="margin:0 0 8px">Gewinnchance Weiß: '+Math.round(c.wb)+' % → '+Math.round(c.wa)+' %'+(c.loss>=1?' · Verlust '+c.loss.toFixed(1).replace('.',',')+' Punkte':'')+'</p>';
    const th=[...themesOf(pr.P,hh.m)].map(t=>THEME[t]);if(th.length)h+='<p style="margin:0 0 8px">Motiv: '+th.join(', ')+'</p>';
    if(pr.an&&pr.an.best&&pr.an.best!==uci(hh.m)){const line=pvSan(pr.P,pr.an.pv,10);
      h+='<h3>Besser war: '+esc(line[0]||'')+' ('+fmtEval(pr.an.cp)+')</h3><p class="line">'+lineHtml(pr.P,line)+'</p><button class="b s" data-prev="'+(view-1)+'">Variante auf dem Brett ansehen</button>'}
    if(hh.an&&hh.an.pv&&hh.an.pv.length){const line=pvSan(hh.P,hh.an.pv,10);h+='<h3>Engine-Fortsetzung nach dem Zug</h3><p class="line">'+lineHtml(hh.P,line)+'</p><button class="b s" data-prev="'+view+'" data-own="1">Fortsetzung ansehen</button>'}
  }
  h+='</div>';
  // kritische Momente
  h+='<div class="sheet"><h2>Kritische Momente</h2>';
  if(!R.crit.length)h+='<p class="empty">'+(doneA<g.hist.length?'Noch in Analyse …':'Keine großen Schwankungen – die Partie verlief gleichmäßig.')+'</p>';
  else h+='<div class="list">'+R.crit.map(k=>'<div class="item clk" data-ply="'+k.i+'"><span class="t">'+esc(moveLabel(k.i))+'</span> <span class="badge" style="background:'+CLS[k.c.cls].c+'">'+CLS[k.c.cls].n+'</span><div class="m2">Gewinnchance Weiß '+Math.round(k.c.wb)+' % → '+Math.round(k.c.wa)+' %</div></div>').join('')+'</div>';
  h+='</div>';
  // Fehlerliste
  const errs=[];for(let i=1;i<=n;i++){const c=R.rows[i-1];if(c&&['mistake','blunder','inaccuracy'].includes(c.cls)&&(g.review||c.mover===g.me))errs.push(i)}
  h+='<div class="sheet"><h2>'+(g.review?'Fehler und Ungenauigkeiten':'Deine Fehler')+'</h2>'+(errs.length?'<div class="list">'+errs.map(i=>{const pr=g.hist[i-1],b=pr.an&&pr.an.best?pvSan(pr.P,[pr.an.best],1)[0]:'';
    return '<div class="item clk" data-ply="'+i+'"><span class="t">'+esc(moveLabel(i))+'</span> <span class="badge" style="background:'+CLS[g.hist[i].cls].c+'">'+CLS[g.hist[i].cls].n+'</span>'+(b?'<div class="m2">Besser: '+esc(b)+'</div>':'')+'</div>'}).join('')+'</div>':'<p class="empty">'+(doneA<g.hist.length?'Noch in Analyse …':'Keine Fehler gefunden.')+'</p>')+'</div>';
  el.innerHTML=h;
}
function lineHtml(P,line){let Q=P,o='';line.forEach((s,k)=>{const num=Q.turn==='w'?Q.full+'. ':(k===0?Q.full+'… ':'');o+=num+'<span>'+esc(s)+'</span> ';const m=parseMove(Q,s);if(m)Q=make(Q,m)});return o}
$('anaBody').addEventListener('click',e=>{
  const p=e.target.closest('[data-prev]');if(p){const i=+p.dataset.prev,h=G.hist[i];if(h.an&&h.an.pv)startPreview(i,h.an.pv);return}
  const s=e.target.closest('[data-ply]');if(s){preview=null;go(+s.dataset.ply)}});

/* ---------- Tabs, Kontext, Rendering ---------- */
function setTab(t,noScroll){const was=store.tab;store.tab=t;save();document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t?b.dataset.t===t:MORE_TABS.includes(t)));
  if(!noScroll&&typeof mobile!=='undefined'&&mobile.matches&&was!==t){requestAnimationFrame(()=>{if(['game','train','open'].includes(t))scrollTo({top:0,behavior:'smooth'});else $('tab-'+t).scrollIntoView({behavior:'smooth',block:'start'})})}
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.id==='tab-'+t));renderPanels()}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(b)setTab(b.dataset.t)});
function setCtx(c){ctx=c;sel=-1;hintSq=-1;if(c!=='game')preview=null;setCtxBar();render()}
function setCtxBar(){const on=ctx!=='game'||!!preview;$('ctxbar').classList.toggle('on',on);
  $('ctxTxt').textContent=preview?'Variante ansehen – Zug '+preview.idx+' von '+(preview.Ps.length-1)+(preview.sans.length?': '+preview.sans.slice(0,preview.idx).slice(-3).join(' '):''):ctx==='puzzle'?'Taktiktraining':ctx==='explore'?'Eröffnungs-Explorer':ctx==='practice'?'Repertoire-Training':''}
$('ctxBack').addEventListener('click',()=>{if(preview){endPreview();setCtxBar();return}setCtx('game');setTab('game')});
function renderPanels(){
  const t=store.tab;
  if(t==='game')renderGamePanel();else if(t==='analysis')renderAnalysis();else if(t==='coach')Co.render();else if(t==='train')Pz.render();
  else if(t==='open')Ex.render();else if(t==='arch')Arch.render();else if(t==='stats')St.render();else if(t==='set')Set_.render();
}
function render(){
  if(!G)return;
  if(G.mode==='c'&&Book.raw){const o=Book.identify(G.hist);if(o)G.opening=o}
  renderBoard();renderPlayers();renderPanels();renderGraph();setCtxBar();
  const S=lastBS;
  if(ctx==='game'){$('navPos').textContent=preview?'Variante '+preview.idx+'/'+(preview.Ps.length-1):(view===0?'Startstellung':'Zug '+view+' von '+endIdx())+(view<endIdx()&&!G.review?' · Ansicht':'')}
  else $('navPos').textContent='';
}

/* ---------- Tastatur ---------- */
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea,select')||e.metaKey||e.ctrlKey||e.altKey)return;
  if($('modal').classList.contains('on')){if(e.key==='Escape')closeModal();return}
  if($('newDlg').classList.contains('on')){if(e.key==='Escape')closeNew();return}
  if(document.body.classList.contains('four')){if(e.key==='n')openNew();else if(e.key==='?')$('f4rules').click();return}
  const k=e.key;
  if(k==='ArrowLeft'){go('-');e.preventDefault()}else if(k==='ArrowRight'){go('+');e.preventDefault()}
  else if(k==='Home'){go('0');e.preventDefault()}else if(k==='End'){if(preview)endPreview();else go('e');e.preventDefault()}
  else if(k==='f')$('flipBtn').click();else if(k==='n')openNew();else if(k==='u'&&ctx==='game')undo();
  else if(k==='h'&&ctx==='puzzle')Pz.hint();else if(k==='Escape'){sel=-1;premove=null;userShapes=[];if(preview)endPreview();else renderBoard()}
  else if(k==='?')showKeys();
  else if(/^[1-8]$/.test(k))setTab(['game','analysis','coach','train','open','arch','stats','set'][+k-1]);
});
const KEYS=[['N','Fenster „Neue Partie“'],['← / →','Zug zurück / vor ansehen'],['Pos1 / Ende','Zum Anfang / zum aktuellen Zug'],['F','Brett drehen'],['U','Zug zurücknehmen'],['H','Tipp (Taktiktraining)'],['Esc','Auswahl oder Variante beenden'],['1 – 8','Register wechseln'],['?','Diese Übersicht'],['Ziehen oder Klicken','Figur ziehen – per Drag & Drop oder Feld für Feld'],['Ziehen, während Stockfish denkt','Premove: Zug wird sofort nach der Antwort ausgeführt'],['Rechtsklick ziehen','Eigene Pfeile und Kreise (Umschalt: rot, Alt: blau)'],['Rechtsklick / Esc','Premove und Auswahl löschen']];
function showKeys(){modal('<h2>Tastenkürzel</h2><table><tbody>'+KEYS.map(k=>'<tr><td><kbd>'+k[0]+'</kbd></td><td>'+k[1]+'</td></tr>').join('')+'</tbody></table><div class="row" style="margin-top:12px"><button class="b" data-act="close">Schließen</button></div>',()=>closeModal())}

/* ---------- Partie-Einstellungen ---------- */
function syncControls(){
  document.querySelectorAll('#oppSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.o===store.opp));
  const four=store.players==4;$('fourSetup').hidden=!four;$('setupBox').hidden=four;
  document.querySelectorAll('#playersSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==String(store.players||2)));
  const seats=Object.assign({r:'h',b:'c',y:'c',g:'c'},store.f4seats||{});document.querySelectorAll('#f4seats [data-seat]').forEach(g=>g.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===seats[g.dataset.seat])));
  document.querySelectorAll('#f4teamSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===(store.f4teams||'f')));
  document.querySelectorAll('#f4lvlSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(store.f4level||2)));
  const bot=BOTS[store.opp];$('lvlWrap').style.display=bot?'none':'';$('botNote').textContent=bot?bot.note:'';
  $('lvl').value=store.level;$('lvlTxt').textContent=store.level+' · '+LEVELS[store.level-1].n;
  document.querySelectorAll('#modeSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===store.mode));
  $('posWrap').style.display=store.mode==='c'?'none':'';
  document.querySelectorAll('#colorSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===store.color));
  document.querySelectorAll('#tcSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tc===store.tc));
}
function applyLook(){document.body.dataset.board=store.board;document.body.dataset.pieces=store.pieces;
  document.body.classList.toggle('nocoords',!store.coords);document.body.classList.toggle('nodots',!store.dots);document.body.classList.toggle('noeval',!store.evalbar)}
$('lvl').addEventListener('input',e=>{store.level=+e.target.value;save();syncControls()});
const segSet=(id,attr,key)=>$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;store[key]=b.dataset[attr];save();syncControls()});
segSet('modeSeg','m','mode');segSet('oppSeg','o','opp');segSet('tcSeg','tc','tc');segSet('colorSeg','c','color');
/* ---------- Fenster „Neue Partie“ ---------- */
function openNew(){syncControls();$('newDlg').classList.add('on');const b=$('startBtn');setTimeout(()=>b.focus(),30)}
function closeNew(){$('newDlg').classList.remove('on')}
function startNew(){closeNew();if(store.players==4){document.body.classList.add('four');store.view4=1;save();F4.newGame(F4.opts());scrollTo({top:0});return}
  if(document.body.classList.contains('four'))F4.close();setCtx('game');setTab('game');newGame()}
// 4-Spieler-Einstellungen im Fenster „Neue Partie“
$('f4seats').innerHTML=F4.ORDER.map(c=>'<div class="f4seat"><span class="f4dot" style="--pc:'+F4.HEX[c]+'"></span><b>'+F4.NAME[c]+'</b><div class="seg" data-seat="'+c+'" role="group" aria-label="Platz '+F4.NAME[c]+'"><button data-v="h">Mensch</button><button data-v="c">Computer ('+F4.BOTS[c].name+')</button></div></div>').join('');
$('f4seats').addEventListener('click',e=>{const b=e.target.closest('button'),g=e.target.closest('[data-seat]');if(!b||!g)return;store.f4seats=Object.assign({r:'h',b:'c',y:'c',g:'c'},store.f4seats||{});store.f4seats[g.dataset.seat]=b.dataset.v;save();syncControls()});
segSet('playersSeg','v','players');segSet('f4teamSeg','v','f4teams');segSet('f4lvlSeg','v','f4level');
$('newBtn').addEventListener('click',openNew);
$('newBtnTop').addEventListener('click',openNew);
$('startBtn').addEventListener('click',startNew);
$('newClose').addEventListener('click',closeNew);
$('newDlg').addEventListener('click',e=>{if(e.target.id==='newDlg')closeNew()});
$('helpBtn').addEventListener('click',showKeys);
$('diceBtn').addEventListener('click',()=>{$('posIn').value=Math.floor(Math.random()*960);posEdited=true});
$('posIn').addEventListener('input',()=>{posEdited=true});
$('posIn').addEventListener('keydown',e=>{if(e.key==='Enter'){posEdited=true;startNew()}});
/* ---------- Tab-Leiste: Symbole, „Mehr“-Menü auf dem Handy ---------- */
const TAB_ICONS={game:'<path d="M12 3.5a2.8 2.8 0 0 1 1.9 4.9c1.3.8 2.1 2 2.1 3.6H8c0-1.6.8-2.8 2.1-3.6A2.8 2.8 0 0 1 12 3.5zM9 12l-1 6h8l-1-6M6 20.5h12"/>',
  analysis:'<path d="M4 4v16h16M7 15l4-5 3 3 5-7"/>',coach:'<path d="M4 5h16v11H10l-5 4v-4H4z"/>',train:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  open:'<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5zM4 19.5A1.5 1.5 0 0 0 5.5 21H20"/>',arch:'<path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4"/>',
  stats:'<path d="M5 20V11M12 20V4M19 20v-7"/>',set:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  more:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'};
const ico=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+TAB_ICONS[k]+'</svg>';
const MORE_TABS=['open','arch','stats','set'];
document.querySelectorAll('#tabs button').forEach(b=>{const k=b.dataset.t||'more';b.innerHTML=ico(k)+'<span>'+b.textContent+'</span>'});
$('morePop').innerHTML=MORE_TABS.map(t=>{const b=document.querySelector('#tabs [data-t="'+t+'"]');return '<button role="menuitem" data-t="'+t+'">'+ico(t)+'<span>'+b.textContent+'</span></button>'}).join('');
$('moreBtn').addEventListener('click',e=>{e.stopPropagation();const on=!$('morePop').classList.contains('on');$('morePop').classList.toggle('on',on);$('moreBtn').setAttribute('aria-expanded',on)});
$('morePop').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){$('morePop').classList.remove('on');setTab(b.dataset.t)}});
document.addEventListener('click',e=>{if(!e.target.closest('#morePop,#moreBtn'))$('morePop').classList.remove('on')});
const mobile=matchMedia('(max-width: 960px)');
function paintAvatars(root){(root||document).querySelectorAll('[data-av]').forEach(e=>{if(!e.firstChild)e.innerHTML=avatar(e.dataset.av)})}
paintAvatars();
$('undoBtn').addEventListener('click',undo);
$('resignBtn').addEventListener('click',()=>modal('<h2>Aufgeben?</h2><p>Die Partie wird als Niederlage gespeichert.</p><div class="row"><button class="b p" data-act="yes">Aufgeben</button><button class="b" data-act="no">Weiterspielen</button></div>',a=>{closeModal();if(a==='yes')resign()}));
