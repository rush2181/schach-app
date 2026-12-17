/* ---------- Archiv, PGN, Statistik, Training, Eröffnungen, Coach, Optionen ---------- */
async function exportText(fn,text){
  let d=null;
  try{if(window.claude&&claude.use)d=await Promise.race([claude.use('downloads'),new Promise(r=>setTimeout(()=>r(null),2500))])}catch(e){d=null}
  if(!d&&!window.claude){try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('Datei „'+fn+'“ gespeichert');return}catch(e){}}
  if(d){try{await d.save({filename:fn,data:text});toast('Datei „'+fn+'“ angeboten');return}catch(e){if(e&&/cancel|declin|abort/i.test(String(e.code||e.message)))return}}
  modal('<h2>'+esc(fn)+'</h2><p class="empty">Herunterladen ist hier nicht möglich – kopiere den Text.</p><textarea id="expTxt" rows="12" readonly>'+esc(text)+'</textarea><div class="row" style="margin-top:10px"><button class="b p" data-act="copy">Kopieren</button><button class="b" data-act="close">Schließen</button></div>',
    async a=>{if(a==='copy'){try{await navigator.clipboard.writeText(text);toast('Kopiert')}catch(e){$('expTxt').select();toast('Bitte manuell kopieren')}}else closeModal()});
}
const resLabel=(r,me)=>{if(!r||r==='*')return {t:'offen',c:'#8a7b6a',k:'open'};if(r==='1/2-1/2')return {t:'Remis',c:'#7d7468',k:'draw'};
  if(!me)return {t:r,c:'#5a4a3a',k:'n'};const win=(r==='1-0'&&me==='w')||(r==='0-1'&&me==='b');return win?{t:'Sieg',c:'#3f7d32',k:'win'}:{t:'Niederlage',c:'#9e2229',k:'loss'}};
const fmtDate=t=>new Date(t).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});

/* ---------- Archiv ---------- */
const Arch={K:'chess.games',sel:new Set(),q:'',fr:'all',fm:'all',cmp:false,
  all(){return LS.get(this.K,[])},
  put(l){return LS.set(this.K,l)},
  rec(g){const R=g.report||gameReport(g);
    const notes={},marks=[];g.hist.forEach((h,i)=>{if(h.note)notes[i]=h.note;if(h.mark)marks.push(i)});
    return {id:g.id,created:g.created,updated:Date.now(),mode:g.mode,n:g.n,me:g.imported?null:g.me,level:g.level,bot:g.bot||null,persona:g.persona,startFen:g.startFen,
      moves:g.hist.slice(1).map(h=>uci(h.m)),result:g.result||'*',term:over&&G===g?over.t:(g.term||''),opening:g.opening?{eco:g.opening.eco,name:g.opening.name}:null,
      acc:R.acc,cnt:R.cnt,an:g.hist.map(h=>h.an?[h.an.cp,h.an.best||'',(h.an.pv||[]).slice(0,8).join(' ')]:0),cls:g.hist.map(h=>h.cls||''),
      notes,marks,white:g.white||null,black:g.black||null,imported:!!g.imported,event:g.event||null}},
  autosave(){clearTimeout(this.t);this.t=setTimeout(()=>{if(!G||G.hist.length<2)return;const l=this.all(),r=this.rec(G),i=l.findIndex(x=>x.id===r.id);
    if(i>=0)l[i]=r;else l.unshift(r);if(l.length>300)l.length=300;this.put(l);if(store.tab==='arch')this.render()},400)},
  gameFrom(r,live){
    const P0=parseFEN(r.startFen);
    const g={id:r.id,created:r.created,n:r.n,mode:r.mode,me:r.me||'w',level:r.level||4,bot:r.bot||null,persona:r.persona,start:P0,startFen:r.startFen,hist:[{P:P0,san:null,m:null}],
      reps:{[key(P0)]:1},talk:[],result:r.result||'*',review:!live,white:r.white,black:r.black,imported:r.imported,event:r.event,term:r.term};
    let P=P0;for(const u of r.moves){const L=legal(P),m=L.find(x=>uci(x)===u);if(!m)break;const s=san(P,m,L);P=make(P,m);g.hist.push({P,san:s,m});g.reps[key(P)]=(g.reps[key(P)]||0)+1}
    g.hist.forEach((h,i)=>{const a=r.an&&r.an[i];if(a)h.an={cp:a[0],best:a[1]||null,pv:a[2]?a[2].split(' '):[]};if(r.cls&&r.cls[i])h.cls=r.cls[i];if(r.notes&&r.notes[i])h.note=r.notes[i];if(r.marks&&r.marks.includes(i))h.mark=true});
    return g},
  open(id,live,ply){const r=this.all().find(x=>x.id===id);if(!r)return;
    Eng.cancel();Ana.cancel('game');G=this.gameFrom(r,live);over=null;checkOver();preview=null;
    view=ply!=null?Math.min(ply,G.hist.length-1):(live?G.hist.length-1:0);ctx='game';flip=G.me==='b'&&!G.imported;
    G.talk=[];if(live)say(null,'Partie fortgesetzt.');
    G.report=gameReport(G);queueAnalysis();Eng.newGame();setTab(live?'game':'analysis');render();if(live)maybeEngine()},
  del(id){this.put(this.all().filter(x=>x.id!==id));this.sel.delete(id);this.render();toast('Partie gelöscht')},
  render(){
    const el=$('archBody'),all=this.all(),q=this.q.toLowerCase();
    const list=all.filter(r=>{const L=resLabel(r.result,r.me);
      if(this.fr!=='all'&&L.k!==this.fr)return false;if(this.fm!=='all'&&r.mode!==this.fm)return false;
      if(q){const s=[r.opening&&r.opening.name,r.opening&&r.opening.eco,r.white,r.black,r.event,fmtDate(r.created),...Object.values(r.notes||{})].join(' ').toLowerCase();if(!s.includes(q))return false}return true});
    let h='';
    if(this.cmp&&this.sel.size>=2)h+=this.compareHtml(all.filter(r=>this.sel.has(r.id)));
    h+='<div class="sheet"><h2>Partiearchiv</h2><p class="sub">'+all.length+' gespeicherte Partien · automatisch im Browser gespeichert</p>'+
      '<div class="row"><button class="b s" id="pgnImp">PGN importieren</button><button class="b s" id="pgnExpAll"'+(all.length?'':' disabled')+'>Alle als PGN</button><button class="b s" id="cmpBtn"'+(this.sel.size>=2?'':' disabled')+'>Vergleichen ('+this.sel.size+')</button></div>'+
      '<input type="search" id="archQ" placeholder="Suchen: Eröffnung, ECO, Spieler, Notiz, Datum" value="'+esc(this.q)+'" style="margin-bottom:8px">'+
      '<div class="row"><select id="archFr" aria-label="Ergebnis"><option value="all">Alle Ergebnisse</option><option value="win">Siege</option><option value="loss">Niederlagen</option><option value="draw">Remis</option><option value="open">Offen</option><option value="n">Importiert</option></select>'+
      '<select id="archFm" aria-label="Variante"><option value="all">Alle Varianten</option><option value="c">Klassisch</option><option value="960">Chess960</option></select></div>';
    if(!list.length)h+='<p class="empty">'+(all.length?'Keine Partie passt zum Filter.':'Noch keine Partien. Jede Partie gegen Stockfish wird hier automatisch gespeichert.')+'</p>';
    else h+='<div class="list">'+list.slice(0,80).map(r=>{const L=resLabel(r.result,r.me),meAcc=r.me&&r.acc?r.acc[r.me]:null;
      const title=r.imported?(r.white||'?')+' – '+(r.black||'?'):'Du ('+(r.me==='w'?'Weiß':'Schwarz')+') gegen '+(r.bot?oppLabel(r):'Stockfish · Stufe '+r.level);
      return '<div class="item"><div class="row" style="margin:0;justify-content:space-between;flex-wrap:nowrap"><span class="t">'+esc(title)+'</span><input type="checkbox" data-cmp="'+esc(r.id)+'" aria-label="Zum Vergleich auswählen"'+(this.sel.has(r.id)?' checked':'')+'></div>'+
        '<div class="m2"><span class="badge" style="background:'+L.c+'">'+esc(L.t)+'</span> '+fmtDate(r.created)+' · '+(r.mode==='960'?'Chess960 Nr. '+r.n:esc(r.opening?r.opening.eco+' '+r.opening.name:'klassisch'))+' · '+Math.ceil(r.moves.length/2)+' Züge'+(meAcc!=null?' · Genauigkeit '+meAcc.toFixed(1).replace('.',',')+' %':'')+((r.marks||[]).length?' · ★ '+r.marks.length:'')+'</div>'+
        '<div class="row"><button class="b s" data-open="'+esc(r.id)+'">Ansehen</button>'+(r.result==='*'&&!r.imported?'<button class="b s" data-resume="'+esc(r.id)+'">Fortsetzen</button>':'')+'<button class="b s" data-pgn="'+esc(r.id)+'">PGN</button><button class="b s" data-del="'+esc(r.id)+'">Löschen</button></div></div>'}).join('')+'</div>'+(list.length>80?'<p class="empty">Die ersten 80 von '+list.length+' Treffern.</p>':'');
    h+='</div>';
    const bm=[];all.forEach(r=>(r.marks||[]).forEach(i=>bm.push({r,i})));
    h+='<div class="sheet"><h2>Lesezeichen</h2>'+(bm.length?'<div class="list">'+bm.slice(0,40).map(({r,i})=>'<div class="item clk" data-bm="'+esc(r.id)+'" data-i="'+i+'"><span class="t">'+fmtDate(r.created)+' · Halbzug '+i+'</span><div class="m2">'+esc((r.notes&&r.notes[i])||(r.opening?r.opening.name:'Partie'))+'</div></div>').join('')+'</div>':'<p class="empty">Markiere wichtige Stellungen im Spiel-Tab mit ☆ – sie erscheinen hier.</p>')+'</div>';
    el.innerHTML=h;$('archFr').value=this.fr;$('archFm').value=this.fm;
  },
  compareHtml(rs){
    const cols=['#9e2229','#1f7a8c','#c28a1c','#5b8a3c'];rs=rs.slice(0,4);
    let h='<div class="sheet"><h2>Partien im Vergleich</h2><div class="fig tall"><svg id="cmpSvg"></svg></div><div class="scroll"><table><thead><tr><th></th>'+rs.map((r,k)=>'<th><span class="dot" style="background:'+cols[k]+'"></span>'+fmtDate(r.created)+'</th>').join('')+'</tr></thead><tbody>';
    const row=(n,f)=>'<tr><td>'+n+'</td>'+rs.map(r=>'<td>'+f(r)+'</td>').join('')+'</tr>';
    const me=r=>r.me||'w';
    h+=row('Ergebnis',r=>esc(resLabel(r.result,r.me).t))+row('Eröffnung',r=>esc(r.mode==='960'?'Chess960 Nr. '+r.n:r.opening?r.opening.eco+' '+r.opening.name:'–'))+row('Züge',r=>Math.ceil(r.moves.length/2))+
      row('Genauigkeit',r=>r.acc&&r.acc[me(r)]!=null?r.acc[me(r)].toFixed(1).replace('.',',')+' %':'–')+row('Patzer / Fehler / Ungenau',r=>{const c=(r.cnt||{})[me(r)]||{};return (c.blunder||0)+' / '+(c.mistake||0)+' / '+(c.inaccuracy||0)})+row('Stufe',r=>r.imported?'–':r.level);
    h+='</tbody></table></div><p class="empty">Kurve: Gewinnchance aus Sicht der eigenen Farbe. Bei importierten Partien: Sicht von Weiß.</p><button class="b s" id="cmpClose">Vergleich schließen</button></div>';
    setTimeout(()=>{const s=$('cmpSvg');if(!s)return;const W=s.clientWidth,H=s.clientHeight;let o='<line x1="0" x2="'+W+'" y1="'+H/2+'" y2="'+H/2+'" stroke="currentColor" opacity=".25" stroke-dasharray="3 4"/>';
      const mx=Math.max(...rs.map(r=>r.an.length));
      rs.forEach((r,k)=>{const pts=r.an.map((a,i)=>a?[i,winPct(a[0])]:null).filter(Boolean);if(pts.length<2)return;const sg=me(r)==='b';
        o+='<path d="'+pts.map((p,j)=>(j?'L':'M')+(6+p[0]/(mx-1||1)*(W-12))+','+(4+(1-(sg?100-p[1]:p[1])/100)*(H-8))).join(' ')+'" fill="none" stroke="'+cols[k]+'" stroke-width="2"/>'});
      s.innerHTML=o},0);
    return h},
  toPGN(r){
    const d=new Date(r.created),ds=d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0');
    const W=r.imported?(r.white||'?'):(r.me==='w'?'Du':oppLabel(r)),B=r.imported?(r.black||'?'):(r.me==='b'?'Du':oppLabel(r));
    const std=fen(startPos(518));
    let h='[Event "'+(r.event||'Partie gegen '+(r.bot?oppName(r):'Stockfish')).replace(/"/g,"'")+'"]\n[Site "Schach gegen Stockfish"]\n[Date "'+ds+'"]\n[Round "-"]\n[White "'+W.replace(/"/g,"'")+'"]\n[Black "'+B.replace(/"/g,"'")+'"]\n[Result "'+r.result+'"]\n';
    if(r.mode==='960')h+='[Variant "Chess960"]\n';
    if(r.startFen!==std)h+='[SetUp "1"]\n[FEN "'+(r.mode==='960'?r.startFen:fenStd(parseFEN(r.startFen)))+'"]\n';
    if(r.opening)h+='[ECO "'+r.opening.eco+'"]\n[Opening "'+r.opening.name.replace(/"/g,"'")+'"]\n';
    if(r.term)h+='[Termination "'+r.term.replace(/"/g,"'")+'"]\n';
    const g=this.gameFrom(r,false);let mt='',len=0;
    const add=t=>{if(len+t.length>78){mt+='\n';len=0}else if(len){mt+=' ';len++}mt+=t;len+=t.length};
    g.hist.slice(1).forEach((x,k)=>{const i=k+1,pr=g.hist[i-1].P;if(pr.turn==='w')add(pr.full+'.');else if(k===0)add(pr.full+'...');add(x.san+(x.cls&&NAG[x.cls]?' '+NAG[x.cls]:''));if(x.note)add('{'+x.note.replace(/[{}]/g,'')+'}')});
    add(r.result);return h+'\n'+mt+'\n';
  },
  parsePGN(text){
    const chunks=text.replace(/\r/g,'').split(/\n\s*\n(?=\s*\[)/).map(s=>s.trim()).filter(Boolean),out=[],errs=[];
    for(const ch of chunks){
      const hd={};ch.replace(/\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]/g,(m,k,v)=>{hd[k]=v;return ''});
      const body=ch.replace(/^\s*\[[^\]]*\]\s*$/gm,'');
      if(!body.trim()&&!Object.keys(hd).length)continue;
      try{
        const v=(hd.Variant||'').toLowerCase();if(v&&!/standard|chess960|fischer/.test(v))throw new Error('Variante „'+hd.Variant+'“ wird nicht unterstützt');
        const is960=/960|fischer/.test(v);const P0=hd.FEN?parseFEN(hd.FEN):startPos(518);
        let n=518;if(is960){const br=[...Array(8)].map((_,f)=>(P0.b[f]||'').toLowerCase()).join('');n=-1;for(let i=0;i<960;i++)if(backRank(i).join('')===br){n=i;break}}
        // Tokenizer
        const toks=[];let i=0,depth=0;const s=body;
        while(i<s.length){const c=s[i];
          if(c==='{'){const j=s.indexOf('}',i);const t=s.slice(i+1,j<0?s.length:j);if(!depth)toks.push({c:t.trim()});i=j<0?s.length:j+1;continue}
          if(c===';'){const j=s.indexOf('\n',i);i=j<0?s.length:j;continue}
          if(c==='('){depth++;i++;continue}if(c===')'){depth--;i++;continue}
          if(/\s/.test(c)){i++;continue}
          let j=i;while(j<s.length&&!/[\s{}();]/.test(s[j]))j++;const w=s.slice(i,j);i=j;if(depth)continue;
          if(/^\$\d+$/.test(w)||/^\d+\.+$/.test(w))continue;
          if(/^(1-0|0-1|1\/2-1\/2|\*)$/.test(w)){toks.push({r:w});continue}
          const w2=w.replace(/^\d+\.+/,'');if(w2)toks.push({m:w2})}
        let P=P0;const moves=[],notes={};let res=hd.Result||'*';
        for(const t of toks){if(t.r){res=t.r;continue}if(t.c!=null){if(moves.length&&t.c)notes[moves.length]=t.c.slice(0,500);continue}
          const m=parseMove(P,t.m);if(!m)throw new Error('Ungültiger Zug „'+t.m+'“ nach '+moves.length+' Halbzügen');moves.push(uci(m));P=make(P,m)}
        if(!moves.length)throw new Error('Keine Züge gefunden');
        const dt=hd.Date&&/^\d{4}\.\d{2}\.\d{2}$/.test(hd.Date)?new Date(hd.Date.replace(/\./g,'-')+'T12:00:00').getTime():Date.now();
        out.push({id:'i'+Date.now().toString(36)+Math.floor(Math.random()*1e6),created:isNaN(dt)?Date.now():dt,updated:Date.now(),mode:is960?'960':'c',n:is960?n:518,me:null,level:null,
          startFen:fen(P0),moves,result:/^(1-0|0-1|1\/2-1\/2|\*)$/.test(res)?res:'*',opening:null,acc:{w:null,b:null},cnt:{},an:[],cls:[],notes,marks:[],
          white:hd.White||'Weiß',black:hd.Black||'Schwarz',imported:true,event:hd.Event||null});
      }catch(e){errs.push((hd.White?hd.White+' – '+hd.Black+': ':'Partie '+(out.length+errs.length+1)+': ')+e.message)}
    }
    return {games:out,errs}},
  importDialog(){modal('<h2>PGN importieren</h2><p class="empty">Eine oder mehrere Partien im PGN-Format einfügen. Unterstützt: klassisches Schach und Chess960; Kommentare werden zu Notizen.</p><textarea id="pgnIn" rows="10" placeholder="[Event &quot;…&quot;]&#10;1. e4 e5 2. Nf3 Nc6 *"></textarea><p id="pgnErr" class="empty"></p><div class="row"><button class="b p" data-act="imp">Importieren</button><button class="b" data-act="close">Abbrechen</button></div>',
    a=>{if(a!=='imp')return closeModal();const {games,errs}=this.parsePGN($('pgnIn').value);
      if(games.length){const l=this.all();this.put(games.concat(l));}
      if(errs.length){$('pgnErr').innerHTML='<b>'+games.length+' importiert.</b> Probleme:<br>'+errs.slice(0,6).map(esc).join('<br>');if(games.length)this.render()}
      else{closeModal();toast(games.length+' Partie'+(games.length===1?'':'n')+' importiert');this.render();if(games.length===1)this.open(games[0].id,false)}})}
};
$('archBody').addEventListener('click',e=>{const t=e.target,A=Arch;
  if(t.id==='pgnImp')return A.importDialog();
  if(t.id==='pgnExpAll')return exportText('partien.pgn',A.all().map(r=>A.toPGN(r)).join('\n'));
  if(t.id==='cmpBtn'){A.cmp=true;A.render();return}if(t.id==='cmpClose'){A.cmp=false;A.render();return}
  const d=t.closest('[data-open],[data-resume],[data-pgn],[data-del],[data-bm]');if(!d)return;
  if(d.dataset.open)A.open(d.dataset.open,false);else if(d.dataset.resume)A.open(d.dataset.resume,true);
  else if(d.dataset.pgn){const r=A.all().find(x=>x.id===d.dataset.pgn);if(r)exportText('partie-'+fmtDate(r.created).replace(/\./g,'-')+'.pgn',A.toPGN(r))}
  else if(d.dataset.del)modal('<h2>Partie löschen?</h2><p>Das lässt sich nicht rückgängig machen.</p><div class="row"><button class="b p" data-act="y">Löschen</button><button class="b" data-act="n">Abbrechen</button></div>',a=>{closeModal();if(a==='y')A.del(d.dataset.del)});
  else if(d.dataset.bm)A.open(d.dataset.bm,false,+d.dataset.i)});
$('archBody').addEventListener('change',e=>{const t=e.target;if(t.dataset.cmp){if(t.checked)Arch.sel.add(t.dataset.cmp);else Arch.sel.delete(t.dataset.cmp);if(Arch.sel.size<2)Arch.cmp=false;Arch.render()}
  else if(t.id==='archFr'){Arch.fr=t.value;Arch.render()}else if(t.id==='archFm'){Arch.fm=t.value;Arch.render()}});
$('archBody').addEventListener('input',e=>{if(e.target.id==='archQ'){Arch.q=e.target.value;clearTimeout(Arch.qt);Arch.qt=setTimeout(()=>{const p=e.target.selectionStart;Arch.render();const i=$('archQ');i.focus();i.setSelectionRange(p,p)},250)}});

/* ---------- Statistik ---------- */
const St={cache:{},
  data(){return Arch.all().filter(r=>!r.imported&&r.me&&r.moves.length>1)},
  pts(r){const L=resLabel(r.result,r.me).k;return L==='win'?1:L==='draw'?.5:L==='loss'?0:null},
  missed(r){ // verpasste Motive in eigenen Fehlern
    if(this.cache[r.id+r.updated])return this.cache[r.id+r.updated];const out={},ph={o:0,m:0,e:0};
    try{const g=Arch.gameFrom(r,false);for(let i=1;i<g.hist.length;i++){const c=g.hist[i].cls;if(!(c==='mistake'||c==='blunder'))continue;const pr=g.hist[i-1];if(pr.P.turn!==r.me)continue;
      const mat=material(pr.P.b,'w')+material(pr.P.b,'b');ph[i<=20?'o':mat<=26?'e':'m']++;
      if(pr.an&&pr.an.best){const m=legal(pr.P).find(x=>uci(x)===pr.an.best);if(m)for(const t of themesOf(pr.P,m))out[t]=(out[t]||0)+1}}}catch(e){}
    return this.cache[r.id+r.updated]={themes:out,phase:ph}},
  profile(){
    const D=this.data(),fin=D.filter(r=>this.pts(r)!=null),s={games:D.length,finished:fin.length,win:0,draw:0,loss:0};
    fin.forEach(r=>{const p=this.pts(r);if(p===1)s.win++;else if(p===.5)s.draw++;else s.loss++});
    const grp=(f)=>{const m={};fin.forEach(r=>{const k=f(r);if(k==null)return;const e=m[k]||(m[k]={n:0,p:0,acc:[]});e.n++;e.p+=this.pts(r);if(r.acc&&r.acc[r.me]!=null)e.acc.push(r.acc[r.me])});return m};
    s.byColor=grp(r=>r.me==='w'?'Weiß':'Schwarz');s.byMode=grp(r=>r.mode==='960'?'Chess960':'Klassisch');s.byLevel=grp(r=>r.bot?oppLabel(r):'Stufe '+r.level);
    s.byOpening=grp(r=>r.mode==='c'&&r.opening?r.opening.eco+' '+r.opening.name:null);
    const th={},ph={o:0,m:0,e:0};D.slice(0,60).forEach(r=>{const x=this.missed(r);for(const k in x.themes)th[k]=(th[k]||0)+x.themes[k];for(const k in ph)ph[k]+=x.phase[k]});
    s.missedThemes=th;s.errorPhase=ph;
    const accs=D.filter(r=>r.acc&&r.acc[r.me]!=null).map(r=>({t:r.created,a:r.acc[r.me]})).sort((a,b)=>a.t-b.t);s.accTrend=accs.slice(-30);
    s.avgAcc=accs.length?accs.reduce((x,y)=>x+y.a,0)/accs.length:null;
    const pz=Pz.state();s.puzzle={rating:Math.round(pz.rating),solved:pz.hist.filter(x=>x.ok).length,tried:pz.hist.length,themes:pz.themes,hist:pz.rh};
    return s},
  insights(s){const out=[],pc=e=>e.n?e.p/e.n*100:0;
    const op=Object.entries(s.byOpening).filter(([k,e])=>e.n>=2).sort((a,b)=>pc(b[1])-pc(a[1]));
    if(op.length>=2){out.push('Stärkste Eröffnung: '+op[0][0]+' ('+Math.round(pc(op[0][1]))+' % Punkte).');out.push('Schwächste Eröffnung: '+op[op.length-1][0]+' ('+Math.round(pc(op[op.length-1][1]))+' %).')}
    const w=s.byColor['Weiß'],b=s.byColor['Schwarz'];if(w&&b&&w.n>=2&&b.n>=2&&Math.abs(pc(w)-pc(b))>=15)out.push('Mit '+(pc(w)>pc(b)?'Weiß':'Schwarz')+' holst du deutlich mehr Punkte ('+Math.round(Math.max(pc(w),pc(b)))+' % gegenüber '+Math.round(Math.min(pc(w),pc(b)))+' %).');
    const ph=s.errorPhase,tot=ph.o+ph.m+ph.e;if(tot>=3){const k=Object.entries(ph).sort((a,b)=>b[1]-a[1])[0][0];out.push('Die meisten Fehler machst du '+({o:'in der Eröffnung (bis Zug 10) – lerne deine Linien im Eröffnungs-Tab.',m:'im Mittelspiel – trainiere Taktik und prüfe Drohungen.',e:'im Endspiel – rechne Endspiele konkreter durch.'})[k])}
    const mt=Object.entries(s.missedThemes).sort((a,b)=>b[1]-a[1]);if(mt.length)out.push('Am häufigsten übersehen: '+THEME[mt[0][0]]+' ('+mt[0][1]+'×). Übe gezielt im Training mit dem Filter „'+THEME[mt[0][0]]+'“.');
    const pt=Object.entries(s.puzzle.themes||{}).filter(([k,v])=>v[1]>=3).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]);if(pt.length)out.push('Schwächstes Taktikmotiv im Training: '+(THEME[pt[0][0]]||pt[0][0])+' ('+Math.round(pt[0][1][0]/pt[0][1][1]*100)+' % gelöst).');
    if(s.accTrend.length>=6){const a=s.accTrend,h=Math.floor(a.length/2),m1=a.slice(0,h).reduce((x,y)=>x+y.a,0)/h,m2=a.slice(h).reduce((x,y)=>x+y.a,0)/(a.length-h);out.push('Genauigkeitstrend: '+(m2>=m1?'steigend':'fallend')+' ('+m1.toFixed(1).replace('.',',')+' % → '+m2.toFixed(1).replace('.',',')+' %).')}
    if(!out.length)out.push('Spiele ein paar Partien bis zum Ende und löse Aufgaben – dann erscheinen hier persönliche Hinweise.');
    return out},
  render(){
    const s=this.profile(),el=$('statsBody'),pc=e=>e.n?Math.round(e.p/e.n*100)+' %':'–',av=a=>a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1).replace('.',',')+' %':'–';
    const tbl=(title,m,lim)=>{const rows=Object.entries(m).sort((a,b)=>b[1].n-a[1].n).slice(0,lim||10);return '<h3>'+title+'</h3>'+(rows.length?'<table class="stack"><thead><tr><th>'+title.split(' ')[1]+'</th><th class="num">Partien</th><th class="num">Punkte</th><th class="num">Ø Genauigkeit</th></tr></thead><tbody>'+rows.map(([k,e])=>'<tr><td>'+esc(k)+'</td><td class="num">'+e.n+'</td><td class="num">'+pc(e)+'</td><td class="num">'+av(e.acc)+'</td></tr>').join('')+'</tbody></table>':'<p class="empty">Noch keine Daten.</p>')};
    const T=s.win+s.draw+s.loss;
    let h='<div class="sheet"><h2>Deine Statistik</h2><div class="kpis"><div class="kpi"><b>'+s.games+'</b><span>Partien</span></div><div class="kpi"><b>'+(T?Math.round((s.win+s.draw/2)/T*100)+' %':'–')+'</b><span>Punktquote</span></div><div class="kpi"><b>'+(s.avgAcc!=null?s.avgAcc.toFixed(1).replace('.',',')+' %':'–')+'</b><span>Ø Genauigkeit</span></div><div class="kpi"><b>'+s.puzzle.rating+'</b><span>Taktik-Wertung</span></div></div>';
    h+='<div class="bar" style="height:14px" title="Siege / Remis / Niederlagen">'+(T?'<i style="width:'+s.win/T*100+'%;background:#3f7d32"></i><i style="width:'+s.draw/T*100+'%;background:#9a9086"></i><i style="width:'+s.loss/T*100+'%;background:#9e2229"></i>':'')+'</div>';
    h+='<p class="sub" style="margin-top:6px">'+s.win+' Siege · '+s.draw+' Remis · '+s.loss+' Niederlagen'+(s.games>T?' · '+(s.games-T)+' offen':'')+'</p></div>';
    h+='<div class="sheet"><h2>Hinweise für dich</h2><ul style="margin:0;padding-left:20px">'+this.insights(s).map(x=>'<li style="margin-bottom:4px">'+esc(x)+'</li>').join('')+'</ul></div>';
    h+='<div class="sheet"><h2>Genauigkeit im Verlauf</h2><div class="fig"><svg id="accSvg"></svg></div><p class="empty">Letzte '+s.accTrend.length+' analysierte Partien.</p>';
    h+='<h2>Taktik-Wertung im Verlauf</h2><div class="fig"><svg id="pzSvg"></svg></div></div>';
    h+='<div class="sheet"><h2>Leistung</h2>'+tbl('Nach Farbe',s.byColor)+tbl('Nach Gegner',s.byLevel)+tbl('Nach Variante',s.byMode)+tbl('Nach Eröffnung',s.byOpening,8)+'<p class="empty">Partien hier haben keine Uhr – die Auswertung erfolgt daher nach Stockfish-Stufe statt nach Bedenkzeit.</p></div>';
    const ph=s.errorPhase,pt=ph.o+ph.m+ph.e,mt=Object.entries(s.missedThemes).sort((a,b)=>b[1]-a[1]);
    h+='<div class="sheet"><h2>Schwächen</h2><h3>Fehler und Patzer nach Partiephase</h3>'+(pt?[['o','Eröffnung (bis Zug 10)'],['m','Mittelspiel'],['e','Endspiel']].map(([k,n])=>'<div style="margin-bottom:6px"><div class="row" style="margin:0;justify-content:space-between"><span>'+n+'</span><span class="num">'+ph[k]+'</span></div><div class="bar"><i style="width:'+ph[k]/pt*100+'%;background:var(--acc)"></i></div></div>').join(''):'<p class="empty">Noch keine Fehler erfasst.</p>');
    h+='<h3>Übersehene taktische Motive</h3>'+(mt.length?'<table><tbody>'+mt.map(([k,v])=>'<tr><td>'+esc(THEME[k]||k)+'</td><td class="num">'+v+'×</td></tr>').join('')+'</tbody></table>':'<p class="empty">Noch keine Daten – Motive werden aus den besten Zügen an deinen Fehlerstellen ermittelt.</p>');
    const pth=Object.entries(s.puzzle.themes||{});h+='<h3>Taktiktraining nach Motiv</h3>'+(pth.length?'<table><thead><tr><th>Motiv</th><th class="num">Gelöst</th><th class="num">Quote</th></tr></thead><tbody>'+pth.map(([k,v])=>'<tr><td>'+esc(THEME[k]||k)+'</td><td class="num">'+v[0]+'/'+v[1]+'</td><td class="num">'+Math.round(v[0]/v[1]*100)+' %</td></tr>').join('')+'</tbody></table>':'<p class="empty">Noch keine Aufgaben gelöst.</p>')+'</div>';
    el.innerHTML=h;
    spark($('accSvg'),s.accTrend.map(x=>x.a),{min:0,max:100,unit:' %'});spark($('pzSvg'),s.puzzle.hist,{unit:''});
  }
};
function spark(svg,vals,o={}){if(!svg)return;const W=svg.clientWidth,H=svg.clientHeight;if(vals.length<2){svg.innerHTML='<text x="'+W/2+'" y="'+H/2+'" text-anchor="middle" font-size="13" fill="currentColor" opacity=".6">Noch zu wenige Daten</text>';return}
  const mn=o.min!=null?o.min:Math.min(...vals)-20,mx=o.max!=null?o.max:Math.max(...vals)+20,x=i=>30+i/(vals.length-1)*(W-40),y=v=>8+(1-(v-mn)/(mx-mn||1))*(H-26);
  svg.innerHTML='<path d="'+vals.map((v,i)=>(i?'L':'M')+x(i)+','+y(v)).join(' ')+'" fill="none" stroke="var(--acc)" stroke-width="2"/>'+vals.map((v,i)=>i===vals.length-1?'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="var(--acc)"/>':'').join('')+
  '<text x="4" y="'+(y(mx)+10)+'" font-size="11" fill="currentColor" opacity=".6">'+Math.round(mx)+'</text><text x="4" y="'+y(mn)+'" font-size="11" fill="currentColor" opacity=".6">'+Math.round(mn)+'</text>'+
  '<text x="'+(W-6)+'" y="'+(H-4)+'" text-anchor="end" font-size="12" fill="currentColor">aktuell '+Math.round(vals[vals.length-1])+(o.unit||'')+'</text>'}

/* ---------- Taktiktraining ---------- */
const Pz={list:null,loading:null,cur:null,filter:'all',K:'chess.pz',
  state(){const s=LS.get(this.K,null)||{};return Object.assign({rating:1200,hist:[],themes:{},streak:0,best:0,daily:{},rh:[1200]},s)},
  saveState(s){LS.set(this.K,s)},
  load(){if(this.loading)return this.loading;this.loading=fetch('puzzles.json').then(r=>r.json()).then(d=>{this.list=d;if(store.tab==='train')this.render();return d}).catch(e=>{this.err=true;this.list=[];if(store.tab==='train')this.render()});return this.loading},
  own(){const out=[];Arch.all().filter(r=>!r.imported&&r.me).slice(0,40).forEach(r=>{(r.cls||[]).forEach((c,i)=>{if(!(c==='mistake'||c==='blunder')||!r.an[i-1]||!r.an[i-1][1])return;
    const sg=r.me==='w'?1:-1;if(r.an[i-1][0]*sg<80)return;
    try{const g=Arch.gameFrom({...r,moves:r.moves.slice(0,i-1),an:[],cls:[],notes:{},marks:[]},false),P=g.hist[g.hist.length-1].P;if(P.turn!==r.me)return;
      const m=legal(P).find(x=>uci(x)===r.an[i-1][1]);if(!m)return;out.push({id:'own-'+r.id+'-'+i,fen:fen(P),moves:[uci(m)],themes:[...themesOf(P,m)].filter(t=>THEME[t]),rating:Math.round(winPct(Math.abs(r.an[i-1][0]))*10+700),own:true,src:fmtDate(r.created)})}catch(e){}})});return out},
  pool(){const base=this.list||[];if(this.filter==='own')return this.own();if(this.filter==='all')return base;return base.filter(p=>p.themes.includes(this.filter))},
  next(daily){const s=this.state();let p;
    if(daily){const d=new Date(),k=d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate(),L=(this.list||[]).filter(x=>x.rating>=1000&&x.rating<=1800);if(!L.length)return;p=L[(k*2654435761>>>0)%L.length];p={...p,daily:k}}
    else{const pool=this.pool();if(!pool.length){toast(this.filter==='own'?'Noch keine Fehlerstellen aus deinen Partien':'Keine Aufgaben für diesen Filter');return}
      const done=new Set(s.hist.filter(h=>h.ok).map(h=>h.id));let c=pool.filter(x=>!done.has(x.id));if(!c.length)c=pool;
      c=c.slice().sort((a,b)=>Math.abs(a.rating-s.rating)-Math.abs(b.rating-s.rating));p=pick(c.slice(0,Math.min(8,c.length)))}
    this.start(p)},
  start(p){const P=parseFEN(p.fen);this.cur={pz:p,P,start:P,idx:0,me:P.turn,last:null,failed:false,shown:false,solved:false,busy:false,hint:0,msg:(P.turn==='w'?'Weiß':'Schwarz')+' am Zug – finde den besten Zug.'};
    flip=P.turn==='b';hintSq=-1;setCtx('puzzle');setTab('train')},
  boardState(){const c=this.cur;if(!c)return {P:startPos(518),interactive:false};return {P:c.P,last:c.last,interactive:!c.solved&&!c.busy&&c.P.turn===c.me,onMove:m=>this.move(m),arrows:[],hint:c.hintSq}},
  move(m){const c=this.cur,exp=c.pz.moves[c.idx],N=make(c.P,m);
    const mates=!legal(N).length&&inCheck(N,N.turn);
    if(uci(m)===exp||mates){Snd.play(moveSound(c.P,m));animMove=m;c.P=N;c.last=m;c.idx++;c.hintSq=-1;
      if(c.idx>=c.pz.moves.length||mates)return this.finish();
      c.msg='Richtig! Weiter …';c.busy=true;render();
      setTimeout(()=>{const om=legal(c.P).find(x=>uci(x)===c.pz.moves[c.idx]);if(!om||this.cur!==c)return;Snd.play(moveSound(c.P,om));animMove=om;c.P=make(c.P,om);c.last=om;c.idx++;c.busy=false;c.msg='Und jetzt?';
        if(c.idx>=c.pz.moves.length)return this.finish();render()},500);return}
    Snd.play('bad');const back=c.P,bl=c.last;c.P=N;c.last=m;c.busy=true;if(!c.failed&&!c.shown){c.failed=true;this.record(false)}
    c.msg='Nicht ganz – '+san(back,m,legal(back))+' ist nicht der beste Zug. Versuch es noch einmal.';render();
    setTimeout(()=>{if(this.cur!==c)return;c.P=back;c.last=bl;c.busy=false;render()},800)},
  finish(){const c=this.cur;c.solved=true;if(!c.failed&&!c.shown){this.record(true);Snd.play('good');c.msg='Gelöst! '+pick(['Stark.','Genau so.','Sauber gerechnet.','Ausgezeichnet.'])}
    else c.msg=c.shown?'Das war die Lösung.':'Gelöst – im zweiten Anlauf.';render()},
  record(ok){const c=this.cur,s=this.state(),p=c.pz;if(p.own){s.hist.push({id:p.id,ok,t:Date.now(),own:1});this.saveState(s);return}
    const K=s.hist.length<20?48:24,E=1/(1+Math.pow(10,(p.rating-s.rating)/400));s.rating=Math.max(400,s.rating+K*((ok?1:0)-E));
    s.hist.push({id:p.id,ok,t:Date.now(),r:Math.round(s.rating)});s.rh.push(Math.round(s.rating));if(s.rh.length>200)s.rh.shift();if(s.hist.length>2000)s.hist.shift();
    s.streak=ok?s.streak+1:0;s.best=Math.max(s.best,s.streak);
    for(const t of p.themes){const e=s.themes[t]||[0,0];e[1]++;if(ok)e[0]++;s.themes[t]=e}
    if(p.daily)s.daily[p.daily]=ok?'ok':'fail';this.saveState(s)},
  hint(){const c=this.cur;if(!c||c.solved)return;c.hint++;if(c.hint===1)c.msg='Tipp: Motiv '+(c.pz.themes.map(t=>THEME[t]||t).join(', ')||'Vorteil')+'.';
    else{const m=legal(c.P).find(x=>uci(x)===c.pz.moves[c.idx]);if(m)c.hintSq=m.from;c.msg='Tipp: Diese Figur zieht.'}render()},
  solution(){const c=this.cur;if(!c||c.solved)return;if(!c.failed&&!c.shown)this.record(false);c.shown=true;c.busy=true;
    const step=()=>{if(this.cur!==c)return;if(c.idx>=c.pz.moves.length){c.busy=false;return this.finish()}const m=legal(c.P).find(x=>uci(x)===c.pz.moves[c.idx]);if(!m){c.busy=false;return this.finish()}
      Snd.play(moveSound(c.P,m));animMove=m;c.P=make(c.P,m);c.last=m;c.idx++;render();setTimeout(step,650)};step()},
  render(){
    const el=$('trainBody');if(!this.list&&!this.err){el.innerHTML='<div class="sheet"><p class="empty">Aufgaben werden geladen …</p></div>';this.load();return}
    const s=this.state(),c=this.cur,today=new Date(),dk=today.getFullYear()*10000+(today.getMonth()+1)*100+today.getDate();
    const solved=s.hist.filter(x=>x.ok).length,rate=s.hist.length?Math.round(solved/s.hist.length*100)+' %':'–';
    const themes=['all','mate','fork','pin','skewer','discovered','sacrifice','defense','advantage','own'],cnt=t=>t==='all'?(this.list||[]).length:t==='own'?'':(this.list||[]).filter(p=>p.themes.includes(t)).length;
    let h='<div class="sheet"><h2>Taktiktraining</h2><div class="kpis"><div class="kpi"><b>'+Math.round(s.rating)+'</b><span>Deine Wertung</span></div><div class="kpi"><b>'+s.streak+'</b><span>Serie (Bestwert '+s.best+')</span></div><div class="kpi"><b>'+solved+'</b><span>gelöst · Quote '+rate+'</span></div></div>';
    h+='<div class="chips" id="pzChips">'+themes.map(t=>'<button data-th="'+t+'" aria-pressed="'+(this.filter===t)+'">'+(t==='all'?'Alle':t==='own'?'Eigene Fehler':THEME[t])+(cnt(t)!==''?' · '+cnt(t):'')+'</button>').join('')+'</div>';
    h+='<div class="row"><button class="b p" id="pzNext">'+(c?'Nächste Aufgabe':'Training starten')+'</button><button class="b" id="pzDaily">Tägliche Aufgabe'+(s.daily[dk]?(s.daily[dk]==='ok'?' ✓':' ✗'):'')+'</button></div>';
    h+='<p class="empty">Die Aufgaben werden passend zu deiner Wertung gewählt (Elo-Verfahren): Gelöste steigern sie, Fehlversuche senken sie. „Eigene Fehler“ nimmt Stellungen aus deinen archivierten Partien.</p></div>';
    if(c){const p=c.pz;h+='<div class="sheet"><h2>'+(p.daily?'Tägliche Aufgabe':p.own?'Aus deiner Partie vom '+esc(p.src):'Aufgabe')+'</h2><p class="status" style="font-size:21px">'+esc(c.msg)+'</p>'+
      '<p class="sub">'+(p.own?'':'Wertung ca. '+p.rating+' · ')+Math.ceil(p.moves.length/2)+' eigene'+(p.moves.length>1?' Züge':'r Zug')+(c.solved||c.hint?' · Motiv: '+(p.themes.map(t=>THEME[t]||t).join(', ')||'Vorteil'):'')+'</p>'+
      '<div class="row"><button class="b" id="pzHint"'+(c.solved?' disabled':'')+'>Tipp <kbd>H</kbd></button><button class="b" id="pzSol"'+(c.solved?' disabled':'')+'>Lösung zeigen</button>'+(c.solved?'<button class="b" id="pzAna">In Analyse öffnen</button>':'')+'</div></div>'}
    if(this.err)h+='<div class="sheet"><p class="empty">Die Aufgabensammlung konnte nicht geladen werden. „Eigene Fehler“ funktioniert trotzdem.</p></div>';
    el.innerHTML=h;
  }
};
$('trainBody').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.th){Pz.filter=t.dataset.th;Pz.render();return}
  if(t.id==='pzNext')Pz.next();else if(t.id==='pzDaily')Pz.next(true);else if(t.id==='pzHint')Pz.hint();else if(t.id==='pzSol')Pz.solution();
  else if(t.id==='pzAna'){const c=Pz.cur,P=c.start;Eng.cancel();Ana.cancel('game');
    G={id:'p'+Date.now().toString(36),created:Date.now(),n:518,mode:'c',me:P.turn,level:store.level,start:P,startFen:fen(P),hist:[{P,san:null,m:null}],reps:{[key(P)]:1},talk:[],result:'*',review:true,white:P.turn==='w'?'Du (Aufgabe)':'Gegner',black:P.turn==='b'?'Du (Aufgabe)':'Gegner',imported:true};
    let Q=P;for(const u of c.pz.moves){const L=legal(Q),m=L.find(x=>uci(x)===u);if(!m)break;const s=san(Q,m,L);Q=make(Q,m);G.hist.push({P:Q,san:s,m})}
    view=0;over=null;setCtx('game');queueAnalysis();setTab('analysis')}});

/* ---------- Eröffnungen: Explorer, Repertoire, Training ---------- */
const Ex={Ps:[startPos(518)],ms:[],idx:0,q:'',K:'chess.rep',pr:null,posStats:null,psN:-1,
  rep(){return LS.get(this.K,[])},putRep(l){LS.set(this.K,l)},
  P(){return this.Ps[this.idx]},
  enter(){Book.load().then(()=>{setCtx('explore');setTab('open')}).catch(()=>toast('Eröffnungsdaten nicht verfügbar'))},
  boardState(){
    if(ctx==='practice'){const p=this.pr;return {P:p.P,last:p.last,interactive:!p.done&&!p.busy&&p.P.turn===p.me,onMove:m=>this.pmove(m),arrows:[]}}
    const P=this.P(),arrows=[],kids=Book.kids.get(key(P));
    if(kids&&store.arrows){[...kids.entries()].sort((a,b)=>b[1].n-a[1].n).slice(0,3).forEach(([u],k)=>{const m=pseudo(P).find(x=>uci(x)===u);if(m)arrows.push({from:m.from,to:m.castle?m.kTo:m.to,c:['rgba(31,110,160,.8)','rgba(31,110,160,.55)','rgba(31,110,160,.35)'][k]})})}
    return {P,last:this.idx?this.ms[this.idx-1]:null,interactive:true,onMove:m=>this.move(m),arrows}},
  move(m){this.Ps.length=this.idx+1;this.ms.length=this.idx;Snd.play(moveSound(this.P(),m));this.Ps.push(make(this.P(),m));this.ms.push(m);this.idx++;animMove=m;sel=-1;render()},
  setLine(us){this.Ps=[startPos(518)];this.ms=[];for(const u of us){const P=this.Ps[this.Ps.length-1],m=pseudo(P).find(x=>uci(x)===u);if(!m)break;this.ms.push(m);this.Ps.push(make(P,m))}this.idx=this.ms.length},
  nav(i){if(ctx==='practice')return;const n=Math.max(0,Math.min(this.ms.length,i==='+'?this.idx+1:i==='-'?this.idx-1:i==='0'?0:i==='e'?this.ms.length:i));if(n===this.idx+1)animMove=this.ms[this.idx];this.idx=n;sel=-1;render()},
  sans(){const out=[];for(let i=0;i<this.idx;i++)out.push(san(this.Ps[i],this.ms[i],legal(this.Ps[i])));return out},
  named(){for(let i=this.idx;i>=0;i--){const o=Book.at(this.Ps[i]);if(o)return {...o,exact:i===this.idx}}return null},
  stats(){const all=Arch.all();if(this.posStats&&this.psN===all.length)return this.posStats;const m=new Map();
    all.filter(r=>!r.imported&&r.me&&r.mode==='c'&&r.result!=='*').forEach(r=>{const p=St.pts(r);let P=startPos(518);
      for(const u of r.moves.slice(0,30)){const mv=pseudo(P).find(x=>uci(x)===u);if(!mv)break;P=make(P,mv);const k=key(P),e=m.get(k)||{n:0,p:0};e.n++;e.p+=p;m.set(k,e)}});
    this.psN=all.length;return this.posStats=m},
  render(){
    const el=$('openBody');
    if(!Book.raw){el.innerHTML='<div class="sheet"><p class="empty">Eröffnungsdatenbank wird geladen …</p></div>';Book.load().then(()=>{if(store.tab==='open')this.render()}).catch(()=>{el.innerHTML='<div class="sheet"><p class="empty">Eröffnungsdaten konnten nicht geladen werden.</p></div>'});return}
    let h='';
    if(ctx==='practice')h+=this.practiceHtml();
    const P=this.P(),nm=this.named(),kids=Book.kids.get(key(P)),ps=this.stats(),sans=this.sans();
    h+='<div class="sheet"><h2>Eröffnungs-Explorer</h2>';
    if(ctx!=='explore'&&ctx!=='practice')h+='<p class="empty">'+Book.raw.length+' benannte Varianten mit ECO-Codes. Öffne den Explorer, um auf dem Brett durch den Eröffnungsbaum zu gehen.</p><div class="row"><button class="b p" id="exOpen">Explorer auf dem Brett öffnen</button></div>';
    else{
      h+='<p class="status" style="font-size:21px">'+(nm?esc(nm.eco+' · '+nm.name):'Ausgangsstellung')+'</p><p class="sub">'+(nm&&!nm.exact?'zuletzt benannte Stellung · ':'')+(sans.length?'':'Wähle einen Zug oder ziehe auf dem Brett.')+'</p>';
      if(sans.length)h+='<p class="line">'+sans.map((s,i)=>(i%2?'':(i/2+1)+'. ')+'<span data-exi="'+(i+1)+'">'+esc(s)+'</span>').join(' ')+'</p>';
      if(kids&&kids.size){const L=legal(P);h+='<table><thead><tr><th>Zug</th><th>Führt zu</th><th class="num">Linien</th><th class="num">Deine Partien</th></tr></thead><tbody>'+
        [...kids.entries()].sort((a,b)=>b[1].n-a[1].n).map(([u,e])=>{const m=L.find(x=>uci(x)===u);if(!m)return '';const N=make(P,m),o=Book.at(N),st=ps.get(key(N));
          return '<tr class="clk" data-exm="'+u+'"><td><b>'+esc(san(P,m,L))+'</b></td><td>'+(o?esc(o.eco+' '+o.name):'<span class="empty">–</span>')+'</td><td class="num">'+e.n+'</td><td class="num">'+(st?st.n+' · '+Math.round(st.p/st.n*100)+' %':'–')+'</td></tr>'}).join('')+'</tbody></table>';
        h+='<p class="empty">„Linien“: benannte Varianten der Datenbank, die über diesen Zug laufen. „Deine Partien“: wie oft du die Stellung danach erreicht hast und deine Punktquote.</p>'}
      else h+='<p class="empty">Keine weiteren Buchzüge – hier endet die Eröffnungstheorie dieser Datenbank.</p>';
      h+='<div class="row" style="margin-top:10px"><button class="b s" id="repW"'+(sans.length?'':' disabled')+'>Linie für Weiß ins Repertoire</button><button class="b s" id="repB"'+(sans.length?'':' disabled')+'>Linie für Schwarz ins Repertoire</button><button class="b s" id="exPlay">Ab hier gegen Stockfish</button></div>';
    }
    h+='<h3>Eröffnung suchen</h3><input type="search" id="exQ" placeholder="Name oder ECO, z. B. Sizilianisch, Ruy Lopez, C42" value="'+esc(this.q)+'">';
    if(this.q.trim().length>=2){const q=this.q.toLowerCase(),alias={sizilianisch:'sicilian',französisch:'french',spanisch:'ruy lopez',italienisch:'giuoco',damengambit:"queen's gambit",königsgambit:"king's gambit",königsindisch:"king's indian",skandinavisch:'scandinavian',holländisch:'dutch',russisch:'petrov',englisch:'english',schottisch:'scotch',caro:'caro-kann'};
      const qq=alias[q]||q;const res=Book.raw.filter(([e,n])=>e.toLowerCase().startsWith(qq)||n.toLowerCase().includes(qq)).slice(0,25);
      h+=res.length?'<div class="list" style="margin-top:8px">'+res.map(([e,n,mv])=>'<div class="item clk" data-exl="'+esc(mv)+'"><span class="t">'+esc(e+' '+n)+'</span><div class="m2">'+esc(pvSan(startPos(518),mv.split(' '),20).join(' '))+'</div></div>').join('')+'</div>':'<p class="empty">Keine Treffer. Die Namen sind englisch (z. B. „Sicilian“).</p>'}
    h+='</div>'+this.repHtml();
    el.innerHTML=h;
  },
  repHtml(){const R=this.rep(),st=LS.get('chess.repstats',{ok:0,err:0});
    let h='<div class="sheet"><h2>Dein Repertoire</h2><p class="sub">'+R.length+' Linien · Training: '+st.ok+' Linien geschafft, '+st.err+' Fehlgriffe</p>';
    for(const c of['w','b']){const L=R.filter(x=>x.color===c);h+='<h3>'+(c==='w'?'Mit Weiß':'Mit Schwarz')+' ('+L.length+')</h3>';
      h+=L.length?'<div class="list">'+L.map(x=>'<div class="item"><span class="t">'+esc(x.name)+'</span><div class="m2">'+esc(pvSan(startPos(518),x.moves.split(' '),30).join(' '))+'</div><div class="row"><button class="b s" data-rshow="'+x.id+'">Ansehen</button><button class="b s" data-rdel="'+x.id+'">Entfernen</button></div></div>').join('')+'</div>':'<p class="empty">Noch keine Linien. Gehe im Explorer zu einer Stellung und füge die Linie hinzu.</p>';
      if(L.length)h+='<div class="row" style="margin-top:8px"><button class="b s p" data-rprac="'+c+'">'+(c==='w'?'Weiß':'Schwarz')+'-Repertoire üben</button></div>'}
    h+='<div class="row" style="margin-top:10px"><button class="b s" id="repExp"'+(R.length?'':' disabled')+'>Exportieren (PGN)</button><button class="b s" id="repImp">Importieren</button></div></div>';return h},
  addRep(color){const us=this.ms.slice(0,this.idx).map(uci).join(' '),R=this.rep();if(R.some(x=>x.color===color&&x.moves===us))return toast('Linie ist schon im Repertoire');
    const nm=this.named();R.push({id:'r'+Date.now().toString(36),color,name:nm?nm.name:'Eigene Linie',moves:us});this.putRep(R);toast('Ins Repertoire übernommen');this.render()},
  practice(color){const lines=this.rep().filter(x=>x.color===color).map(x=>x.moves.split(' '));if(!lines.length)return;
    this.pr={me:color,lines,P:startPos(518),played:[],last:null,done:false,busy:false,wrong:0,msg:'Spiele deine Repertoire-Züge.'};flip=color==='b';setCtx('practice');setTab('open');if(color==='b')this.oppMove()},
  oppMove(){const p=this.pr,c=p.lines.filter(l=>l.length>p.played.length&&p.played.every((u,i)=>l[i]===u));
    if(!c.length){p.done=true;p.msg='Linie geschafft! ✓';const st=LS.get('chess.repstats',{ok:0,err:0});st.ok++;LS.set('chess.repstats',st);Snd.play('good');render();return}
    p.busy=true;render();setTimeout(()=>{if(this.pr!==p)return;const u=pick(c)[p.played.length],m=legal(p.P).find(x=>uci(x)===u);if(!m){p.done=true;render();return}
      Snd.play(moveSound(p.P,m));animMove=m;p.P=make(p.P,m);p.last=m;p.played.push(u);p.busy=false;p.wrong=0;
      if(!p.lines.some(l=>l.length>p.played.length&&p.played.every((x,i)=>l[i]===x))){p.done=true;p.msg='Linie geschafft! ✓';const st=LS.get('chess.repstats',{ok:0,err:0});st.ok++;LS.set('chess.repstats',st);Snd.play('good')}else p.msg='Dein Zug.';render()},450)},
  pmove(m){const p=this.pr,c=p.lines.filter(l=>l.length>p.played.length&&p.played.every((u,i)=>l[i]===u)),exp=[...new Set(c.map(l=>l[p.played.length]))];
    if(exp.includes(uci(m))){Snd.play(moveSound(p.P,m));animMove=m;p.P=make(p.P,m);p.last=m;p.played.push(uci(m));p.msg='Richtig.';this.oppMove();return}
    p.wrong++;const st=LS.get('chess.repstats',{ok:0,err:0});st.err++;LS.set('chess.repstats',st);Snd.play('bad');
    const L=legal(p.P);p.msg='Nicht im Repertoire.'+(p.wrong>=2?' Erwartet: '+exp.map(u=>{const x=L.find(y=>uci(y)===u);return x?san(p.P,x,L):u}).join(' oder ')+'.':' Versuch es noch einmal.');sel=-1;render()},
  practiceHtml(){const p=this.pr;return '<div class="sheet"><h2>Repertoire-Training ('+(p.me==='w'?'Weiß':'Schwarz')+')</h2><p class="status" style="font-size:21px">'+esc(p.msg)+'</p><div class="row"><button class="b" data-rprac="'+p.me+'">'+(p.done?'Nächste Linie':'Neu starten')+'</button><button class="b" id="pracEnd">Training beenden</button></div></div>'},
  expRep(){const R=this.rep();exportText('repertoire.pgn',R.map(x=>'[Event "Repertoire"]\n[Repertoire "'+(x.color==='w'?'Weiß':'Schwarz')+'"]\n[Opening "'+x.name.replace(/"/g,"'")+'"]\n\n'+pvSan(startPos(518),x.moves.split(' '),60).map((s,i)=>(i%2?'':(i/2+1)+'. ')+s).join(' ')+' *\n').join('\n'))},
  impRep(){modal('<h2>Repertoire importieren</h2><p class="empty">PGN-Linien einfügen (eine Partie je Linie). Die Farbe wird aus dem Kopf [Repertoire "Weiß"/"Schwarz"] gelesen, sonst gilt die Auswahl.</p><select id="repCol" style="margin-bottom:8px"><option value="w">Weiß</option><option value="b">Schwarz</option></select><textarea id="repIn" rows="8" placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 *"></textarea><p id="repErr" class="empty"></p><div class="row"><button class="b p" data-act="imp">Importieren</button><button class="b" data-act="close">Abbrechen</button></div>',
    a=>{if(a!=='imp')return closeModal();const txt=$('repIn').value,def=$('repCol').value,chunks=txt.replace(/\r/g,'').split(/\n\s*\n(?=\s*\[)|\n(?=\s*1\.)/).filter(s=>s.trim());
      const R=this.rep();let ok=0,errs=[];for(const ch of chunks){const {games,errs:e}=Arch.parsePGN(ch);if(e.length)errs.push(...e);
        for(const g of games){if(g.mode!=='c'||g.startFen!==fen(startPos(518))){errs.push('Nur Linien ab der Grundstellung');continue}const hc=(ch.match(/\[Repertoire "([^"]+)"\]/)||[])[1];
          const color=hc?(/schwarz|black/i.test(hc)?'b':'w'):def,mv=g.moves.join(' ');if(R.some(x=>x.color===color&&x.moves===mv))continue;
          let P=startPos(518);for(const u of g.moves){const m=pseudo(P).find(x=>uci(x)===u);P=make(P,m)}const o=Book.raw?Book.at(P):null;
          R.push({id:'r'+Date.now().toString(36)+ok,color,name:(ch.match(/\[Opening "([^"]+)"\]/)||[])[1]||(o?o.name:'Importierte Linie'),moves:mv});ok++}}
      this.putRep(R);if(errs.length)$('repErr').textContent=ok+' importiert. '+errs.slice(0,3).join(' · ');else{closeModal();toast(ok+' Linien importiert')}this.render()})}
};
$('openBody').addEventListener('click',e=>{const t=e.target.closest('[data-exm],[data-exl],[data-exi],[data-rshow],[data-rdel],[data-rprac],button');if(!t)return;
  if(t.dataset.exm){const P=Ex.P(),m=legal(P).find(x=>uci(x)===t.dataset.exm);if(ctx!=='explore')setCtx('explore');if(m)Ex.move(m);return}
  if(t.dataset.exl){Ex.setLine(t.dataset.exl.split(' '));Ex.q='';setCtx('explore');return}
  if(t.dataset.exi){Ex.nav(+t.dataset.exi);return}
  if(t.dataset.rshow){const r=Ex.rep().find(x=>x.id===t.dataset.rshow);if(r){Ex.setLine(r.moves.split(' '));flip=r.color==='b';setCtx('explore')}return}
  if(t.dataset.rdel){Ex.putRep(Ex.rep().filter(x=>x.id!==t.dataset.rdel));Ex.render();return}
  if(t.dataset.rprac){Ex.practice(t.dataset.rprac);return}
  if(t.id==='exOpen')Ex.enter();else if(t.id==='repW')Ex.addRep('w');else if(t.id==='repB')Ex.addRep('b');else if(t.id==='repExp')Ex.expRep();else if(t.id==='repImp')Ex.impRep();
  else if(t.id==='pracEnd'){Ex.pr=null;setCtx('explore')}
  else if(t.id==='exPlay'){const us=Ex.ms.slice(0,Ex.idx);store.mode='c';syncControls();setCtx('game');newGame();for(const m of us){const L=legal(cur()),mm=L.find(x=>uci(x)===uci(m));if(!mm)break;const P=cur(),s=san(P,mm,L),N=make(P,mm);G.hist.push({P:N,san:s,m:mm});G.reps[key(N)]=(G.reps[key(N)]||0)+1}
    view=endIdx();checkOver();queueAnalysis();setTab('game');render();maybeEngine()}});
$('openBody').addEventListener('input',e=>{if(e.target.id==='exQ'){Ex.q=e.target.value;clearTimeout(Ex.qt);Ex.qt=setTimeout(()=>{const p=e.target.selectionStart;Ex.render();const i=$('exQ');i.focus();i.setSelectionRange(p,p)},250)}});

/* ---------- KI-Coach ---------- */
const Co={sample:undefined,msgs:[],busy:false,ctrl:null,
  connect(){if(!(window.claude&&claude.use)){this.sample=null;return}claude.use('sample').then(s=>{this.sample=s||null;if(store.tab==='coach')this.render()}).catch(()=>{this.sample=null;if(store.tab==='coach')this.render()})},
  pos(){return (lastBS&&lastBS.P)||cur()},
  ctxInfo(){if(ctx==='game'&&!preview)return {kontext:G.review?'archivierte Partie':'laufende Partie gegen '+oppLabel(),deineFarbe:G.review?null:(G.me==='w'?'Weiß':'Schwarz'),angezeigterHalbzug:view,zuegeBisher:G.hist.slice(1,view+1).map(h=>h.san).join(' ')};
    return {kontext:ctx==='puzzle'?'Taktikaufgabe (Lösung nicht verraten, nur Hinweise geben, außer der Nutzer bittet ausdrücklich darum)':ctx==='explore'?'Eröffnungs-Explorer':preview?'Variantenvorschau':'Repertoire-Training'}},
  async tPosition(){const P=this.pos(),L=legal(P),o=Book.raw?Book.at(P):null;
    return {fen:fenStd(P),amZug:P.turn==='w'?'Weiß':'Schwarz',imSchach:inCheck(P,P.turn),legaleZuege:L.map(m=>san(P,m,L)),material:{weiss:material(P.b,'w'),schwarz:material(P.b,'b')},eroeffnung:o?o.eco+' '+o.name:null,...this.ctxInfo()}},
  async tAnalyse(n){const P=this.pos(),r=await Ana.run(P,{group:'coach',prio:true,depth:14,movetime:2500,multipv:Math.max(1,Math.min(3,n||3))});
    return {stellung:fenStd(P),varianten:r.lines.map(l=>({bewertung:fmtEval(l.cp),gewinnchanceWeissProzent:Math.round(winPct(l.cp)),zuege:pvSan(P,l.pv,8).join(' ')})),hinweis:'Bewertung aus Sicht von Weiß; + gut für Weiß.'}},
  async tMove(mv){const P=this.pos(),m=parseMove(P,String(mv||''));if(!m)return {fehler:'Zug „'+mv+'“ ist in dieser Stellung nicht legal.',legaleZuege:legal(P).map(x=>san(P,x,legal(P)))};
    const L=legal(P),s=san(P,m,L),N=make(P,m);const[a,b]=await Promise.all([Ana.run(P,{group:'coach',prio:true,depth:13,movetime:2000}),Ana.run(N,{group:'coach',prio:true,depth:13,movetime:2000})]);
    const bestL=a.lines[0]||{cp:0,pv:[]},afterL=b.lines[0]||{cp:0,pv:[]},sg=P.turn==='w'?1:-1,loss=Math.max(0,(winPct(bestL.cp)-winPct(afterL.cp))*sg);
    const cls=loss>=30?'Patzer':loss>=20?'Fehler':loss>=10?'Ungenauigkeit':uci(m)===a.best||loss<1?'bester Zug':loss<4?'exzellent':'gut';
    return {zug:s,einstufung:cls,verlustGewinnchanceProzentpunkte:+loss.toFixed(1),bewertungNachZug:fmtEval(afterL.cp),besterZug:pvSan(P,[a.best],1)[0]||null,bewertungBesterZug:fmtEval(bestL.cp),
      besteVarianteStattdessen:pvSan(P,bestL.pv,8).join(' '),gegnerischeBesteAntwortUndFolge:pvSan(N,afterL.pv,8).join(' '),motive:[...themesOf(P,m)].map(t=>THEME[t])}},
  async tThreats(){const P=this.pos(),c=P.turn,en=opp(c),hang=[];
    for(let s=0;s<64;s++){const p=P.b[s];if(!p||col(p)!==c||typ(p)==='k')continue;if(!attacked(P.b,s,en))continue;
      let cheap=false;for(const m of pseudo({...P,turn:en,ep:-1}))if(m.to===s&&SV[typ(P.b[m.from])]<SV[typ(p)])cheap=true;if(cheap||!attacked(P.b,s,c))hang.push(VAL[typ(p)]+' auf '+name(s)+(cheap?' (von billigerer Figur angegriffen)':' (ungedeckt)'))}
    if(inCheck(P,c))return {imSchach:true,gefaehrdeteFiguren:hang,hinweis:'Die Seite am Zug steht im Schach und muss es zuerst abwehren.'};
    const Q={...P,turn:en,ep:-1};const[r,r0]=await Promise.all([Ana.run(Q,{group:'coach',prio:true,depth:12,movetime:1800,multipv:2}),Ana.run(P,{group:'coach',prio:true,depth:12,movetime:1500})]);
    return {seiteAmZug:c==='w'?'Weiß':'Schwarz',bewertungJetzt:fmtEval((r0.lines[0]||{cp:0}).cp),drohungenDesGegners:r.lines.map(l=>({zug:pvSan(Q,l.pv,1)[0],folge:pvSan(Q,l.pv,6).join(' '),bewertungFallsErZiehenDuerfte:fmtEval(l.cp)})),gefaehrdeteFiguren:hang,
      hinweis:'Drohungen = was der Gegner spielen würde, wenn er jetzt am Zug wäre (Nullzug-Analyse).'}},
  async tGame(){if(ctx!=='game'||!G)return {fehler:'Gerade wird keine Partie angezeigt.'};const R=G.report||gameReport(G);
    return {genauigkeit:{weiss:R.acc.w&&+R.acc.w.toFixed(1),schwarz:R.acc.b&&+R.acc.b.toFixed(1)},deineFarbe:G.review?null:(G.me==='w'?'Weiß':'Schwarz'),eroeffnung:G.opening?G.opening.eco+' '+G.opening.name:null,ergebnis:G.result,
      zuege:G.hist.slice(1).map((h,k)=>{const i=k+1,c=R.rows[k],pr=G.hist[i-1];return {zug:moveLabel(i),einstufung:c?CLS[c.cls].n:'noch nicht analysiert',bewertung:h.an?fmtEval(h.an.cp):null,besser:pr.an&&pr.an.best&&pr.an.best!==uci(h.m)?pvSan(pr.P,[pr.an.best],1)[0]:null}}),
      kritischeMomente:R.crit.map(k=>moveLabel(k.i))}},
  async tProfile(){const s=St.profile();return {partien:s.games,siege:s.win,remis:s.draw,niederlagen:s.loss,durchschnittsGenauigkeit:s.avgAcc&&+s.avgAcc.toFixed(1),fehlerNachPhase:s.errorPhase,uebersehenesMotiv:s.missedThemes,taktikWertung:s.puzzle.rating,taktikNachMotiv:s.puzzle.themes,nachFarbe:Object.fromEntries(Object.entries(s.byColor).map(([k,e])=>[k,{partien:e.n,punkteProzent:Math.round(e.p/e.n*100)}])),hinweise:St.insights(s)}},
  tools(){return [
    {name:'stellung',description:'Aktuell angezeigte Stellung: FEN, Seite am Zug, alle legalen Züge (SAN), Material, Eröffnung, Kontext und bisherige Züge.',inputSchema:{type:'object',properties:{}},execute:()=>this.tPosition()},
    {name:'engine_analyse',description:'Stockfish-Analyse der angezeigten Stellung: die besten Varianten mit Bewertung (Weiß-Sicht) und Gewinnchance.',inputSchema:{type:'object',properties:{varianten:{type:'integer',minimum:1,maximum:3}}},execute:i=>this.tAnalyse(i&&i.varianten)},
    {name:'zug_bewerten',description:'Bewertet einen Zug (SAN, z. B. Nf3 oder Sxf7 in englischer Notation) in der angezeigten Stellung mit Stockfish: Einstufung, Verlust, bester Zug, beste Antwort des Gegners.',inputSchema:{type:'object',properties:{zug:{type:'string'}},required:['zug']},execute:i=>this.tMove(i.zug)},
    {name:'drohungen',description:'Was droht der Gegner? Nullzug-Analyse und gefährdete (ungedeckte oder billiger angegriffene) Figuren der Seite am Zug.',inputSchema:{type:'object',properties:{}},execute:()=>this.tThreats()},
    {name:'partie_bericht',description:'Einstufung aller Züge der angezeigten Partie (Patzer, Fehler …), Genauigkeit, kritische Momente.',inputSchema:{type:'object',properties:{}},execute:()=>this.tGame()},
    {name:'spielerprofil',description:'Statistik des Spielers aus Archiv und Taktiktraining für persönliche Empfehlungen.',inputSchema:{type:'object',properties:{}},execute:()=>this.tProfile()}]},
  system(){const P=persona();return 'Du bist „'+P.name+'“, ein fiktiver Schachcoach in einer Schach-App. Stil: '+P.voice+'. Du bist keine reale Person, gibst dich nicht als Bobby Fischer oder eine andere reale Person aus und erfindest keine Zitate realer Personen.\n'+
    'Regeln: Antworte auf Deutsch, klar und knapp (höchstens etwa 180 Wörter, gern mit kurzen Absätzen). Rufe für jede Aussage über Bewertungen, beste Züge, Varianten oder Drohungen zuerst die passenden Werkzeuge auf und stütze dich nur auf deren Ergebnisse – erfinde keine Varianten und nenne nur legale Züge. Züge in englischer SAN-Notation (N=Springer, B=Läufer, R=Turm, Q=Dame, K=König). Erkläre Engine-Varianten in natürlicher Sprache: welche Idee steckt dahinter (Angriff, Verteidigung, Figurenaktivität, Bauernstruktur, Königssicherheit, Taktikmotive). In Taktikaufgaben die Lösung nicht verraten, sondern nur Hinweise geben, außer der Nutzer verlangt sie ausdrücklich.'},
  async ask(q){if(this.busy||!q.trim())return;
    if(!this.sample){this.msgs.push({role:'user',content:q},{role:'assistant',content:'Der KI-Coach ist in dieser Ansicht nicht verfügbar. Nutze die Engine-Schaltflächen unten.'});this.render();return}
    this.busy=true;this.msgs.push({role:'user',content:q},{role:'assistant',content:'Denke nach …',pending:true});this.render();
    const conv=this.msgs.filter(m=>!m.pending).map((m,i)=>({role:m.role,content:i===0&&m.role==='user'?this.system()+'\n\nFrage des Spielers: '+m.content:m.content}));
    const last=this.msgs[this.msgs.length-1];this.ctrl=new AbortController();
    try{const r=await this.sample(conv,{tools:this.tools(),cache:false,signal:this.ctrl.signal,onText:({text})=>{last.content=text||'Denke nach …';const b=document.querySelector('#chat .msg.a:last-child');if(b)b.textContent=last.content}});
      last.content=r.text||'(keine Antwort)';}
    catch(e){last.content=e&&e.code==='rate_limited'?'Zu viele Anfragen – bitte kurz warten.':e&&e.code==='not_granted'?'Der Coach wurde nicht freigegeben.':'Der Coach konnte nicht antworten'+(e&&e.message?': '+e.message:'.')}
    last.pending=false;this.busy=false;this.render()},
  async local(kind){if(this.busy)return;this.busy=true;const P=this.pos();this.msgs.push({role:'user',content:kind==='t'?'Was droht? (Engine)':'Beste Fortsetzung? (Engine)'},{role:'assistant',content:'Stockfish rechnet …',pending:true});this.render();
    const last=this.msgs[this.msgs.length-1];
    try{if(kind==='t'){const r=await this.tThreats();last.content=r.imSchach?'Die Seite am Zug steht im Schach.':'Bewertung: '+r.bewertungJetzt+'.\nFalls der Gegner noch einmal ziehen dürfte, wäre seine stärkste Idee '+(r.drohungenDesGegners[0]?r.drohungenDesGegners[0].zug+' ('+r.drohungenDesGegners[0].folge+'), danach '+r.drohungenDesGegners[0].bewertungFallsErZiehenDuerfte:'–')+'.'+(r.gefaehrdeteFiguren.length?'\nGefährdet: '+r.gefaehrdeteFiguren.join('; ')+'.':'\nKeine Figur hängt.')}
      else{const r=await this.tAnalyse(3);last.content=r.varianten.map((v,k)=>(k+1)+'. '+v.zuege+'  ('+v.bewertung+', Gewinnchance Weiß '+v.gewinnchanceWeissProzent+' %)').join('\n')}}
    catch(e){last.content='Analyse nicht möglich.'}last.pending=false;this.busy=false;this.render()},
  render(){const el=$('coachBody'),P=persona();
    const avail=this.sample?'':this.sample===undefined?'<p class="empty">KI-Coach wird verbunden …</p>':'<p class="empty">Der KI-Coach (Claude) ist in dieser Ansicht nicht verfügbar. Die Engine-Schaltflächen funktionieren trotzdem.</p>';
    const chips=['Was droht mir gerade?','Welcher Plan passt hier?','Warum war der letzte Zug gut oder schlecht?','Erkläre mir die Engine-Variante','Was sind meine größten Schwächen?'];
    el.innerHTML='<div class="sheet"><div class="gm"><div class="ava">'+avatar(store.persona)+'</div><div><b>'+esc(P.name)+'</b><span class="who">'+esc(P.note)+' · Persönlichkeit unter Optionen wählbar</span></div></div>'+avail+
      '<p class="sub">Fragt zur gerade angezeigten Stellung'+(ctx==='game'?(view<endIdx()?' (Halbzug '+view+')':''):'')+'. Antworten stützen sich auf Stockfish-Bewertungen und die legalen Züge.</p>'+
      '<div class="chat" id="chat">'+(this.msgs.length?this.msgs.map(m=>'<div class="msg '+(m.role==='user'?'u':'a')+'">'+esc(m.content)+'</div>').join(''):'<p class="empty">Stelle eine Frage oder wähle einen Vorschlag.</p>')+'</div>'+
      (this.sample?'<div class="chips">'+chips.map(c=>'<button data-q="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div><form id="coachForm" class="row" style="flex-wrap:nowrap"><input type="text" id="coachIn" placeholder="Frage zur Stellung …" autocomplete="off"'+(this.busy?' disabled':'')+'><button class="b p" type="submit"'+(this.busy?' disabled':'')+'>Fragen</button></form>':'')+
      '<div class="row"><button class="b s" data-loc="t">Was droht? (Engine)</button><button class="b s" data-loc="b">Beste Fortsetzung (Engine)</button>'+(this.msgs.length?'<button class="b s" id="coachClear">Neues Gespräch</button>':'')+'</div></div>';
    const ch=$('chat');ch.scrollTop=ch.scrollHeight}
};
$('coachBody').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.q)Co.ask(t.dataset.q);else if(t.dataset.loc)Co.local(t.dataset.loc);else if(t.id==='coachClear'){if(Co.ctrl)Co.ctrl.abort();Co.msgs=[];Co.busy=false;Co.render()}});
$('coachBody').addEventListener('submit',e=>{e.preventDefault();const i=$('coachIn');const q=i.value;i.value='';Co.ask(q)});

/* ---------- Optionen ---------- */
const Set_={
  render(){const el=$('setBody');
    const tg=(k,n)=>'<label class="toggle"><input type="checkbox" data-opt="'+k+'"'+(store[k]?' checked':'')+'> '+n+'</label>';
    const boards=[['walnut','Nussbaum','#ecd8b6','#ad7a4f'],['green','Turnier','#eeeed2','#769656'],['blue','Blau','#dee3e6','#8ca2ad'],['slate','Schiefer','#e4e4e2','#9b9a96']];
    el.innerHTML='<div class="sheet"><h2>Kommentator und Coach</h2><div class="list">'+Object.entries(PERSONAS).map(([k,p])=>'<button class="persona" data-per="'+k+'" aria-pressed="'+(store.persona===k)+'"><span class="ava">'+avatar(k)+'</span><span><b>'+esc(p.name)+'</b><small>'+esc(p.voice)+'</small></span></button>').join('')+'</div><p class="empty" style="margin-top:8px">Alle Persönlichkeiten sind fiktiv. Die Wahl gilt für Kommentare und den KI-Coach.</p></div>'+
      '<div class="sheet"><h2>Brett und Figuren</h2><label class="l">Brettfarben</label><div class="swatches">'+boards.map(b=>'<button class="swatch" data-board="'+b[0]+'" aria-pressed="'+(store.board===b[0])+'" style="--a:'+b[2]+';--b:'+b[3]+'" title="'+b[1]+'" aria-label="'+b[1]+'"></button>').join('')+'</div>'+
      '<label class="l" style="margin-top:12px">Figurensatz</label><div class="seg" id="pieceSeg"><button data-pc="cburnett" aria-pressed="'+(store.pieces==='cburnett')+'">Klassisch</button><button data-pc="glyph" aria-pressed="'+(store.pieces==='glyph')+'">Schriftzeichen</button></div>'+
      '<h3>Anzeige</h3>'+tg('premove','Premoves erlauben (Zug vormerken, während Stockfish denkt)')+tg('anim','Figuren animieren')+tg('sound','Klänge')+tg('coords','Koordinaten')+tg('dots','Mögliche Züge markieren')+tg('evalbar','Bewertungsbalken')+tg('arrows','Pfeile (bester Zug in der Analyse, Buchzüge im Explorer)')+'</div>'+
      '<div class="sheet"><h2>Tastenkürzel</h2><table><tbody>'+KEYS.map(k=>'<tr><td><kbd>'+k[0]+'</kbd></td><td>'+k[1]+'</td></tr>').join('')+'</tbody></table></div>'+
      '<div class="sheet"><h2>Daten</h2><p class="sub">Partien, Training und Repertoire liegen nur in diesem Browser.</p><div class="row"><button class="b s" id="bkExp">Sicherung exportieren</button><button class="b s" id="bkImp">Sicherung einspielen</button><button class="b s" id="bkDel">Alle Daten löschen</button></div></div>'},
};
$('setBody').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.per){store.persona=t.dataset.per;save();Set_.render();renderTalk();toast(PERSONAS[store.persona].name+' kommentiert ab jetzt');return}
  if(t.dataset.board){store.board=t.dataset.board;save();applyLook();Set_.render();return}
  if(t.dataset.pc){store.pieces=t.dataset.pc;save();applyLook();Set_.render();renderBoard();return}
  if(t.id==='bkExp')exportText('schach-sicherung.json',JSON.stringify({v:1,games:Arch.all(),pz:Pz.state(),rep:Ex.rep(),repstats:LS.get('chess.repstats',{}),settings:store}));
  else if(t.id==='bkImp')modal('<h2>Sicherung einspielen</h2><p class="empty">Inhalt einer exportierten Sicherung einfügen. Vorhandene Partien bleiben erhalten, gleiche werden ersetzt.</p><textarea id="bkIn" rows="8"></textarea><p id="bkErr" class="empty"></p><div class="row"><button class="b p" data-act="imp">Einspielen</button><button class="b" data-act="close">Abbrechen</button></div>',
    a=>{if(a!=='imp')return closeModal();try{const d=JSON.parse($('bkIn').value);if(!d||d.v!==1||!Array.isArray(d.games))throw 0;const ids=new Set(d.games.map(g=>g.id));Arch.put(d.games.concat(Arch.all().filter(g=>!ids.has(g.id))).slice(0,300));
      if(d.pz)Pz.saveState(d.pz);if(Array.isArray(d.rep))Ex.putRep(d.rep);if(d.repstats)LS.set('chess.repstats',d.repstats);closeModal();toast('Sicherung eingespielt');renderPanels()}catch(err){$('bkErr').textContent='Das ist keine gültige Sicherung.'}});
  else if(t.id==='bkDel')modal('<h2>Alle Daten löschen?</h2><p>Partien, Trainingsfortschritt und Repertoire werden aus diesem Browser entfernt.</p><div class="row"><button class="b p" data-act="y">Alles löschen</button><button class="b" data-act="n">Abbrechen</button></div>',
    a=>{closeModal();if(a!=='y')return;['chess.games','chess.pz','chess.rep','chess.repstats'].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});toast('Daten gelöscht');renderPanels()})});
$('setBody').addEventListener('change',e=>{const k=e.target.dataset.opt;if(!k)return;store[k]=e.target.checked;save();applyLook();renderBoard()});

/* ---------- Start ---------- */
applyLook();syncControls();
Eng.init();Ana.init();
Book.load().then(()=>{if(G){G.report=gameReport(G);render()}}).catch(()=>{});
{const last=Arch.all().find(r=>!r.imported&&r.result==='*'&&r.moves.length>0&&Date.now()-r.updated<3*864e5);
 if(last){try{Arch.open(last.id,true);toast('Letzte Partie fortgesetzt')}catch(e){newGame()}}else newGame()}
setTab(store.tab||'game',true);
Co.connect();
F4.bind();if(store.view4)F4.open();
window.__fr={startPos,legal,make,fen,parseFEN,parseMove,backRank,Arch,Pz,Ex,Co,St,Book,get G(){return G},get view(){return view},get ctx(){return ctx}};
