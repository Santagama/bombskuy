// =============================================
// BOMBSKUY - LKS Jawa Timur 2026
// Vanilla JS (No ES6 modules) - sesuai modul
// =============================================

// === KONSTANTA ===
var TILE = 40, COLS = 20, ROWS = 15;
var CW = COLS * TILE, CH = ROWS * TILE; // canvas 800x600

// Tipe tile
var EMPTY = 0, STONE = 1, BRICK = 2;

// Tipe item
var I_NONE = 0, I_HEART = 1, I_TNT = 2, I_ICE = 3;

// === DATA GAME ===
var state = {
  name:'', diff:'easy', hearts:3,
  walls:0, tnt:0, ice:0, secs:0,
  range:1, running:false, paused:false, timer:null
};

var map=[], items=[], player={}, dogs=[], bombs=[], exps=[];
var keys={}, canvas, ctx, raf;

// === BANGUN PETA ===
function buildMap() {
  map=[]; items=[];
  for (var r=0; r<ROWS; r++) {
    map[r]=[]; items[r]=[];
    for (var c=0; c<COLS; c++) {
      // border & pilar batu
      if (r==0||r==ROWS-1||c==0||c==COLS-1 || (r%2==0&&c%2==0)) {
        map[r][c]=STONE;
      }
      // zona aman spawn pemain (pojok kiri atas)
      else if ((r==1&&c<=2)||(r==2&&c==1)) {
        map[r][c]=EMPTY;
      }
      // bata acak 60%
      else if (Math.random()<0.6) {
        map[r][c]=BRICK; items[r][c]=randItem();
      } else {
        map[r][c]=EMPTY; items[r][c]=I_NONE;
      }
    }
  }
}

function randItem() {
  var n=Math.random();
  return n<0.15 ? I_HEART : n<0.30 ? I_TNT : n<0.40 ? I_ICE : I_NONE;
}

// === INIT ENTITAS ===
function initPlayer() {
  player = {
    x:1, y:1, px:TILE, py:TILE,
    moving:false, anim:0, tick:0,
    frozen:false, frozenT:0,
    hurt:false, hurtT:0,
    inv:false, invT:0,
    alive:true
  };
}

function initDogs(n) {
  dogs=[];
  var spots=[{x:18,y:13},{x:18,y:1},{x:1,y:13}];
  for (var i=0; i<n; i++) {
    dogs.push({
      x:spots[i].x, y:spots[i].y,
      px:spots[i].x*TILE, py:spots[i].y*TILE,
      tick:0, delay:20+Math.floor(Math.random()*20),
      alive:true
    });
  }
}

// === MULAI GAME ===
function startGame() {
  state.hearts=3; state.walls=0; state.tnt=0; state.ice=0;
  state.secs=0; state.range=1; state.running=true; state.paused=false;
  bombs=[]; exps=[];

  buildMap();
  initPlayer();
  initDogs({easy:1,medium:2,hard:3}[state.diff]);

  canvas = document.getElementById('gameCanvas');
  canvas.width=CW; canvas.height=CH;
  ctx = canvas.getContext('2d');

  clearInterval(state.timer);
  state.timer = setInterval(function() {
    if (state.running && !state.paused) { state.secs++; updateHUD(); }
  }, 1000);

  updateHUD();
  showScreen('game');
  loop();
}

// === GAME LOOP ===
function loop() {
  if (!state.running) return;
  if (!state.paused) { update(); render(); }
  raf = requestAnimationFrame(loop);
}

// === UPDATE ===
function update() {
  updatePlayer();
  updateDogs();
  updateBombs();
  updateExps();
  checkHit();
}

function updatePlayer() {
  if (!player.alive) return;

  // invincible countdown
  if (player.inv) { if(--player.invT<=0) player.inv=false; }

  // frozen countdown - tidak bisa gerak
  if (player.frozen) {
    if (--player.frozenT<=0) player.frozen=false;
    return;
  }

  // hurt countdown
  if (player.hurt) { if(--player.hurtT<=0) player.hurt=false; }

  // gerakan
  var dx=0, dy=0;
  if (keys['ArrowLeft'] ||keys['a']||keys['A']) dx=-1;
  else if (keys['ArrowRight']||keys['d']||keys['D']) dx= 1;
  else if (keys['ArrowUp']  ||keys['w']||keys['W']) dy=-1;
  else if (keys['ArrowDown'] ||keys['s']||keys['S']) dy= 1;

  if (dx||dy) {
    var nx=player.x+dx, ny=player.y+dy;
    if (canWalk(nx,ny)) {
      player.x=nx; player.y=ny;
      player.px=nx*TILE; player.py=ny*TILE;
      player.moving=true;
      if (++player.tick%8==0) player.anim=1-player.anim;
    } else { player.moving=false; }
    grabItem(nx,ny);
  } else {
    player.moving=false; player.anim=0;
  }
}

function canWalk(x,y) {
  if (x<0||x>=COLS||y<0||y>=ROWS||map[y][x]!==EMPTY) return false;
  for (var i=0;i<bombs.length;i++) if (bombs[i].x==x&&bombs[i].y==y) return false;
  return true;
}

function grabItem(x,y) {
  if (!items[y]||items[y][x]==null||items[y][x]==I_NONE) return;
  var it=items[y][x];
  if (it==I_HEART) { if(--state.hearts<=0){triggerGO();return;} }
  else if (it==I_TNT)  { state.tnt++;  state.range=Math.min(state.range*2,8); }
  else if (it==I_ICE)  { state.ice++;  player.frozen=true; player.frozenT=300; }
  items[y][x]=I_NONE;
  updateHUD();
}

// === ANJING AI - mencari pemain ===
function updateDogs() {
  for (var i=0;i<dogs.length;i++) {
    var d=dogs[i];
    if (!d.alive) continue;
    if (++d.tick<d.delay) continue;
    d.tick=0;

    var dx=player.x-d.x, dy=player.y-d.y;
    var moves=[];
    // prioritas menuju pemain
    if (Math.abs(dx)>=Math.abs(dy)) {
      moves.push({x:d.x+Math.sign(dx),y:d.y});
      moves.push({x:d.x,y:d.y+Math.sign(dy)});
    } else {
      moves.push({x:d.x,y:d.y+Math.sign(dy)});
      moves.push({x:d.x+Math.sign(dx),y:d.y});
    }
    // fallback 4 arah
    [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}].forEach(function(v){
      moves.push({x:d.x+v.x,y:d.y+v.y});
    });

    for (var m=0;m<moves.length;m++) {
      var nx=moves[m].x, ny=moves[m].y;
      if (nx>=0&&nx<COLS&&ny>=0&&ny<ROWS&&map[ny][nx]==EMPTY) {
        d.x=nx; d.y=ny; d.px=nx*TILE; d.py=ny*TILE; break;
      }
    }
  }
}

// === BOM ===
function placeBomb() {
  for (var i=0;i<bombs.length;i++) if(bombs[i].x==player.x&&bombs[i].y==player.y) return;
  bombs.push({x:player.x, y:player.y, timer:300, range:state.range});
}

function updateBombs() {
  for (var i=bombs.length-1;i>=0;i--) {
    if (--bombs[i].timer<=0) { explode(bombs[i]); bombs.splice(i,1); }
  }
}

function explode(b) {
  var cells=[{x:b.x,y:b.y}];
  var dirs=[{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}];

  for (var d=0;d<dirs.length;d++) {
    for (var i=1;i<=b.range;i++) {
      var nx=b.x+dirs[d].dx*i, ny=b.y+dirs[d].dy*i;
      if (nx<0||nx>=COLS||ny<0||ny>=ROWS||map[ny][nx]==STONE) break;
      cells.push({x:nx,y:ny});
      if (map[ny][nx]==BRICK) { map[ny][nx]=EMPTY; state.walls++; updateHUD(); break; }
    }
  }

  for (var j=0;j<cells.length;j++) {
    var cx=cells[j].x, cy=cells[j].y;
    exps.push({x:cx,y:cy,t:40});
    // bunuh anjing
    for (var k=0;k<dogs.length;k++) if(dogs[k].x==cx&&dogs[k].y==cy) dogs[k].alive=false;
    // chain bom lain
    for (var b2=bombs.length-1;b2>=0;b2--) if(bombs[b2].x==cx&&bombs[b2].y==cy) bombs[b2].timer=1;
  }
}

function updateExps() {
  for (var i=exps.length-1;i>=0;i--) if(--exps[i].t<=0) exps.splice(i,1);
}

// === CEK KENA ===
function checkHit() {
  if (!player.alive||player.inv) return;
  for (var i=0;i<exps.length;i++) if(exps[i].x==player.x&&exps[i].y==player.y){hit();return;}
  for (var j=0;j<dogs.length;j++) if(dogs[j].alive&&dogs[j].x==player.x&&dogs[j].y==player.y){hit();return;}
}

function hit() {
  player.hurt=true; player.hurtT=60;
  player.inv=true;  player.invT=120;
  if (--state.hearts<=0) triggerGO();
  else updateHUD();
}

// === HUD ===
function updateHUD() {
  el('hudName').textContent = state.name;
  el('hudTime').textContent = fmt(state.secs);
  el('sWalls').textContent  = state.walls;
  el('sTnt').textContent    = state.tnt;
  el('sIce').textContent    = state.ice;
  var h='';
  for(var i=0;i<state.hearts;i++) h+='❤️';
  for(var j=state.hearts;j<3;j++) h+='🖤';
  el('hearts').textContent = h;
}

function fmt(s) {
  var m=Math.floor(s/60), sec=s%60;
  return (m<10?'0':'')+m+':'+(sec<10?'0':'')+sec;
}

// === RENDER ===
function render() {
  ctx.clearRect(0,0,CW,CH);
  drawMap(); drawItems(); drawExps(); drawBombs(); drawDogs(); drawPlayer();
}

function drawTile(c,r,col1,col2) {
  ctx.fillStyle=col1; ctx.fillRect(c*TILE,r*TILE,TILE,TILE);
  ctx.fillStyle=col2; ctx.fillRect(c*TILE+2,r*TILE+2,TILE-4,TILE-4);
  ctx.strokeStyle='#000'; ctx.lineWidth=1; ctx.strokeRect(c*TILE,r*TILE,TILE,TILE);
}

function drawMap() {
  for (var r=0;r<ROWS;r++) for (var c=0;c<COLS;c++) {
    if      (map[r][c]==EMPTY) { ctx.fillStyle='#2d7a1b'; ctx.fillRect(c*TILE,r*TILE,TILE,TILE); }
    else if (map[r][c]==STONE) drawTile(c,r,'#888','#666');
    else if (map[r][c]==BRICK) drawTile(c,r,'#c84b11','#a83a00');
  }
}

function emoji(e,x,y,size) {
  ctx.font=(size||24)+'px serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(e,x,y);
}

function drawItems() {
  for (var r=0;r<ROWS;r++) for (var c=0;c<COLS;c++) {
    if (!items[r][c]||items[r][c]==I_NONE) continue;
    var e = items[r][c]==I_HEART?'💔': items[r][c]==I_TNT?'🧨':'🧊';
    emoji(e, c*TILE+TILE/2, r*TILE+TILE/2, 22);
  }
}

function drawBombs() {
  for (var i=0;i<bombs.length;i++) emoji('💣',bombs[i].x*TILE+TILE/2,bombs[i].y*TILE+TILE/2,26);
}

function drawExps() {
  for (var i=0;i<exps.length;i++) {
    var e=exps[i];
    ctx.fillStyle='rgba(255,100,0,.75)';
    ctx.fillRect(e.x*TILE+2,e.y*TILE+2,TILE-4,TILE-4);
    emoji('💥',e.x*TILE+TILE/2,e.y*TILE+TILE/2,22);
  }
}

function drawPlayer() {
  if (!player.alive) return;
  if (player.inv && Math.floor(Date.now()/100)%2) return; // kedip
  if (player.hurt)   { ctx.fillStyle='rgba(255,0,0,.4)';     ctx.fillRect(player.px,player.py,TILE,TILE); }
  if (player.frozen) { ctx.fillStyle='rgba(100,150,255,.4)'; ctx.fillRect(player.px,player.py,TILE,TILE); }
  var bob=(player.moving&&player.anim)?-2:0;
  emoji('🧙', player.px+TILE/2, player.py+TILE/2+bob, 28);
  if (player.frozen) emoji('🧊', player.px+TILE/2, player.py-6, 14);
}

function drawDogs() {
  for (var i=0;i<dogs.length;i++)
    if (dogs[i].alive) emoji('🐕',dogs[i].px+TILE/2,dogs[i].py+TILE/2,26);
}

// === PAUSE ===
function togglePause() {
  if (!state.running) return;
  state.paused = !state.paused;
  state.paused ? show('pauseScreen') : hide('pauseScreen');
}

// === GAME OVER ===
function triggerGO() {
  state.running=false; player.alive=false;
  clearInterval(state.timer);
  cancelAnimationFrame(raf);
  render();
  el('goName').textContent  = state.name;
  el('goTime').textContent  = fmt(state.secs);
  el('goWalls').textContent = state.walls;
  el('goTnt').textContent   = state.tnt;
  el('goIce').textContent   = state.ice;
  showScreen('gameover');
}

// === SIMPAN SKOR (localStorage) ===
function saveScore() {
  var sc = getScores();
  sc.push({name:state.name, time:state.secs, walls:state.walls, tnt:state.tnt, ice:state.ice});
  sc.sort(function(a,b){ return b.walls-a.walls || b.tnt-a.tnt || b.ice-a.ice; });
  localStorage.setItem('bombskuy', JSON.stringify(sc));
  alert('Score saved!');
}

function getScores() {
  var r=localStorage.getItem('bombskuy');
  return r ? JSON.parse(r) : [];
}

function showLB() {
  var sc=getScores(), tb=el('lbBody');
  tb.innerHTML='';
  if (!sc.length) { tb.innerHTML='<tr><td colspan="6">No scores yet</td></tr>'; }
  else sc.forEach(function(s,i){
    tb.innerHTML+='<tr><td>'+(i+1)+'</td><td>'+s.name+'</td><td>'+fmt(s.time)+'</td><td>'+s.walls+'</td><td>'+s.tnt+'</td><td>'+s.ice+'</td></tr>';
  });
  showScreen('leaderboard');
}

// === COUNTDOWN 3-2-1 ===
function countdown(cb) {
  showScreen('countdown');
  var n=3; el('cdNum').textContent=n;
  var iv=setInterval(function(){
    if (--n<=0) { clearInterval(iv); cb(); }
    else el('cdNum').textContent=n;
  },1000);
}

// === HELPER SCREEN ===
function el(id) { return document.getElementById(id); }
function show(id) { el(id).classList.remove('hide'); }
function hide(id) { el(id).classList.add('hide'); }

function showScreen(name) {
  // sembunyikan semua
  ['welcomeScreen','diffScreen','countdownScreen',
   'pauseScreen','gameoverScreen','lbScreen'].forEach(hide);
  el('gameArea').classList.add('hide');

  if      (name=='welcome')     show('welcomeScreen');
  else if (name=='difficulty')  show('diffScreen');
  else if (name=='countdown')   show('countdownScreen');
  else if (name=='game')        { el('gameArea').classList.remove('hide'); }
  else if (name=='gameover')    show('gameoverScreen');
  else if (name=='leaderboard') show('lbScreen');
}

// === EVENT KEYBOARD ===
document.addEventListener('keydown', function(e) {
  keys[e.key]=true;
  if (e.key==' ' && state.running && !state.paused && player.alive && !player.frozen) {
    e.preventDefault(); placeBomb();
  }
  if (e.key=='Escape' && state.running) togglePause();
});
document.addEventListener('keyup', function(e) { keys[e.key]=false; });

// === EVENT TOMBOL ===
el('usernameInput').addEventListener('input', function() {
  el('btnPlay').disabled = this.value.trim()==='';
});
el('btnPlay').addEventListener('click', function() {
  state.name = el('usernameInput').value.trim();
  showScreen('difficulty');
});
el('btnInstr').addEventListener('click', function() { show('instrModal'); });
el('btnClose').addEventListener('click',  function() { hide('instrModal'); });

el('btnEasy').addEventListener('click',   function() { state.diff='easy';   countdown(startGame); });
el('btnMedium').addEventListener('click', function() { state.diff='medium'; countdown(startGame); });
el('btnHard').addEventListener('click',   function() { state.diff='hard';   countdown(startGame); });

el('btnContinue').addEventListener('click', function() { if(state.paused) togglePause(); });
el('btnSave').addEventListener('click', saveScore);
el('btnGoLB').addEventListener('click', showLB);

el('btnAgain').addEventListener('click', function() {
  el('usernameInput').value='';
  el('btnPlay').disabled=true;
  showScreen('welcome');
});
el('btnReset').addEventListener('click', function() {
  if (confirm('Reset all scores?')) { localStorage.removeItem('bombskuy'); showLB(); }
});

// === INIT ===
showScreen('welcome');
