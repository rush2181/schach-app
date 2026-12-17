/* ---------- 4-Spieler-Schach: Regeln, eigene KI, Brett ----------
   Regeln dieser App (es gibt viele Varianten):
   – Kreuzförmiges Brett 14×14 (8×8 in der Mitte, an jeder Seite 3 Reihen), Reihenfolge Rot → Blau → Gelb → Grün.
   – Bauern ziehen von ihrer Seite weg, Doppelschritt vom Start, schlagen schräg vorwärts, kein en passant;
     auf ihrer 8. Reihe (Mittellinie) werden sie zur Dame.
   – Rochade wie im normalen Schach (König zwei Felder Richtung Turm, nicht aus, durch oder in Schach).
   – Ein Zug darf den eigenen König nicht im Schach lassen. Wer am Zug keinen legalen Zug hat, scheidet aus
     (Matt oder Patt). Wird ein König trotzdem geschlagen (Schach durch einen Dritten), scheidet sein Spieler sofort aus.
   – Figuren Ausgeschiedener werden grau: Sie ziehen nicht, blockieren aber und dürfen geschlagen werden.
   – Jeder gegen jeden: Wer zuletzt übrig ist, gewinnt. Teams: Rot + Gelb gegen Blau + Grün.
   – Remis, wenn 50 Runden lang (200 Halbzüge) weder geschlagen noch ein Bauer gezogen wurde. */
const F4={
  N:14,ORDER:['r','b','y','g'],NAME:{r:'Rot',b:'Blau',y:'Gelb',g:'Grün'},
  HEX:{r:'#d9473f',b:'#3b78e0',y:'#e3ac17',g:'#2f9e4f',x:'#a3a3a3'},
  DIR:{r:[0,-1],b:[1,0],y:[0,1],g:[-1,0]},VAL:{p:1,n:3,b:3.5,r:5,q:9,k:0},
  LET:{p:'',n:'S',b:'L',r:'T',q:'D',k:'K'},
  BOTS:{b:{name:'Jakov',av:'jakov'},y:{name:'Sergey',av:'sergey'},g:{name:'Mila',av:'an'},r:{name:'Rasmus',av:'att'}},
  ok:(x,y)=>x>=0&&y>=0&&x<14&&y<14&&!((x<3||x>10)&&(y<3||y>10)),
  team:c=>c==='r'||c==='y'?'A':'B',
  svg:{},
  pieceUrl(c,t){const k=c+t;if(!this.svg[k]){let s=F4_SVG[t].replace(/fill="#fff"/g,'fill="'+this.HEX[c]+'"');this.svg[k]="url('data:image/svg+xml;base64,"+btoa(s)+"')"}return this.svg[k]},

  /* ---------- Stellung ---------- */
  initial(){const b=new Array(196).fill(null),back=['r','n','b','q','k','b','n','r'];
    const put=(x,y,c,t)=>{b[y*14+x]={c,t,m:0}};
    for(let i=0;i<8;i++){
      put(3+i,13,'r',back[i]);put(3+i,12,'r','p');            // Rot unten, König auf h1
      put(10-i,0,'y',back[i]);put(10-i,1,'y','p');            // Gelb oben (gespiegelt)
      put(0,3+i,'b',back[i===3?4:i===4?3:i]);put(1,3+i,'b','p'); // Blau links
      put(13,10-i,'g',back[i===3?4:i===4?3:i]);put(12,10-i,'g','p')} // Grün rechts
    return b},
  enemies(S,c){return this.ORDER.filter(o=>o!==c&&S.alive[o]&&!(S.teams&&this.team(o)===this.team(c)))},
  friendly(S,c,o){return o===c||(S.teams&&o!=='x'&&this.team(o)===this.team(c))},
  kingSq(b,c){for(let i=0;i<196;i++){const p=b[i];if(p&&p.c===c&&p.t==='k')return i}return -1},
  // kleinster Wert eines Angreifers aus den Farben cs auf Feld s (Infinity = nicht angegriffen)
  minAttacker(b,s,cs){const x=s%14,y=(s/14)|0;let best=Infinity;const has=p=>p&&cs.includes(p.c);
    for(const[dx,dy]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]){const X=x+dx,Y=y+dy;if(this.ok(X,Y)){const p=b[Y*14+X];if(has(p)&&p.t==='n')best=Math.min(best,3)}}
    for(const c of cs){const d=this.DIR[c],px=d[0]===0?[[1,0],[-1,0]]:[[0,1],[0,-1]];
      for(const q of px){const X=x-d[0]+q[0],Y=y-d[1]+q[1];if(this.ok(X,Y)){const p=b[Y*14+X];if(p&&p.c===c&&p.t==='p')return 1}}}
    for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const diag=dx&&dy;let X=x+dx,Y=y+dy,n=1;
      while(this.ok(X,Y)){const p=b[Y*14+X];if(p){if(has(p)){const t=p.t;if(t==='q'||(diag?t==='b':t==='r'))best=Math.min(best,this.VAL[t]);else if(t==='k'&&n===1)best=Math.min(best,50)}break}X+=dx;Y+=dy;n++}}
    return best},
  attacked(b,s,cs){return cs.length>0&&this.minAttacker(b,s,cs)<Infinity},
  inCheck(S,c){const k=this.kingSq(S.b,c);return k>=0&&this.attacked(S.b,k,this.enemies(S,c))},
  pseudo(S,c){const b=S.b,out=[];
    for(let s=0;s<196;s++){const p=b[s];if(!p||p.c!==c)continue;const x=s%14,y=(s/14)|0;
      const tgt=(X,Y)=>{if(!this.ok(X,Y))return 0;const q=b[Y*14+X];if(!q)return 1;return this.friendly(S,c,q.c)?0:2};
      const add=(X,Y)=>{const to=Y*14+X,d=this.DIR[c];const promo=p.t==='p'&&((c==='r'&&Y<=6)||(c==='y'&&Y>=7)||(c==='b'&&X>=7)||(c==='g'&&X<=6));out.push({f:s,t:to,promo})};
      if(p.t==='p'){const[dx,dy]=this.DIR[c];
        if(tgt(x+dx,y+dy)===1){add(x+dx,y+dy);if(!p.m&&tgt(x+2*dx,y+2*dy)===1)add(x+2*dx,y+2*dy)}
        const side=dx===0?[[1,0],[-1,0]]:[[0,1],[0,-1]];for(const q of side)if(tgt(x+dx+q[0],y+dy+q[1])===2)add(x+dx+q[0],y+dy+q[1]);continue}
      if(p.t==='n'||p.t==='k'){const D=p.t==='n'?[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
        for(const[dx,dy]of D)if(tgt(x+dx,y+dy))add(x+dx,y+dy);
        if(p.t==='k'&&!p.m)this.castles(S,c,s,out);continue}
      const D=p.t==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:p.t==='r'?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for(const[dx,dy]of D){let X=x+dx,Y=y+dy;for(;;){const k=tgt(X,Y);if(!k)break;add(X,Y);if(k===2)break;X+=dx;Y+=dy}}}
    return out},
  castles(S,c,k,out){const b=S.b,x=k%14,y=(k/14)|0,axis=c==='r'||c==='y'?[[1,0],[-1,0]]:[[0,1],[0,-1]],en=this.enemies(S,c);
    if(this.attacked(b,k,en))return;
    for(const[dx,dy]of axis){let X=x+dx,Y=y+dy,n=1;while(this.ok(X,Y)&&!b[Y*14+X]){X+=dx;Y+=dy;n++}
      if(!this.ok(X,Y))continue;const r=b[Y*14+X];if(!r||r.c!==c||r.t!=='r'||r.m||n<3)continue;
      const s1=(y+dy)*14+x+dx,s2=(y+2*dy)*14+x+2*dx;if(this.attacked(b,s1,en)||this.attacked(b,s2,en))continue;
      out.push({f:k,t:s2,cast:{rf:Y*14+X,rt:s1}})}},
  make(S,m){const b=S.b.slice(),p=b[m.f],cap=b[m.t];b[m.t]={c:p.c,t:m.promo?'q':p.t,m:1};b[m.f]=null;
    if(m.cast){const r=b[m.cast.rf];b[m.cast.rf]=null;b[m.cast.rt]={c:r.c,t:'r',m:1}}
    return {b,cap}},
  legal(S,c){const en=this.enemies(S,c);return this.pseudo(S,c).filter(m=>{const {b}=this.make(S,m);const k=this.kingSq(b,c);return k>=0&&!this.attacked(b,k,en)})},

  /* ---------- Partie ---------- */
  G:null,sel:-1,drag:null,timer:null,rot:0,
  newGame(o){clearTimeout(this.timer);
    const seats=o.seats||{r:'h',b:'c',y:'c',g:'c'};
    this.G={b:this.initial(),turn:'r',alive:{r:1,b:1,y:1,g:1},teams:!!o.teams,seats,level:o.level||2,
      log:[],pts:{r:0,b:0,y:0,g:0},out:{},chk:{},quiet:0,over:null,last:null,undo:[],started:Date.now()};
    const h=this.ORDER.find(c=>seats[c]==='h');this.rot={r:0,b:1,y:2,g:3}[h||'r'];
    this.sel=-1;this.say('Neue Partie – '+(o.teams?'Teams: Rot + Gelb gegen Blau + Grün.':'jeder gegen jeden.')+' Rot beginnt.');
    this.save();this.render();this.next(true)},
  isHuman(c){return this.G.seats[c]==='h'},
  pname(c){return this.isHuman(c)?(this.ORDER.filter(x=>this.isHuman(x)).length>1?this.NAME[c]:'Du'):this.BOTS[c].name},
  say(t){this.msg=t},
  // Zug ausführen
  play(m,fromAI){const G=this.G,c=G.turn,p=G.b[m.f];
    if(this.isHuman(c))G.undo.push(JSON.stringify({b:G.b,turn:G.turn,alive:G.alive,log:G.log,pts:G.pts,out:G.out,chk:G.chk,quiet:G.quiet,last:G.last}));
    if(G.undo.length>60)G.undo.shift();
    const {b,cap}=this.make(G,m);G.b=b;G.last={f:m.f,t:m.t};
    const nm=this.notation(m,p,cap);
    if(cap&&cap.c!=='x')G.pts[c]+=this.VAL[cap.t];
    G.quiet=cap||p.t==='p'?0:G.quiet+1;
    let snd=m.cast?'castle':cap?'capture':'move',txt='';
    if(cap&&cap.t==='k'&&cap.c!=='x'){this.eliminate(cap.c,c,'König geschlagen');txt=this.pname(c)+' schlägt den König von '+this.NAME[cap.c]+'!';G.pts[c]+=20}
    // wer setzt wen ins Schach (für die Matt-Zuschreibung)
    for(const o of this.ORDER)if(o!==c&&G.alive[o]&&this.inCheck(G,o)){G.chk[o]=c;snd='check'}
    G.log.push({c,s:nm});Snd.play(snd);
    if(txt)this.say(txt);else this.say(this.pname(c)+' ('+this.NAME[c]+'): '+nm);
    this.sel=-1;this.save();this.next()},
  notation(m,p,cap){const sq=s=>'abcdefghijklmn'[s%14]+(14-((s/14)|0));
    if(m.cast){const d=Math.max(Math.abs(m.cast.rf%14-m.f%14),Math.abs(((m.cast.rf/14)|0)-((m.f/14)|0)));return d===3?'O-O':'O-O-O'}
    return this.LET[p.t]+sq(m.f)+(cap?'×':'–')+sq(m.t)+(m.promo?'=D':'')},
  eliminate(c,by,why){const G=this.G;if(!G.alive[c])return;G.alive[c]=0;G.out[c]=why+(by?' durch '+this.NAME[by]:'');
    for(let i=0;i<196;i++){const p=G.b[i];if(p&&p.c===c)G.b[i]={c:'x',t:p.t,m:1,was:c}}
    if(by&&why!=='aufgegeben')G.pts[by]+=20},
  winner(){const G=this.G,al=this.ORDER.filter(c=>G.alive[c]);
    if(G.teams){const ts=[...new Set(al.map(c=>this.team(c)))];if(ts.length===1)return {team:ts[0],cs:al}}
    else if(al.length===1)return {cs:al};return null},
  // nächsten Spieler bestimmen, Matt/Patt prüfen, Spielende erkennen, Computer ziehen lassen
  next(first){const G=this.G;if(G.over){this.render();return}
    if(!first){let i=this.ORDER.indexOf(G.turn);do{i=(i+1)%4}while(!G.alive[this.ORDER[i]]);G.turn=this.ORDER[i]}
    for(let guard=0;guard<4;guard++){
      const w=this.winner();if(w){this.finish(w);return}
      const c=G.turn;if(this.legal(G,c).length)break;
      const chk=this.inCheck(G,c);this.eliminate(c,chk?G.chk[c]:null,chk?'schachmatt':'patt');
      Snd.play('check');this.say(this.NAME[c]+(chk?' ist schachmatt'+(G.chk[c]?' (durch '+this.NAME[G.chk[c]]+')':''):' ist patt')+' und scheidet aus.');
      const w2=this.winner();if(w2){this.finish(w2);return}
      let i=this.ORDER.indexOf(c);do{i=(i+1)%4}while(!G.alive[this.ORDER[i]]);G.turn=this.ORDER[i]}
    if(G.quiet>=50*this.ORDER.filter(c=>G.alive[c]).length){this.finish({draw:'50 Runden ohne Schlagen oder Bauernzug'});return}
    if(!G.b.some(p=>p&&p.c!=='x'&&p.t!=='k')){this.finish({draw:'nur noch Könige'});return}
    this.save();this.render();
    if(!this.isHuman(G.turn)){const g=G;this.timer=setTimeout(()=>{if(this.G!==g||g.over||!document.body.classList.contains('four'))return;const m=this.ai(g,g.turn);if(m)this.play(m,true)},450+Math.random()*500)}},
  finish(w){const G=this.G;G.over=w;Snd.play('end');
    if(w.draw)this.say('Remis: '+w.draw+'.');
    else if(w.team)this.say('Team '+(w.team==='A'?'Rot + Gelb':'Blau + Grün')+' gewinnt!');
    else this.say(this.pname(w.cs[0])+' ('+this.NAME[w.cs[0]]+') gewinnt!');
    this.save();this.render()},
  resign(){const G=this.G;if(!G||G.over||!this.isHuman(G.turn))return;const c=G.turn;
    this.eliminate(c,null,'aufgegeben');this.say(this.pname(c)+' ('+this.NAME[c]+') gibt auf.');this.next()},
  undoMove(){const G=this.G;if(!G||!G.undo.length)return;clearTimeout(this.timer);const s=JSON.parse(G.undo.pop());Object.assign(G,s);G.over=null;this.sel=-1;this.say('Zug zurückgenommen.');this.save();this.render();if(!this.isHuman(G.turn))this.next(true)},

  /* ---------- KI: bewertet jeden Zug nach Material, Sicherheit, Schachs und Matt ---------- */
  hang(S,c){const b=S.b,en=this.enemies(S,c),own=S.teams?this.ORDER.filter(o=>this.friendly(S,c,o)&&S.alive[o]):[c];let sum=0;
    for(let s=0;s<196;s++){const p=b[s];if(!p||p.c!==c||p.t==='k')continue;const v=this.VAL[p.t],a=this.minAttacker(b,s,en);if(a===Infinity)continue;
      sum+=this.defended(b,s,own)?Math.max(0,v-a):v}
    return sum},
  // freie Fluchtfelder eines Königs (für das Mattsetzen im Endspiel)
  kmob(S,o){const b=S.b,k=this.kingSq(b,o);if(k<0)return 0;const x=k%14,y=(k/14)|0,en=this.enemies(S,o);let n=0;
    for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const X=x+dx,Y=y+dy;if(!this.ok(X,Y))continue;const q=b[Y*14+X];if(q&&this.friendly(S,o,q.c))continue;if(!this.attacked(b,Y*14+X,en))n++}return n},
  dist(a,b){return Math.abs(a%14-b%14)+Math.abs(((a/14)|0)-((b/14)|0))},
  defended(b,s,own){const p=b[s];b[s]=null;const r=this.minAttacker(b,s,own)<Infinity;b[s]=p;return r},
  ai(S,c){const L=this.legal(S,c);if(!L.length)return null;const lv=S.level,en=this.enemies(S,c);
    const noise=lv===1?2.5:lv===2?.7:.12,base=this.hang(S,c);let best=null,bs=-1e9;
    for(const m of L){const {b,cap}=this.make(S,m),S2={b,alive:S.alive,teams:S.teams};const p=S.b[m.f];let sc=0;
      if(cap)sc+=cap.c==='x'?.4:cap.t==='k'?60:this.VAL[cap.t];
      if(m.promo)sc+=8;if(m.cast)sc+=.6;
      const tx=m.t%14,ty=(m.t/14)|0,fx=m.f%14,fy=(m.f/14)|0,dc=(X,Y)=>Math.abs(X-6.5)+Math.abs(Y-6.5);
      if(p.t==='n'||p.t==='b')sc+=.06*(dc(fx,fy)-dc(tx,ty));
      if(p.t==='p')sc+=.05;if(p.t==='k'&&!m.cast)sc-=.25;if(p.t==='q'&&S.log.length<16)sc-=.2;
      if(lv>1||Math.random()<.4)sc-=.9*(this.hang(S2,c)-base*.5);
      for(const o of en){const k=this.kingSq(b,o);if(k<0)continue;if(lv>1)sc+=.15*(this.kmob(S,o)-this.kmob(S2,o))+(en.length===1?.04*(28-this.dist(m.t,k)):0);
        if(this.attacked(b,k,this.enemies(S2,o))){sc+=.35;
        if(lv>1&&!this.legal(S2,o).length)sc+=30}}
      sc+=(Math.random()-.5)*2*noise;if(sc>bs){bs=sc;best=m}}
    return best},

  /* ---------- Darstellung ---------- */
  view(x,y){for(let i=0;i<this.rot;i++){const t=x;x=y;y=13-t}return [x,y]},   // Brett -> Anzeige (gegen den Uhrzeigersinn)
  unview(x,y){for(let i=0;i<this.rot;i++){const t=y;y=x;x=13-t}return [x,y]},  // Anzeige -> Brett
  targets(s){const G=this.G;return this.legal(G,G.turn).filter(m=>m.f===s)},
  render(){const G=this.G,el=$('f4board');if(!G||!el)return;let h='';const T=this.sel>=0?this.targets(this.sel):[];
    const chk={};for(const c of this.ORDER)if(G.alive[c]&&this.inCheck(G,c))chk[this.kingSq(G.b,c)]=1;
    for(let vy=0;vy<14;vy++)for(let vx=0;vx<14;vx++){const[x,y]=this.unview(vx,vy);
      if(!this.ok(x,y)){h+='<i class="f4c"></i>';continue}
      const s=y*14+x,p=G.b[s],cl=['f4s'];if((x+y)%2)cl.push('d');
      if(G.last&&(s===G.last.f||s===G.last.t))cl.push('last');if(s===this.sel)cl.push('sel');if(chk[s])cl.push('chk');
      const t=T.find(m=>m.t===s);if(t)cl.push(p?'cap':'mv');
      h+='<button class="'+cl.join(' ')+'" data-s="'+s+'" aria-label="'+'abcdefghijklmn'[x]+(14-y)+(p?' '+(p.c==='x'?'grau':this.NAME[p.c])+' '+VAL[p.t]:'')+'">'+(p?'<i class="f4p'+(p.c==='x'?' dead':'')+'" style="background-image:'+this.pieceUrl(p.c,p.t)+'"></i>':'')+'</button>'}
    el.innerHTML=h;
    // Spieler
    $('f4players').innerHTML=this.ORDER.map(c=>{const on=!G.over&&G.turn===c,al=G.alive[c];
      return '<div class="f4pl'+(on?' on':'')+(al?'':' out')+'" style="--pc:'+this.HEX[c]+'">'+(this.isHuman(c)?'<span class="f4dot"></span>':'<span class="ava sm">'+avatar(this.BOTS[c].av)+'</span>')+
        '<span class="f4n"><b>'+esc(this.pname(c))+'</b><small>'+this.NAME[c]+(G.teams?' · Team '+(this.team(c)==='A'?'Rot/Gelb':'Blau/Grün'):'')+'</small></span>'+
        '<span class="f4st">'+(al?(on?'am Zug':G.pts[c]+' P'):esc(G.out[c]||'raus'))+'</span></div>'}).join('');
    let st;if(G.over)st=G.over.draw?'Remis':G.over.team?'Team '+(G.over.team==='A'?'Rot + Gelb':'Blau + Grün')+' gewinnt':this.pname(G.over.cs[0])+' gewinnt';
    else st=this.isHuman(G.turn)?(this.pname(G.turn)==='Du'?'Du bist am Zug':this.NAME[G.turn]+' ist am Zug'):this.pname(G.turn)+' denkt…';
    $('f4status').textContent=st;$('f4msg').textContent=this.msg||'';
    $('f4status').style.setProperty('--pc',G.over?'transparent':this.HEX[G.turn]);
    const lg=G.log.slice(-40);$('f4log').innerHTML=lg.length?lg.map(e=>'<span style="--pc:'+this.HEX[e.c]+'">'+esc(e.s)+'</span>').join(''):'<p class="empty">Noch keine Züge.</p>';
    $('f4log').scrollTop=1e6;
    $('f4resign').disabled=!!G.over||!this.isHuman(G.turn);$('f4undo').disabled=!G.undo.length;},
  save(){try{LS.set('chess.four',this.G)}catch(e){}},
  load(){const g=LS.get('chess.four',null);if(g&&g.b&&g.b.length===196&&!g.over){this.G=g;const h=this.ORDER.find(c=>g.seats[c]==='h');this.rot={r:0,b:1,y:2,g:3}[h||'r'];this.msg='Partie fortgesetzt.';return true}return false},
  open(){document.body.classList.add('four');store.view4=1;save();if(!this.G&&!this.load())this.newGame(this.opts());else{this.render();this.next(true)}scrollTo({top:0})},
  close(){clearTimeout(this.timer);document.body.classList.remove('four');store.view4=0;save();render()},
  opts(){return {seats:Object.assign({r:'h',b:'c',y:'c',g:'c'},store.f4seats||{}),teams:store.f4teams==='t',level:+(store.f4level||2)}},

  /* ---------- Eingabe: Klicken und Ziehen ---------- */
  sqAt(cx,cy){const r=$('f4board').getBoundingClientRect(),z=r.width/14,vx=Math.floor((cx-r.left)/z),vy=Math.floor((cy-r.top)/z);if(vx<0||vy<0||vx>13||vy>13)return -1;const[x,y]=this.unview(vx,vy);return this.ok(x,y)?y*14+x:-1},
  canMove(){const G=this.G;return G&&!G.over&&this.isHuman(G.turn)},
  tryMove(f,t){const m=this.targets(f).find(x=>x.t===t);if(m){this.play(m);return true}return false},
  tap(s){if(!this.canMove())return 'none';const G=this.G,p=G.b[s];
    if(this.sel>=0&&s!==this.sel&&this.tryMove(this.sel,s))return 'moved';
    if(p&&p.c===G.turn){this.sel=s;this.render();return 'sel'}
    this.sel=-1;this.render();return 'none'},
  bind(){const el=$('f4board');
    el.addEventListener('pointerdown',e=>{if(e.button!==0)return;const s=this.sqAt(e.clientX,e.clientY);if(s<0)return;const was=this.sel===s,r=this.tap(s);
      if(r==='sel'){this.drag={s,x:e.clientX,y:e.clientY,el:null,was,id:e.pointerId};try{el.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()}});
    el.addEventListener('pointermove',e=>{const d=this.drag;if(!d||e.pointerId!==d.id)return;
      if(!d.el){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;const src=el.querySelector('[data-s="'+d.s+'"] .f4p');if(!src)return;
        const z=el.clientWidth/14,w=document.createElement('i');w.className='f4p f4drag';w.style.width=w.style.height=z*1.15+'px';w.style.backgroundImage=src.style.backgroundImage;document.body.appendChild(w);d.el=w;src.style.opacity=.3}
      const z=d.el.offsetWidth;d.el.style.transform='translate('+(e.clientX-z/2)+'px,'+(e.clientY-z/2)+'px)'});
    const end=(e,cancel)=>{const d=this.drag;if(!d||e.pointerId!==d.id)return;this.drag=null;
      if(d.el){d.el.remove();const t=cancel?-1:this.sqAt(e.clientX,e.clientY);if(t>=0&&t!==d.s&&this.tryMove(d.s,t))return;this.render();return}
      if(d.was){this.sel=-1;this.render()}};
    el.addEventListener('pointerup',e=>end(e,false));el.addEventListener('pointercancel',e=>end(e,true));
    el.addEventListener('click',e=>{if(e.detail!==0)return;const b=e.target.closest('[data-s]');if(b)this.tap(+b.dataset.s)});
    $('f4back').addEventListener('click',()=>this.close());
    $('f4new').addEventListener('click',()=>{store.players=4;save();openNew()});
    $('f4resign').addEventListener('click',()=>this.resign());
    $('f4undo').addEventListener('click',()=>this.undoMove());
    $('f4rules').addEventListener('click',()=>modal('<h2>Regeln: 4-Spieler-Schach</h2><ul class="f4rl">'+
      ['Kreuzförmiges Brett mit 14×14 Feldern. Gezogen wird im Uhrzeigersinn: Rot, Blau, Gelb, Grün.',
       'Figuren ziehen wie im normalen Schach. Bauern laufen von ihrer Seite weg und werden auf der Mittellinie (ihrer 8. Reihe) zur Dame. Kein en passant.',
       'Rochade wie gewohnt: König zwei Felder Richtung Turm.',
       'Du darfst deinen König nicht im Schach lassen. Hast du am Zug keinen legalen Zug mehr, scheidest du aus – egal ob Matt oder Patt.',
       'Steht ein König im Schach und ein anderer Spieler ist vorher dran, darf der den König schlagen – dann ist dieser Spieler sofort raus.',
       'Figuren ausgeschiedener Spieler werden grau: Sie ziehen nicht mehr, blockieren aber und dürfen geschlagen werden.',
       'Punkte: Wert der geschlagenen Figuren (Bauer 1, Springer 3, Läufer 3,5, Turm 5, Dame 9), +20 fürs Mattsetzen. Gewinner ist, wer zuletzt übrig ist.',
       'Teams: Rot und Gelb gegen Blau und Grün. Partner schlagen sich nicht und gewinnen gemeinsam.',
       'Remis nach 50 Runden ohne Schlagen oder Bauernzug oder wenn nur noch Könige übrig sind.'].map(t=>'<li>'+t+'</li>').join('')+
      '</ul><p class="empty">Es gibt viele Varianten von 4-Spieler-Schach; dies sind die Regeln dieser App. Die Computer-Gegner nutzen eine eigene einfache KI (Stockfish kann kein 4-Spieler-Schach).</p><div class="row"><button class="b" data-act="x">Schließen</button></div>',()=>closeModal()));
  }
};
