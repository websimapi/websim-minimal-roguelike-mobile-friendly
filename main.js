/* ...existing code... */
import nipplejs from "nipplejs";
import { Howl } from "howler";

/* Simple roguelike-like mobile demo
   - Canvas grid
   - NippleJS joystick for movement (mobile-friendly)
   - Attack / Dash buttons
   - Lightweight audio with Howler
*/

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const TILE = 48;
const COLS = Math.floor(canvas.width / TILE);
const ROWS = Math.floor(canvas.height / TILE);

let player = {
  x: Math.floor(COLS/2),
  y: Math.floor(ROWS/2),
  hp: 20,
  color: '#0b5fff',
  lastDir: {x:0,y:0}
};

let enemies = [];
let floor = 1;
let logEl = document.getElementById('log');
let hpEl = document.getElementById('hp');
let floorEl = document.getElementById('floor');

function randInt(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }

function spawnEnemies(n){
  enemies = [];
  for(let i=0;i<n;i++){
    let ex, ey;
    do{
      ex = randInt(1,COLS-2);
      ey = randInt(1,ROWS-2);
    }while(Math.abs(ex-player.x)+Math.abs(ey-player.y) < 6);
    enemies.push({x:ex,y:ey,hp: randInt(2,6), color:'#c33'});
  }
}

spawnEnemies(6);

/* Audio: short sounds using included mp3 assets */
const sfxStep = new Howl({ src: ['step.mp3'], volume:0.6 });
const sfxHit = new Howl({ src: ['hit.mp3'], volume:0.8 });

function tileToScreen(tx, ty){
  return { sx: tx * TILE, sy: ty * TILE };
}

function drawGrid(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle = '#eee';
  ctx.lineWidth = 1;
  for(let c=0;c<=COLS;c++){
    let x = c * TILE;
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke();
  }
  for(let r=0;r<=ROWS;r++){
    let y = r * TILE;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(canvas.width,y); ctx.stroke();
  }
}

function draw(){
  drawGrid();

  // draw enemies
  enemies.forEach(e=>{
    const p = tileToScreen(e.x, e.y);
    ctx.fillStyle = e.hp>0 ? e.color : '#999';
    roundRect(ctx, p.sx+6, p.sy+6, TILE-12, TILE-12, 8, true, false);
    ctx.fillStyle = '#fff';
    ctx.font = '12px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(e.hp, p.sx+TILE/2, p.sy+TILE/2 + 4);
  });

  // draw player
  const pp = tileToScreen(player.x, player.y);
  ctx.fillStyle = player.color;
  roundRect(ctx, pp.sx+4, pp.sy+4, TILE-8, TILE-8, 10, true, false);
  ctx.fillStyle = '#fff';
  ctx.font = '12px "Space Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('P', pp.sx+TILE/2, pp.sy+TILE/2 + 4);
}

/* small rounded rect helper */
function roundRect(ctx, x, y, w, h, r, fill, stroke){
  if (typeof r === 'undefined') r = 5;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function setLog(txt){
  logEl.textContent = txt;
}

/* Movement and turn handling (simplified) */
function tryMove(dx, dy){
  const nx = player.x + dx;
  const ny = player.y + dy;
  if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return;
  // check enemy at target
  const idx = enemies.findIndex(e => e.x === nx && e.y === ny && e.hp>0);
  if (idx !== -1){
    // attack instead of move
    attackEnemy(idx);
    return;
  }
  player.x = nx; player.y = ny;
  player.lastDir = {x:dx,y:dy};
  sfxStep.play();
  enemyTurns();
  draw();
  updateHud();
}

function attackEnemy(idx){
  const e = enemies[idx];
  e.hp -= randInt(2,6);
  sfxHit.play();
  setLog(`You hit an enemy for damage. Enemy HP: ${Math.max(0,e.hp)}.`);
  if (e.hp <= 0) {
    setLog('Enemy defeated.');
  }
  enemyTurns();
  draw();
  updateHud();
}

function enemyTurns(){
  // simple enemy behavior: move toward player if alive, attack if adjacent
  enemies.forEach(e=>{
    if (e.hp <= 0) return;
    const dx = Math.sign(player.x - e.x);
    const dy = Math.sign(player.y - e.y);
    if (Math.abs(player.x - e.x) + Math.abs(player.y - e.y) === 1){
      // attack player
      const dmg = randInt(1,3);
      player.hp -= dmg;
      setLog(`Enemy hits you for ${dmg}.`);
      if (player.hp <= 0){
        player.hp = 0;
        setLog('You died. Tap Dash to restart.');
      }
    } else {
      // move
      // try preferred axis first
      if (Math.random() < 0.6){
        if (!blocked(e.x + dx, e.y)) e.x += dx;
        else if (!blocked(e.x, e.y + dy)) e.y += dy;
      } else {
        if (!blocked(e.x, e.y + dy)) e.y += dy;
        else if (!blocked(e.x + dx, e.y)) e.x += dx;
      }
    }
  });
}

function blocked(x,y){
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  if (x === player.x && y === player.y) return true;
  if (enemies.some(e => e.x === x && e.y === y && e.hp>0)) return true;
  return false;
}

function updateHud(){
  hpEl.textContent = `HP: ${player.hp}`;
  floorEl.textContent = `Floor: ${floor}`;
}

/* Buttons */
document.getElementById('btn-attack').addEventListener('click', ()=>{
  // attack in last direction or adjacent enemy
  const dir = player.lastDir.x === 0 && player.lastDir.y === 0 ? {x:0,y:-1} : player.lastDir;
  const tx = player.x + dir.x, ty = player.y + dir.y;
  const idx = enemies.findIndex(e => e.x === tx && e.y === ty && e.hp>0);
  if (idx !== -1) {
    attackEnemy(idx);
  } else {
    setLog('No enemy to attack in that direction.');
  }
  draw();
});

document.getElementById('btn-ability').addEventListener('click', ()=>{
  // Dash -> restart if dead, otherwise move two tiles in last dir
  if (player.hp <= 0){
    // restart run
    player.hp = 20;
    player.x = Math.floor(COLS/2);
    player.y = Math.floor(ROWS/2);
    floor = 1;
    spawnEnemies(6);
    setLog('New run started.');
    updateHud();
    draw();
    return;
  }
  const dir = player.lastDir.x === 0 && player.lastDir.y === 0 ? {x:0,y:-1} : player.lastDir;
  tryMove(dir.x);
  // allow two steps: move twice but resolve enemies
  tryMove(dir.x, dir.y);
  setLog('You dashed.');
  draw();
});

/* NippleJS joystick setup */
const zone = document.getElementById('joystick-zone');
const manager = nipplejs.create({
  zone,
  mode: 'static',
  size: 110,
  position: {left: '25%', top: '50%'},
  color: '#333'
});

let moveTimeout = null;
manager.on('move', (evt, data) => {
  if (!data) return;
  const angle = data.angle ? data.angle.radian : null;
  if (angle === null) return;
  // convert angle to cardinal direction
  const dx = Math.round(Math.cos(angle));
  const dy = Math.round(Math.sin(angle));
  // throttle continuous movement (move every 160ms)
  if (moveTimeout) return;
  moveTimeout = setTimeout(()=> moveTimeout = null, 160);
  tryMove(dx, dy);
});

manager.on('end', () => {
  // stop continuous movement
});

/* keyboard fallback for desktop: arrow keys or WASD */
window.addEventListener('keydown', (e)=>{
  if (['ArrowUp','w','W'].includes(e.key)) tryMove(0,-1);
  if (['ArrowDown','s','S'].includes(e.key)) tryMove(0,1);
  if (['ArrowLeft','a','A'].includes(e.key)) tryMove(-1,0);
  if (['ArrowRight','d','D'].includes(e.key)) tryMove(1,0);
  if (e.key === ' ') document.getElementById('btn-attack').click();
});

/* initial render */
updateHud();
draw();
/* ...existing code... */

