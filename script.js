// =================== VARIABLES GLOBALES ===================
// Guardamos referencias a elementos del DOM
const gameArea = document.getElementById("gameArea"); // Área donde se desarrolla el juego
const player = document.getElementById("player"); // Nave del jugador
const scoreDisplay = document.getElementById("score"); // Mostrar puntuación
const levelDisplay = document.getElementById("level"); // Mostrar nivel
const livesDisplay = document.getElementById("lives"); // Mostrar vidas
const messageDisplay = document.getElementById("message"); // Mensajes centrales
const toggleMusicButton = document.getElementById("toggleMusic"); // Botón música
const startScreen = document.getElementById("start-screen"); // Pantalla de inicio

// Arrays para enemigos y balas
let enemies = []; // Guarda los enemigos actuales
let bullets = []; // Guarda las balas del jugador
let enemyBullets = []; // Guarda las balas enemigas

// Estados del juego
let score = 0; // Puntos iniciales
let level = 1; // Nivel inicial
let lives = 3; // Vidas iniciales
let gameLoopId = null; // ID de requestAnimationFrame
let isMusicPlaying = true; // Estado de la música
let canShoot = true; // Control de cadencia de disparo
let enemiesShootInterval = null; // Intervalo de disparo enemigos
let moveInterval = null; // Intervalo para controles táctiles

// Configuración según dificultad
const difficultySettings = {
  easy: { enemySpeed: 0.1, bulletSpeed: 6, enemyRows: 3, enemyCols: 5 },
  medium: { enemySpeed: 0.2, bulletSpeed: 8, enemyRows: 4, enemyCols: 7 },
  hard: { enemySpeed: 0.3, bulletSpeed: 10, enemyRows: 5, enemyCols: 9 }
};
let currentDifficulty = "easy"; // Dificultad actual

// Sonidos
const musicaFondo = new Audio("assets/musica-de-fondo.mp3");
musicaFondo.loop = true;
musicaFondo.volume = 0.5;

const sonidoExplosion = new Audio("assets/explosion.mp3");
const sonidoGameOver = new Audio("assets/game-over.mp3");

// =================== FUNCIONES DEL JUEGO ===================

// Actualizar HUD (puntos, nivel, vidas)
function updateHUD() {
  scoreDisplay.textContent = score;
  levelDisplay.textContent = level;
  livesDisplay.textContent = lives;
}

// Crear enemigos según nivel y dificultad
function createEnemies() {
  // Eliminamos enemigos antiguos
  enemies.forEach(enemy => enemy.remove());
  enemies = [];

  const settings = difficultySettings[currentDifficulty];
  const rows = settings.enemyRows;
  const gameWidth = gameArea.offsetWidth;
  const enemyWidth = 40;
  const cols = Math.floor(gameWidth / enemyWidth);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const enemy = document.createElement("div");
      enemy.classList.add("enemy");

      // Colores rotativos
      const colors = ["enemy-amarillo", "enemy-azul", "enemy-rojo", "enemy-violeta"];
      enemy.classList.add(colors[r % colors.length]);

      enemy.style.top = `${r * 50}px`;
      enemy.style.left = `${c * enemyWidth}px`;

      gameArea.appendChild(enemy);
      enemies.push(enemy);
    }
  }
}

// Mover enemigos horizontalmente
let enemyDirection = 1; // 1 = derecha, -1 = izquierda
let lastEnemyMoveTime = 0;

function moveEnemies(timestamp) {
  const settings = difficultySettings[currentDifficulty];

  if (!lastEnemyMoveTime) lastEnemyMoveTime = timestamp;

  // Mueve enemigos cada X ms según dificultad
  if (timestamp - lastEnemyMoveTime > 30) { // cada 30ms, ajustable
    let shouldChangeDirection = false;

    enemies.forEach(enemy => {
      enemy.style.left = `${enemy.offsetLeft + settings.enemySpeed * enemyDirection}px`;

      // Verifica si tocan los bordes para cambiar dirección
      if (enemy.offsetLeft + enemy.offsetWidth >= gameArea.offsetWidth || enemy.offsetLeft <= 0) {
        shouldChangeDirection = true;
      }
    });

    if (shouldChangeDirection) {
      enemyDirection *= -1;

      enemies.forEach(enemy => {
        // Baja más despacio, solo 2px en lugar de 10px
        enemy.style.top = `${enemy.offsetTop + 2}px`;
      });
    }

    lastEnemyMoveTime = timestamp;
  }

  if (lives > 0) {
    requestAnimationFrame(moveEnemies);
  }
}

// Mover balas del jugador y detectar colisiones
function moveBullets() {
  const settings = difficultySettings[currentDifficulty];
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.style.top = `${bullet.offsetTop - settings.bulletSpeed}px`;

    // Eliminamos bala si sale de pantalla
    if (bullet.offsetTop < 0) {
      bullet.remove();
      bullets.splice(i, 1);
      continue;
    }

    // Colisiones con enemigos
    for (let j = enemies.length - 1; j >= 0; j--) {
      const enemy = enemies[j];
      if (isColliding(bullet, enemy)) {
        sonidoExplosion.play();
        bullet.remove();
        enemy.remove();
        bullets.splice(i, 1);
        enemies.splice(j, 1);
        score += 10;
        updateHUD();
        break; // Solo colisión con un enemigo por bala
      }
    }
  }
}

// Mover balas enemigas
function moveEnemyBullets() {
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const bullet = enemyBullets[i];
    bullet.style.top = `${bullet.offsetTop + 8}px`;

    if (bullet.offsetTop > gameArea.offsetHeight) {
      bullet.remove();
      enemyBullets.splice(i, 1);
      continue;
    }

    if (isColliding(bullet, player)) {
      bullet.remove();
      enemyBullets.splice(i, 1);
      lives--;
      updateHUD();
      if (lives <= 0) gameOver();
    }
  }
}

// Detectar colisiones entre dos elementos
function isColliding(a, b) {
  const rectA = a.getBoundingClientRect();
  const rectB = b.getBoundingClientRect();
  return !(
    rectA.top > rectB.bottom ||
    rectA.bottom < rectB.top ||
    rectA.left > rectB.right ||
    rectA.right < rectB.left
  );
}

// Disparo del jugador
function shoot() {
  if (!canShoot) return;
  canShoot = false;

  const bullet = document.createElement("div");
  bullet.classList.add("bullet");
  bullet.style.left = `${player.offsetLeft + player.offsetWidth / 2 - 2.5}px`;
  bullet.style.top = `${player.offsetTop}px`;

  gameArea.appendChild(bullet);
  bullets.push(bullet);

  setTimeout(() => {
    canShoot = true;
  }, 300);
}

// Disparo de enemigos
function enemiesShoot() {
  if (enemiesShootInterval) return;

  enemiesShootInterval = setInterval(() => {
    if (enemies.length === 0) return;

    const shooter = enemies[Math.floor(Math.random() * enemies.length)];
    const bullet = document.createElement("div");
    bullet.classList.add("enemy-bullet");
    bullet.style.left = `${shooter.offsetLeft + shooter.offsetWidth / 2 - 2.5}px`;
    bullet.style.top = `${shooter.offsetTop + shooter.offsetHeight}px`;

    gameArea.appendChild(bullet);
    enemyBullets.push(bullet);
  }, 1500);
}

// Bucle principal del juego
function gameLoop() {
  moveEnemies();
  moveBullets();
  moveEnemyBullets();

  // Subir nivel si no quedan enemigos
  if (enemies.length === 0) {
    level++;
    updateHUD();
    createEnemies();
    messageDisplay.textContent = "¡Nivel " + level + "!";
    setTimeout(() => messageDisplay.textContent = "", 1500);
  }

  if (lives > 0) {
    gameLoopId = requestAnimationFrame(gameLoop);
  }
}

// Iniciar juego
function startGame(difficulty) {
  currentDifficulty = difficulty;
  score = 0;
  level = 1;
  lives = 3;
  updateHUD();

  startScreen.style.display = "none";
  messageDisplay.textContent = "READY?";

  player.style.left = `${(gameArea.offsetWidth - player.offsetWidth) / 2}px`;
  player.style.bottom = "10px";

  createEnemies();
  enemiesShoot();

  if (isMusicPlaying) musicaFondo.play();

  setTimeout(() => {
    messageDisplay.textContent = "";
    if (gameLoopId) cancelAnimationFrame(gameLoopId);
    gameLoop();
  }, 1500);
}

// Fin del juego
function gameOver() {
  musicaFondo.pause();
  sonidoGameOver.play();
  messageDisplay.textContent = "GAME OVER";
  alert("GAME OVER. Tu puntuación: " + score);

  clearInterval(enemiesShootInterval);
  enemiesShootInterval = null;

  window.location.reload();
}

// =================== CONTROLES TECLADO ===================
document.addEventListener("keydown", e => {
  const left = player.offsetLeft;
  const rightLimit = gameArea.offsetWidth - player.offsetWidth;

  if (e.key === "ArrowLeft" && left > 0) player.style.left = `${left - 25}px`;
  if (e.key === "ArrowRight" && left < rightLimit) player.style.left = `${left + 25}px`;
  if (e.key === " " || e.key === "Spacebar") shoot();
});

// =================== BOTÓN MÚSICA ===================
toggleMusicButton.addEventListener("click", () => {
  if (isMusicPlaying) {
    musicaFondo.pause();
    toggleMusicButton.textContent = "🔇 Activar Música";
  } else {
    musicaFondo.play();
    toggleMusicButton.textContent = "🔊 Desactivar Música";
  }
  isMusicPlaying = !isMusicPlaying;
});

// =================== BOTONES DIFICULTAD ===================
document.getElementById("easy-btn").addEventListener("click", () => startGame("easy"));
document.getElementById("medium-btn").addEventListener("click", () => startGame("medium"));
document.getElementById("hard-btn").addEventListener("click", () => startGame("hard"));

// =================== CONTROLES TÁCTILES ===================
const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnShoot = document.getElementById("btn-shoot");

function movePlayer(direction) {
  const left = player.offsetLeft;
  const rightLimit = gameArea.offsetWidth - player.offsetWidth;
  if (direction === "left" && left > 0) player.style.left = `${left - 8}px`;
  if (direction === "right" && left < rightLimit) player.style.left = `${left + 8}px`;
}

// Movimiento continuo
btnLeft.addEventListener("touchstart", () => {
  clearInterval(moveInterval);
  moveInterval = setInterval(() => movePlayer("left"), 40);
});
btnLeft.addEventListener("touchend", () => clearInterval(moveInterval));

btnRight.addEventListener("touchstart", () => {
  clearInterval(moveInterval);
  moveInterval = setInterval(() => movePlayer("right"), 40);
});
btnRight.addEventListener("touchend", () => clearInterval(moveInterval));

btnShoot.addEventListener("touchstart", shoot);

