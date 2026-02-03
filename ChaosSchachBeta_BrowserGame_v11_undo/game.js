// ChaosSchach Beta (v2) - Unicode chess icons (no images)

const ICONS = {
  w: { P:"♙", N:"♘", B:"♗", R:"♖", Q:"♕", K:"♔" },
  b: { P:"♟", N:"♞", B:"♝", R:"♜", Q:"♛", K:"♚" },
};

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const logEl = document.getElementById("log");
const actionBoxEl = document.getElementById("actionBox");
const modalEl = document.getElementById("modal");
const modalCardEl = document.getElementById("modalCard");


function animSquare(x,y,cls){
  const el = squareEl(x,y);
  if(!el) return;
  el.classList.add(cls);
  setTimeout(()=>el.classList.remove(cls), 360);
}
function animBoardShake(){
  boardEl.classList.add("anim-shake");
  setTimeout(()=>boardEl.classList.remove("anim-shake"), 260);
}

let flip = false;

function log(msg){
  const t = new Date().toLocaleTimeString();
  logEl.textContent = `[${t}] ${msg}\n` + logEl.textContent;
}
function inBounds(x,y){ return x>=0 && x<8 && y>=0 && y<8; }
function key(x,y){ return `${x},${y}`; }

let S;

// --- Undo/Redo (v11 -> v11+undo) ---
function deepClone(obj){
  if(typeof structuredClone==="function") return structuredClone(obj);
  return JSON.parse(JSON.stringify(obj));
}
function pushHistory(){
  if(!S.history) S.history=[];
  if(!S.future) S.future=[];
  S.history.push(deepClone({
    turn:S.turn,
    kingHasJumped:S.kingHasJumped,
    chain:S.chain,
    pending:S.pending,
    board:S.board
  }));
  // any new move invalidates redo stack
  S.future.length = 0;
}
function restoreSnapshot(snap){
  S.turn = snap.turn;
  S.kingHasJumped = snap.kingHasJumped;
  S.chain = snap.chain;
  S.pending = snap.pending;
  S.board = snap.board;
}


function newGame(){
  S = {
    turn: "w",
    kingHasJumped: { w:false, b:false },
    chain: null,
    pending: null,
    board: {},
    history: [],
    future: []
  };

  const back = ["R","N","B","Q","K","B","N","R"];
  for(let x=0;x<8;x++){
    S.board[key(x,6)] = {c:"w", t:"P", moved:false, frozen:false};
    S.board[key(x,1)] = {c:"b", t:"P", moved:false, frozen:false};
    S.board[key(x,7)] = {c:"w", t:back[x], moved:false};
    S.board[key(x,0)] = {c:"b", t:back[x], moved:false};
  }
  render();
  setStatus();
  log("Neues Spiel gestartet.");
}

function setStatus(extra=""){
  const chainTxt = S.chain ? ` | Kettenzug: ${S.chain.c}${S.chain.t} muss weiterziehen` : "";
  statusEl.textContent = `Am Zug: ${S.turn==="w"?"Weiß":"Schwarz"}${chainTxt}${extra?(" | "+extra):""}`;
}

function pieceAt(x,y){ return S.board[key(x,y)] || null; }
function movePiece(fromX,fromY,toX,toY){
  const p = pieceAt(fromX,fromY);
  delete S.board[key(fromX,fromY)];
  S.board[key(toX,toY)] = p;
  p.moved = true;
}
function removePiece(x,y){ delete S.board[key(x,y)]; }

function countPieces(){
  let w=0,b=0;
  for(const k in S.board){
    if(S.board[k].c==="w") w++; else b++;
  }
  return {w,b};
}
function checkEnd(){
  const {w,b} = countPieces();
  if(w===0 && b===0) return {over:true, result:"Unentschieden (0/0)"};
  if(w===0) return {over:true, result:"Schwarz gewinnt (Weiß=0)"};
  if(b===0) return {over:true, result:"Weiß gewinnt (Schwarz=0)"};
  return {over:false};
}

function explode(cx,cy){
  animBoardShake();
  for(let dy=-1; dy<=1; dy++){
    for(let dx=-1; dx<=1; dx++){
      const x=cx+dx, y=cy+dy;
      if(inBounds(x,y)) animSquare(x,y,'anim-boom');
      if(inBounds(x,y) && pieceAt(x,y)) removePiece(x,y);
    }
  }
}

function squareEl(x,y){
  return boardEl.querySelector(`.square[data-x="${x}"][data-y="${y}"]`);
}

function clearHighlights(){
  document.querySelectorAll(".square").forEach(s=>{
    s.classList.remove("highlight","target","attack");
  });
}

function render(){
  boardEl.innerHTML = "";
  for(let y=0;y<8;y++){
    for(let x=0;x<8;x++){
      const sq = document.createElement("div");
      sq.className = "square " + (((x+y)%2===0) ? "light" : "dark");
      const rx = flip ? (7-x) : x;
      const ry = flip ? (7-y) : y;
      sq.dataset.x = rx;
      sq.dataset.y = ry;
      sq.addEventListener("click", onSquareClick);
      sq.addEventListener("dblclick", onSquareDblClick);

      const p = pieceAt(rx,ry);
      if(p){
        const img = document.createElement("img");
        img.className = "pieceImg";
        const map = {P:"Bauer",N:"Springer",B:"Laeufer",R:"Turm",Q:"Dame",K:"Koenig"};
        img.alt = (p.c==="w"?"weiss ":"schwarz ") + map[p.t];
        img.src = `assets/${map[p.t]}_${p.c==="w"?"weiss":"schwarz"}_1.png`;
        sq.appendChild(img);
      }
      boardEl.appendChild(sq);
    }
  }
}

function showActions(text){ actionBoxEl.textContent = text || "—"; }

function beginModal(html){
  modalCardEl.innerHTML = html;
  modalEl.classList.remove("hidden");
}
function endModal(){
  modalEl.classList.add("hidden");
  modalCardEl.innerHTML = "";
}

function requestPromotion(x,y,color,reason){
  S.pending = {type:"promotion", x,y, color, reason};
  const opts = ["Q","R","B","N","K"];
  let html = `<div class="modalTitle">Beförderung (${color==="w"?"Weiß":"Schwarz"})</div>
  <div>Wähle Figur:</div>
  <div class="modalGrid">
    ${opts.map(t=>`<button class="choice" data-prom="${t}">${ICONS[color][t]} (${t})</button>`).join("")}
  </div>
  <div class="small">${reason||""}</div>`;
  beginModal(html);
  modalCardEl.querySelectorAll("[data-prom]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const t = btn.dataset.prom;
      const p = pieceAt(x,y);
      if(p && p.c===color && p.t==="P"){
        p.t = t;
        p.frozen = false;
        log(`Promotion: ${color}${t} @ ${x},${y}`);
      }
      S.pending = null;
      endModal(); S.chain=null; toggleTurn(); log('Beförderung beendet -> Zugwechsel.'); finalizeTurnIfPossible();
      render();
      setStatus();
    });
  });
}

function requestQueenSwap(qx,qy){
  S.pending = {type:"queenSwap", qx,qy};
  showActions("Dame hat geschlagen: wähle eigene Figur zum Positionstausch.");
  clearHighlights();
  document.querySelectorAll(".square").forEach(sq=>{
    const x = parseInt(sq.dataset.x,10);
    const y = parseInt(sq.dataset.y,10);
    const p = pieceAt(x,y);
    if(p && p.c===S.turn) sq.classList.add("target");
  });
}

function requestRookThrow(rx,ry){
  S.pending = {type:"rookThrow", rx,ry};
  showActions("Turm muss werfen: wähle Zielfeld (bis 2 Felder orthogonal). Treffer -> Explosion, leer -> neuer stillstehender Bauer.");
  clearHighlights();
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  for(const [dx,dy] of dirs){
    for(let step=1; step<=2; step++){
      const tx=rx+dx*step, ty=ry+dy*step;
      if(!inBounds(tx,ty)) continue;
      squareEl(tx,ty)?.classList.add(pieceAt(tx,ty) ? "attack" : "target");
    }
  }
}

function toggleTurn(){ S.turn = (S.turn==="w") ? "b" : "w"; }

function finalizeTurnIfPossible(){
  const end = checkEnd();
  if(end.over){
    setStatus(end.result);
    beginModal(`<div class="modalTitle">Spielende</div><div>${end.result}</div><div class="small">Neu starten für weiteres Spiel.</div>`);
  }
}

function describePiece(p){
  const map = {
    P: p.frozen ? "Bauer (stillstehend; Doppelklick: Explosion)" : "Bauer (Doppelklick: Explosion)",
    N:"Springer (Zwischenfeld belegt -> Extra-Zug)",
    B:"Läufer/Rakete (ignoriert Blockaden)",
    R:"Turm (Schlag -> Pflichtwurf)",
    Q:"Dame (Schlag -> Tausch)",
    K:"König (Sprung -> Extra-Zug; Shadowstep nach erstem Sprung; Shadowstep -> Extra-Zug)"
  };
  return `${p.c==="w"?"Weiß":"Schwarz"} ${map[p.t] || p.t}`;
}

function genMovesFor(x,y){
  const p = pieceAt(x,y);
  if(!p) return [];
  if(S.chain && !(S.chain.x===x && S.chain.y===y && S.chain.c===p.c && S.chain.t===p.t)) return [];
  if(p.c!==S.turn) return [];

  const moves = [];
  const c = p.c, t = p.t;
  const enemy = (cc)=> (cc && cc!==c);

  if(t==="P"){
    if(p.frozen) return moves; // NEW RULE

    const dir = (c==="w") ? -1 : 1;
    if(inBounds(x,y+dir) && !pieceAt(x,y+dir)){
      moves.push({x, y:y+dir, kind:"move"});
      const startRank = (c==="w") ? 6 : 1;
      if(y===startRank && !pieceAt(x,y+2*dir)){
        moves.push({x, y:y+2*dir, kind:"move2"});
      }
    }
    for(const dx of [-1,1]){
      const tx=x+dx, ty=y+dir;
      if(inBounds(tx,ty) && enemy(pieceAt(tx,ty)?.c)){
        moves.push({x:tx,y:ty,kind:"cap"});
      }
    }
  }

  if(t==="N"){
    const deltas = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
    for(const [dx,dy] of deltas){
      const tx=x+dx, ty=y+dy;
      if(!inBounds(tx,ty)) continue;
      const occ = pieceAt(tx,ty);
      if(!occ || occ.c!==c){
        let bx=x, by=y;
        if(Math.abs(dx)===2 && Math.abs(dy)===1){ bx = x + Math.sign(dx); by = y; }
        else { bx = x; by = y + Math.sign(dy); }
        const jumped = inBounds(bx,by) && !!pieceAt(bx,by);
        moves.push({x:tx,y:ty,kind:occ?"cap":"move", meta:{jumped}});
      }
    }
  }

  if(t==="B"){
    const dirs = [[1,1],[1,-1],[-1,1],[-1,-1]];
    for(const [dx,dy] of dirs){
      for(let step=1; step<8; step++){
        const tx=x+dx*step, ty=y+dy*step;
        if(!inBounds(tx,ty)) break;
        const occ = pieceAt(tx,ty);
        if(!occ) moves.push({x:tx,y:ty,kind:"move"});
        else if(occ.c!==c) moves.push({x:tx,y:ty,kind:"cap"});
      }
    }
  }

  if(t==="R"){
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    for(const [dx,dy] of dirs){
      for(let step=1; step<8; step++){
        const tx=x+dx*step, ty=y+dy*step;
        if(!inBounds(tx,ty)) break;
        const occ = pieceAt(tx,ty);
        if(!occ) moves.push({x:tx,y:ty,kind:"move"});
        else { if(occ.c!==c) moves.push({x:tx,y:ty,kind:"cap"}); break; }
      }
    }
  }

  if(t==="Q"){
    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    for(const [dx,dy] of dirs){
      for(let step=1; step<8; step++){
        const tx=x+dx*step, ty=y+dy*step;
        if(!inBounds(tx,ty)) break;
        const occ = pieceAt(tx,ty);
        if(!occ) moves.push({x:tx,y:ty,kind:"move"});
        else { if(occ.c!==c) moves.push({x:tx,y:ty,kind:"cap"}); break; }
      }
    }
  }

  if(t==="K"){
    for(let dx=-1; dx<=1; dx++){
      for(let dy=-1; dy<=1; dy++){
        if(dx===0 && dy===0) continue;
        let tx=x+dx, ty=y+dy;
        const oob = !(tx>=0 && tx<8 && ty>=0 && ty<8);
        if(oob){
          if(S.kingHasJumped[c]){ tx=(tx+8)%8; ty=(ty+8)%8; }
          else continue;
        }
        const occ = pieceAt(tx,ty);
        if(!occ || occ.c!==c){
          const ax=x+dx, ay=y+dy; const shadowAdj = (!oob && false) ? false : (inBounds(ax,ay) && !!pieceAt(ax,ay));
          moves.push({x:tx,y:ty,kind:occ?"cap":"move", meta:{shadow:oob && S.kingHasJumped[c], shadowAdj}});
        }
      }
    }
    for(let dx=-1; dx<=1; dx++){
      for(let dy=-1; dy<=1; dy++){
        if(dx===0 && dy===0) continue;
        const ax=x+dx, ay=y+dy;
        const bx=x+2*dx, by=y+2*dy;
        if(!inBounds(ax,ay) || !inBounds(bx,by)) continue;
        if(pieceAt(ax,ay) && (!pieceAt(bx,by) || pieceAt(bx,by).c!==c)){
          moves.push({x:bx,y:by,kind:pieceAt(bx,by)?"cap":"move", meta:{jump:true}});
        }
      }
    }
  }

  return moves;
}

let selected = null;
let legalTargets = [];

function onSquareDblClick(ev){
  if(S.pending) return;
  const x = parseInt(ev.currentTarget.dataset.x,10);
  const y = parseInt(ev.currentTarget.dataset.y,10);
  const p = pieceAt(x,y);
  if(!p) return;
  if(p.t!=="P") return;
  if(p.c!==S.turn) return;

  log(`Bauer-Explosion durch Doppelklick @ ${x},${y}`);
  explode(x,y);
  S.chain = null;
  toggleTurn();
  finalizeTurnIfPossible();
  render();
  setStatus();
}

function onSquareClick(ev){
  const x = parseInt(ev.currentTarget.dataset.x,10);
  const y = parseInt(ev.currentTarget.dataset.y,10);

  if(S.pending){
    if(S.pending.type==="queenSwap"){
      const p = pieceAt(x,y);
      if(!p || p.c!==S.turn) return;
      const {qx,qy} = S.pending;
      const q = pieceAt(qx,qy);
      if(!q || q.c!==S.turn || q.t!=="Q") return;
      const aKey = key(qx,qy), bKey = key(x,y);
      S.board[aKey] = p; S.board[bKey] = q;
      log(`Dame tauscht Position mit ${p.t} @ ${x},${y}`);
      S.pending = null; showActions(""); clearHighlights();

      const swappedPawn = pieceAt(qx,qy);
      if(swappedPawn && swappedPawn.t==="P"){
        const promoRank = swappedPawn.c==="w" ? 0 : 7;
        if(qy===promoRank){
          requestPromotion(qx,qy, swappedPawn.c, "Damen-Tausch auf Endreihe.");
          render(); setStatus("Promotion"); return;
        }
      }
      finalizeTurnIfPossible();
      render(); setStatus(); return;
    }
    if(S.pending.type==="rookThrow"){
      const {rx,ry} = S.pending;
      const r = pieceAt(rx,ry);
      if(!r || r.c!==S.turn || r.t!=="R") return;

      const dx = x-rx, dy = y-ry;
      const ok = (((Math.abs(dx)===1 || Math.abs(dx)===2) && dy===0) || ((Math.abs(dy)===1 || Math.abs(dy)===2) && dx===0));
      if(!ok) return;

      const occ = pieceAt(x,y);
      if(occ){
        log(`Turm wirft Bauer auf ${x},${y} (Treffer) -> Explosion`);
        explode(x,y);
      }else{
        S.board[key(x,y)] = {c:S.turn, t:"P", moved:true, frozen:true}; // NEW
        log(`Turm wirft Bauer auf ${x},${y} (leer) -> neuer stillstehender Bauer`);
        const promoRank = (S.turn==="w") ? 0 : 7;
        if(y===promoRank){
          S.pending = null; showActions(""); clearHighlights();
          requestPromotion(x,y, S.turn, "Turm-Wurf-Bauer landet auf Endreihe.");
          render(); setStatus("Promotion"); return;
        }
      }
      S.pending = null; showActions(""); clearHighlights();
      finalizeTurnIfPossible();
      render(); setStatus(); return;
    }
    return;
  }

  const p = pieceAt(x,y);
  if(!selected){
    if(!p) return;
    if(p.c!==S.turn) return;
    selected = {x,y};
    legalTargets = genMovesFor(x,y);
    clearHighlights();
    squareEl(x,y)?.classList.add("highlight");
    for(const m of legalTargets){
      squareEl(m.x,m.y)?.classList.add(m.kind==="cap" ? "attack" : "target");
    }
    showActions(describePiece(p));
    setStatus();
    return;
  }else{
    const m = legalTargets.find(mm=>mm.x===x && mm.y===y);
    if(!m){
      if(p && p.c===S.turn){
        selected=null; legalTargets=[]; clearHighlights(); showActions("");
        onSquareClick(ev);
      }
      return;
    }
    performMove(selected.x, selected.y, x, y, m);
    selected=null; legalTargets=[]; clearHighlights();
    render(); setStatus();
  }
}

function performMove(fx,fy,tx,ty, moveObj){
  pushHistory();
  const p = pieceAt(fx,fy);
  const dest = pieceAt(tx,ty);
  const wasCapture = !!dest;

  if(dest && dest.c!==p.c) removePiece(tx,ty);
  movePiece(fx,fy,tx,ty);

  animSquare(tx,ty, wasCapture ? 'anim-cap' : 'anim-move');
  if(p.t==="K"){
    const didJump = !!moveObj.meta?.jump;
    if(didJump){
      if(!S.kingHasJumped[p.c]){
        S.kingHasJumped[p.c]=true;
        log(`König-Sprung aktiviert Schattenschritt für ${p.c==="w"?"Weiß":"Schwarz"}
  // v7: shadowstep also grants extra move (chain)
  const didShadow = !!moveObj.meta?.shadow;
  if(didShadow){
    S.chain = {x:tx,y:ty,c:p.c,t:"K"};
    log("König Shadowstep -> Extra-Zug (Kette).");
    showActions("König Extra-Zug nach Shadowstep: wähle nächsten Königszug.");
    return;
  }
.`);
      }
      S.chain = {x:tx,y:ty,c:p.c,t:"K"};
      log("König hat übersprungen -> Extra-Zug (Kette).");
      showActions("König Extra-Zug: wähle nächsten Königszug.");
      return;
    }
  }

  if(p.t==="N"){
    if(moveObj.meta?.jumped){
      S.chain = {x:tx,y:ty,c:p.c,t:"N"};
      log("Springer Zwischenfeld belegt -> Extra-Zug (Kette).");
      showActions("Springer Extra-Zug: wähle nächsten Springerzug.");
      return;
    }
  }

  if(p.t==="R" && wasCapture){
    log("Turm hat geschlagen -> Pflichtwurf.");
    S.chain = null;
    requestRookThrow(tx,ty);
    return;
  }

  if(p.t==="Q" && wasCapture){
    requestQueenSwap(tx,ty);
    return;
  }

  if(p.t==="P"){
    const promoRank = (p.c==="w") ? 0 : 7;
    if(ty===promoRank){
      requestPromotion(tx,ty,p.c,"Bauer erreicht Endreihe.");
      return;
    }
  }

  if(S.chain){
    S.chain=null;
    toggleTurn();
    log("Kettenzug beendet -> Zugwechsel.");
  }else{
    toggleTurn();
  }
  finalizeTurnIfPossible();
}

// Buttons
document.getElementById("btnNew").addEventListener("click", ()=>{ endModal(); newGame(); });
document.getElementById("btnFlip").addEventListener("click", ()=>{ flip=!flip; render(); });

document.getElementById("btnUndo").addEventListener("click", ()=>{
  if(!S.history || S.history.length===0) return;
  const snap = S.history.pop();
  S.future.push(deepClone({
    turn:S.turn,
    kingHasJumped:S.kingHasJumped,
    chain:S.chain,
    pending:S.pending,
    board:S.board
  }));
  restoreSnapshot(snap);
  render();
  setStatus((S.turn==="w"?"Weiß":"Schwarz") + " am Zug (Undo)");
});
document.getElementById("btnRedo").addEventListener("click", ()=>{
  if(!S.future || S.future.length===0) return;
  const snap = S.future.pop();
  S.history.push(deepClone({
    turn:S.turn,
    kingHasJumped:S.kingHasJumped,
    chain:S.chain,
    pending:S.pending,
    board:S.board
  }));
  restoreSnapshot(snap);
  render();
  setStatus((S.turn==="w"?"Weiß":"Schwarz") + " am Zug (Redo)");
});

// Start
newGame();
