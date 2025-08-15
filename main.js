/* ...existing code... */
import nipplejs from "nipplejs";
import { Howl } from "howler";
import * as THREE from "three";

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

// Replace 2D canvas rendering with a simple Three.js scene
let useWebGL = true;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
} catch (err) {
  console.warn('WebGL unavailable, falling back to 2D canvas renderer.', err);
  useWebGL = false;
  // ensure 2D canvas sizing for fallback
  canvas.width = Math.min(720, Math.floor(window.innerWidth * 0.95));
  canvas.height = canvas.width;
}

const scene = useWebGL ? new THREE.Scene() : null;
if (useWebGL) {
  scene.background = new THREE.Color(0xf8f8f8);
}

/* lights */
if (useWebGL) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.9);
  hemi.position.set(0, 200, 0); scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.6); dir.position.set(100,200,100); scene.add(dir);
}

/* scene objects: floor grid made of tiles, player and enemy meshes */
let tileGroup = null;
if (useWebGL) {
  tileGroup = new THREE.Group();
  const tileMatLight = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const tileMatDark = new THREE.MeshStandardMaterial({ color: 0xf0f0f0 });
  for(let x=0;x<COLS;x++){
    for(let y=0;y<ROWS;y++){
      const geom = new THREE.BoxGeometry(TILE-2, 2, TILE-2);
      const mat = ((x+y)%2===0) ? tileMatLight : tileMatDark;
      const m = new THREE.Mesh(geom, mat);
      m.position.set((x - COLS/2 + 0.5)*TILE, -1, (y - ROWS/2 + 0.5)*TILE);
      tileGroup.add(m);
    }
  }
  scene.add(tileGroup);
}

/* player and enemy mesh pools */
const playerMesh = useWebGL ? new THREE.Mesh(new THREE.BoxGeometry(TILE-10, TILE-10, TILE-10), new THREE.MeshStandardMaterial({color: player.color})) : null;
if (useWebGL) {
  playerMesh.castShadow = true;
  scene.add(playerMesh);
}

function createEnemyMesh(color){
  if (!useWebGL) return null;
  return new THREE.Mesh(new THREE.BoxGeometry(TILE-12, TILE-12, TILE-12), new THREE.MeshStandardMaterial({color}));
}
let enemyMeshes = [];
function syncMeshes(){
  if (!useWebGL){
    // no 3D meshes to sync for fallback
    return;
  }
  // ensure meshes match enemies array length
  while(enemyMeshes.length < enemies.length){
    const m = createEnemyMesh('#c33');
    scene.add(m); enemyMeshes.push(m);
  }
  while(enemyMeshes.length > enemies.length){
    const m = enemyMeshes.pop(); scene.remove(m);
  }
  // position meshes
  enemies.forEach((e,i)=>{
    const m = enemyMeshes[i];
    m.position.set((e.x - COLS/2 + 0.5)*TILE, TILE/2 - 6, (e.y - ROWS/2 + 0.5)*TILE);
    m.material.color.set(e.hp>0 ? e.color : '#999');
    // scale down dead enemies
    m.scale.y = e.hp>0 ? 1 : 0.5;
  });
  if (playerMesh) {
    playerMesh.position.set((player.x - COLS/2 + 0.5)*TILE, TILE/2 - 6, (player.y - ROWS/2 + 0.5)*TILE);
  }
}

/* replace draw() to render Three.js scene */
function draw(){
  if (useWebGL){
    syncMeshes();
    renderer.render(scene, camera);
    return;
  }
  // 2D fallback rendering: simple grid + squares
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // compute tile pixel size to fit canvas
  const pxTile = Math.floor(canvas.width / COLS);
  // draw tiles
  for(let x=0;x<COLS;x++){
    for(let y=0;y<ROWS;y++){
      const isLight = ((x+y)%2===0);
      ctx.fillStyle = isLight ? '#ffffff' : '#f0f0f0';
      ctx.fillRect(x*pxTile, y*pxTile, pxTile, pxTile);
    }
  }
  // draw enemies
  enemies.forEach(e=>{
    ctx.fillStyle = e.hp>0 ? '#c33' : '#999';
    ctx.fillRect(e.x*pxTile + 4, e.y*pxTile + 4, pxTile-8, pxTile-8);
  });
  // draw player
  ctx.fillStyle = player.color;
  ctx.fillRect(player.x*pxTile + 6, player.y*pxTile + 6, pxTile-12, pxTile-12);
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

// Slow movement: increase throttle to 300ms and block repeated move while joystick still active
let moveTimeout = null;
let lastMoveAt = 0;
const MOVE_COOLDOWN = 300; // ms

manager.on('move', (evt, data) => {
  if (!data) return;
  const now = performance.now();
  if (now - lastMoveAt < MOVE_COOLDOWN) return;
  const angle = data.angle ? data.angle.radian : null;
  if (angle === null) return;
  // convert angle to cardinal direction
  const dx = Math.round(Math.cos(angle));
  const dy = Math.round(Math.sin(angle));
  lastMoveAt = now;
  tryMove(dx, dy);
});

manager.on('end', () => {
  // stop continuous movement
});

/* keyboard fallback for desktop: arrow keys or WASD */
window.addEventListener('keydown', (e)=>{
  const now = performance.now();
  if (now - lastMoveAt < MOVE_COOLDOWN) return;
  if (['ArrowUp','w','W'].includes(e.key)){ lastMoveAt = now; tryMove(0,-1); }
  if (['ArrowDown','s','S'].includes(e.key)){ lastMoveAt = now; tryMove(0,1); }
  if (['ArrowLeft','a','A'].includes(e.key)){ lastMoveAt = now; tryMove(-1,0); }
  if (['ArrowRight','d','D'].includes(e.key)){ lastMoveAt = now; tryMove(1,0); }
  if (e.key === ' '){ lastMoveAt = now; document.getElementById('btn-attack').click(); }
});

/* initial render */
syncMeshes();
updateHud();
draw();