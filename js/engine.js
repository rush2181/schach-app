/* ---------- Stockfish: Spiel-Engine und Analyse-Warteschlange ---------- */
const SF_SRC='https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';
function sfWorker(){if(window.SF_LOCAL)return new Worker(window.SF_LOCAL);return new Worker(URL.createObjectURL(new Blob(['importScripts("'+SF_SRC+'");'],{type:'application/javascript'})))}
const MATE=100000;
const Ana={w:null,ready:false,q:[],job:null,ignore:0,lines:[],
  init(){try{this.w=sfWorker();this.w.onmessage=e=>this.msg(String(e.data));this.w.onerror=()=>{this.failed=true;onAnaFail()};this.w.postMessage('uci')}catch(e){this.failed=true}},
  msg(l){
    if(l==='uciok'){this.w.postMessage('setoption name UCI_Chess960 value true');this.w.postMessage('isready')}
    else if(l==='readyok'&&!this.ready){this.ready=true;this.next()}
    else if(l.startsWith('info')&&this.job&&!this.ignore&&/ pv /.test(l)){
      const k=+(l.match(/multipv (\d+)/)||[0,1])[1],m=l.match(/score (cp|mate) (-?\d+)/);if(!m)return;
      let v=m[1]==='cp'?+m[2]:(+m[2]>0?MATE-+m[2]:-MATE-+m[2]);if(this.job.P.turn==='b')v=-v;
      this.lines[k-1]={cp:v,mate:m[1]==='mate'?(this.job.P.turn==='b'?-m[2]:+m[2]):null,pv:l.split(' pv ')[1].trim().split(' '),depth:+(l.match(/depth (\d+)/)||[0,0])[1]};
      if(this.job.onInfo)this.job.onInfo(this.lines.filter(Boolean));
    }
    else if(l.startsWith('bestmove')){
      if(this.ignore>0){this.ignore--;return}
      const j=this.job;this.job=null;
      if(j)j.res({lines:this.lines.filter(Boolean),best:l.split(' ')[1]});
      this.next();
    }
  },
  // P: Stellung; opts: {depth,movetime,multipv,group,prio,onInfo}
  run(P,o={}){return new Promise((res,rej)=>{
    if(!legal(P).length){const v=inCheck(P,P.turn)?(P.turn==='w'?-MATE:MATE):0;return res({lines:[{cp:v,mate:inCheck(P,P.turn)?0:null,pv:[]}],best:null,terminal:true})}
    const j={P,o,res,rej,group:o.group||'misc',onInfo:o.onInfo};
    if(o.prio)this.q.unshift(j);else this.q.push(j);this.next()})},
  next(){
    if(!this.ready||this.job)return;const j=this.q.shift();if(!j)return;
    this.job=j;this.lines=[];
    this.w.postMessage('setoption name MultiPV value '+(j.o.multipv||1));
    this.w.postMessage('position fen '+fen(j.P));
    this.w.postMessage('go depth '+(j.o.depth||12)+' movetime '+(j.o.movetime||1200));
  },
  cancel(group){
    this.q=this.q.filter(j=>{if(j.group===group){j.rej(new Error('abgebrochen'));return false}return true});
    if(this.job&&this.job.group===group){this.w.postMessage('stop');this.ignore++;this.job.rej(new Error('abgebrochen'));this.job=null;setTimeout(()=>this.next(),0)}
  },
  busy(){return !!this.job||this.q.length>0}
};
const Eng={w:null,ready:false,thinking:false,ignore:0,cb:null,
  init(){try{this.w=sfWorker();this.w.onmessage=e=>this.msg(String(e.data));
    this.w.onerror=()=>{$('status').textContent='Stockfish konnte nicht geladen werden';$('sub').textContent='Bitte die Seite neu laden.'};this.w.postMessage('uci')}
    catch(e){$('status').textContent='Stockfish konnte nicht gestartet werden'}},
  msg(l){
    if(l==='uciok'){this.w.postMessage('setoption name UCI_Chess960 value true');this.w.postMessage('isready')}
    else if(l==='readyok'&&!this.ready){this.ready=true;onEngineReady()}
    else if(l.startsWith('bestmove')){if(this.ignore>0){this.ignore--;return}this.thinking=false;const cb=this.cb;this.cb=null;if(cb)cb(l.split(' ')[1])}
  },
  go(startFen,moves,lv,cb){this.thinking=true;this.cb=cb;
    this.w.postMessage('setoption name Skill Level value '+lv.s);
    this.w.postMessage('position fen '+startFen+(moves.length?' moves '+moves.join(' '):''));
    this.w.postMessage('go movetime '+lv.t+' depth '+lv.d)},
  cancel(){if(this.thinking){this.w.postMessage('stop');this.ignore++;this.thinking=false;this.cb=null}},
  newGame(){if(this.ready)this.w.postMessage('ucinewgame')}
};
