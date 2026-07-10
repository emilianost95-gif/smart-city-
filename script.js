/* ============================================================
   SMART CITY — script.js
   Lógica completa de la ciudad inteligente.
   Organización del archivo:
     1.  Estado global
     2.  Utilidades (selección, log, tooltip, sonido)
     3.  Construcción de la ciudad (elementos SVG generados)
     4.  Partículas de fondo y lluvia
     5.  Ciclo Día / Noche + clima dinámico
     6.  Semáforos inteligentes + peatón
     7.  Tráfico inteligente (vehículos)
     8.  Puente levadizo + barco
     9.  Estacionamiento inteligente
     10. Parque de diversiones
     11. Drones de vigilancia
     12. Panel de control (botones)
     13. Dashboard en tiempo real
     14. Bucle principal de animación
   ============================================================ */

'use strict';

/* ============================================================
   1. ESTADO GLOBAL DE LA CIUDAD
   ============================================================ */
const state = {
  cityOn:   true,       // ciudad encendida / apagada
  paused:   false,      // pausa global de animaciones
  isNight:  false,      // modo noche activo
  autoDayNight: true,   // ciclo automático día/noche
  dayTimer: 0,          // segundos transcurridos de la fase actual
  DAY_LEN:  35,         // duración del día (segundos)
  NIGHT_LEN: 25,        // duración de la noche (segundos)

  lightsOn: false,      // alumbrado público
  lightsAuto: true,     // el alumbrado sigue automáticamente al modo noche

  parkOn:  true,        // parque de diversiones activo
  soundOn: false,       // sonidos opcionales

  weather: 'sun',       // sun | cloud | rain
  temp: 21,

  energy: 0,            // consumo instantáneo (kW)
  energySaved: 0,       // acumulado ahorrado (kWh)
  citizens: 12500,
};

/* ============================================================
   2. UTILIDADES
   ============================================================ */
const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Crea un elemento SVG con atributos en una sola llamada. */
function svgEl(tag, attrs = {}, parent = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}

const rand = (min, max) => min + Math.random() * (max - min);

/** Escribe un mensaje en el registro del panel de control. */
function log(msg) {
  $('#panelLog').textContent = msg;
}

/* ---------- Tooltip flotante (información emergente) ---------- */
const tooltip = $('#tooltip');

document.addEventListener('mouseover', (e) => {
  const target = e.target.closest('[data-tip]');
  if (!target) return;
  tooltip.textContent = target.dataset.tip;
  tooltip.classList.add('show');
});
document.addEventListener('mousemove', (e) => {
  if (!tooltip.classList.contains('show')) return;
  const x = Math.min(e.clientX + 14, window.innerWidth - 260);
  const y = Math.min(e.clientY + 18, window.innerHeight - 60);
  tooltip.style.left = x + 'px';
  tooltip.style.top  = y + 'px';
});
document.addEventListener('mouseout', (e) => {
  if (e.target.closest('[data-tip]')) tooltip.classList.remove('show');
});

/* ---------- Sonido opcional (Web Audio API) ---------- */
let audioCtx = null;

/** Pequeño "bip" futurista al presionar botones. */
function beep(freq = 660, dur = 0.08) {
  if (!state.soundOn) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc  = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

/* ============================================================
   3. CONSTRUCCIÓN DE LA CIUDAD (elementos generados por JS)
   ============================================================ */
const citySvg = $('#city');

/* ---- 3.1 Rejilla tecnológica del suelo ---- */
(function buildGrid() {
  const g = $('#cityGrid');
  for (let x = 0; x <= 1200; x += 60) svgEl('line', { x1: x, y1: 0, x2: x, y2: 800 }, g);
  for (let y = 0; y <= 800;  y += 60) svgEl('line', { x1: 0, y1: y, x2: 1200, y2: y }, g);
})();

/* ---- 3.2 Olas del río ---- */
(function buildWaves() {
  const g = $('#riverWaves');
  for (let y = 30; y < 800; y += 70) {
    svgEl('path', { d: `M890 ${y} q10 -6 20 0 t20 0 t20 0` }, g);
  }
})();

/* ---- 3.3 Edificios con ventanas y paneles solares ---- */
const BUILDINGS = [
  // Barrio norte (izquierda)
  { x:  50, y:  60, w:  90, h: 130, cols: 4, rows: 5, solar: true  },
  { x: 160, y:  40, w:  70, h: 150, cols: 3, rows: 6, solar: true  },
  { x:  60, y: 220, w: 110, h:  90, cols: 5, rows: 3, solar: false },
  { x: 190, y: 210, w:  80, h: 100, cols: 3, rows: 4, solar: true  },
  // (la zona x≈400–570 del norte ahora la ocupan el estadio y el Parque Central)
  // Barrio sur
  { x: 420, y: 520, w:  90, h: 120, cols: 4, rows: 5, solar: true  },
  { x: 540, y: 560, w: 110, h: 130, cols: 5, rows: 5, solar: false },
  { x: 690, y: 500, w:  80, h: 110, cols: 3, rows: 4, solar: true  },
  { x: 690, y: 640, w: 150, h:  90, cols: 6, rows: 3, solar: true  },
  // Otra orilla del río
  { x:1000, y:  80, w:  90, h: 140, cols: 4, rows: 5, solar: true  },
  { x:1010, y: 260, w: 110, h:  80, cols: 5, rows: 3, solar: false },
  { x:1000, y: 520, w:  95, h: 130, cols: 4, rows: 5, solar: true  },
  { x:1110, y: 480, w:  60, h: 180, cols: 2, rows: 7, solar: true  },
];

const allWindows = [];   // referencia a las ventanas para encenderlas de noche

(function buildBuildings() {
  const g = $('#buildings');
  BUILDINGS.forEach((b) => {
    const grp = svgEl('g', { 'data-tip': 'Edificio inteligente con gestión energética' }, g);
    // Cuerpo del edificio
    svgEl('rect', {
      x: b.x, y: b.y, width: b.w, height: b.h, rx: 6,
      fill: '#16213c', stroke: '#38bdf8', 'stroke-width': 1, opacity: .95,
      filter: 'url(#softShadow)',
    }, grp);
    // Ventanas (rejilla)
    const padX = 10, padY = 12;
    const cw = (b.w - padX * 2) / b.cols;
    const ch = (b.h - padY * 2) / b.rows;
    for (let r = 0; r < b.rows; r++) {
      for (let c = 0; c < b.cols; c++) {
        const win = svgEl('rect', {
          x: b.x + padX + c * cw + cw * 0.18,
          y: b.y + padY + r * ch + ch * 0.18,
          width: cw * 0.64, height: ch * 0.55, rx: 1.5,
          class: 'win',
        }, grp);
        allWindows.push(win);
      }
    }
    // Panel solar en la azotea
    if (b.solar) {
      svgEl('rect', {
        x: b.x + b.w * 0.2, y: b.y - 8, width: b.w * 0.6, height: 7, rx: 2,
        class: 'solar', 'data-tip': 'Panel solar en azotea',
      }, grp);
    }
  });
})();

/** De noche, enciende ventanas al azar para dar vida a la ciudad. */
function refreshWindows() {
  allWindows.forEach((w) => {
    w.classList.toggle('lit', state.isNight && state.cityOn && Math.random() < 0.6);
  });
}

/* ---- 3.4 Árboles ----
   Zona verde consolidada: la mayoría vive dentro del Parque Central
   (legibilidad y narrativa smart city: pulmón verde monitoreado),
   más algunos árboles de vereda alineados a las avenidas.            */
(function buildTrees() {
  const g = $('#trees');
  const spots = [
    // Parque Central (agrupados, evitando senderos y laguna)
    [412, 268], [442, 262], [458, 310], [418, 318],
    [502, 250], [532, 262], [552, 248], [500, 312],
    // Árboles de vereda (alineados a las calles)
    [40, 350], [130, 350], [450, 355], [640, 355], [1050, 355],
    [40, 470], [130, 470], [640, 470], [1010, 470],
    [285, 500], [285, 620], [380, 120], [380, 200],
  ];
  spots.forEach(([x, y]) => {
    const t = svgEl('g', { 'data-tip': 'Zona verde urbana' }, g);
    svgEl('circle', { cx: x, cy: y, r: rand(9, 13), fill: '#166534' }, t);
    svgEl('circle', { cx: x - 3, cy: y - 3, r: rand(4, 6), fill: '#22c55e', opacity: .8 }, t);
  });
})();

/* ---- 3.5 Faroles del alumbrado público ---- */
const LAMP_POS = [
  // A lo largo de la avenida horizontal
  [80, 370], [200, 370], [450, 370], [560, 370], [700, 370], [820, 370], [1050, 370], [1160, 370],
  [130, 454], [480, 454], [640, 454], [780, 454], [1010, 454], [1130, 454],
  // Calle vertical
  [290, 100], [290, 250], [374, 550], [374, 700], [290, 620],
];

(function buildStreetlights() {
  const g = $('#streetlights');
  LAMP_POS.forEach(([x, y]) => {
    const lamp = svgEl('g', { 'data-tip': 'Farol LED inteligente' }, g);
    svgEl('circle', { cx: x, cy: y, r: 26, fill: 'url(#lampGlow)', class: 'lamp-glow' }, lamp);
    svgEl('line',   { x1: x, y1: y, x2: x, y2: y + 12, class: 'lamp-pole' }, lamp);
    svgEl('circle', { cx: x, cy: y, r: 4, class: 'lamp-head' }, lamp);
  });
})();

/* ---- 3.6 Cajones del estacionamiento ---- */
const SPOTS = [];   // { x, y, occupied, mark }
(function buildSpots() {
  const g = $('#parkingSpots');
  const rows = [598, 652];
  const cols = [78, 124, 170, 216];
  rows.forEach((sy) => {
    cols.forEach((sx) => {
      const mark = svgEl('rect', { x: sx, y: sy, width: 38, height: 46, rx: 4 }, g);
      SPOTS.push({ x: sx + 19, y: sy + 23, occupied: false, mark });
    });
  });
})();

/* ---- 3.7 LEDs perimetrales del parque ---- */
(function buildParkLeds() {
  const g = $('#parkLeds');
  for (let x = 605; x <= 865; x += 26) {
    svgEl('circle', { cx: x, cy: 36,  r: 3, class: 'park-led' }, g);
    svgEl('circle', { cx: x, cy: 334, r: 3, class: 'park-led' }, g);
  }
})();

/* ---- 3.8 Rueda de la fortuna ---- */
const FERRIS = { cx: 700, cy: 165, r: 58, angle: 0, cabins: [] };

(function buildFerris() {
  const wheel = $('#ferrisWheel');
  // Aro exterior + interior
  svgEl('circle', { cx: FERRIS.cx, cy: FERRIS.cy, r: FERRIS.r, fill: 'none', stroke: '#a855f7', 'stroke-width': 3, filter: 'url(#glow)' }, wheel);
  svgEl('circle', { cx: FERRIS.cx, cy: FERRIS.cy, r: FERRIS.r - 14, fill: 'none', stroke: '#7c3aed', 'stroke-width': 1.4, opacity: .7 }, wheel);
  // Rayos + LEDs del aro
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    svgEl('line', {
      x1: FERRIS.cx, y1: FERRIS.cy,
      x2: FERRIS.cx + Math.cos(a) * FERRIS.r,
      y2: FERRIS.cy + Math.sin(a) * FERRIS.r,
      stroke: '#8b5cf6', 'stroke-width': 2, opacity: .8,
    }, wheel);
    svgEl('circle', {
      cx: FERRIS.cx + Math.cos(a + 0.39) * FERRIS.r,
      cy: FERRIS.cy + Math.sin(a + 0.39) * FERRIS.r,
      r: 2.6, class: 'park-led',
    }, wheel);
  }
  // Cabinas (siempre en posición vertical, se ubican por JS)
  const cabinLayer = $('#ferrisCabins');
  const colors = ['#22d3ee', '#f472b6', '#fbbf24', '#4ade80'];
  for (let i = 0; i < 8; i++) {
    const cab = svgEl('g', { 'data-tip': 'Cabina de la rueda de la fortuna' }, cabinLayer);
    svgEl('rect',   { x: -7, y: 0, width: 14, height: 12, rx: 4, fill: colors[i % 4], filter: 'url(#glow)' }, cab);
    svgEl('circle', { cx: 0, cy: 0, r: 1.8, fill: '#e2e8f0' }, cab);
    FERRIS.cabins.push(cab);
  }
})();

/** Gira la rueda y reposiciona las cabinas manteniéndolas derechas. */
function updateFerris(dt) {
  FERRIS.angle += dt * 18;   // grados por segundo (giro lento)
  $('#ferrisWheel').setAttribute('transform', `rotate(${FERRIS.angle} ${FERRIS.cx} ${FERRIS.cy})`);
  FERRIS.cabins.forEach((cab, i) => {
    const a = (FERRIS.angle * Math.PI / 180) + (i / 8) * Math.PI * 2;
    const x = FERRIS.cx + Math.cos(a) * FERRIS.r;
    const y = FERRIS.cy + Math.sin(a) * FERRIS.r;
    cab.setAttribute('transform', `translate(${x} ${y})`);
  });
}

/* ---- 3.9 Carrusel ---- */
const CAROUSEL = { cx: 820, cy: 280, r: 20, angle: 0 };

(function buildCarousel() {
  const g = $('#carouselHorses');
  const colors = ['#f472b6', '#22d3ee', '#fbbf24', '#4ade80', '#a855f7'];
  for (let i = 0; i < 5; i++) {
    svgEl('circle', { cx: 0, cy: 0, r: 4.5, fill: colors[i], filter: 'url(#glow)', class: `horse-${i}` }, g);
  }
})();

function updateCarousel(dt) {
  CAROUSEL.angle += dt * 55;
  const horses = $('#carouselHorses').children;
  for (let i = 0; i < horses.length; i++) {
    const a = (CAROUSEL.angle * Math.PI / 180) + (i / horses.length) * Math.PI * 2;
    horses[i].setAttribute('cx', CAROUSEL.cx + Math.cos(a) * CAROUSEL.r);
    horses[i].setAttribute('cy', CAROUSEL.cy + Math.sin(a) * CAROUSEL.r);
  }
}

/* ---- 3.10 Sensores IoT distribuidos ---- */
(function buildSensors() {
  const g = $('#iotSensors');
  const pos = [[332, 412], [151, 705], [925, 470], [700, 350], [560, 412], [332, 560]];
  pos.forEach(([x, y]) => {
    svgEl('circle', { cx: x, cy: y, r: 3.4, class: 'iot-dot', 'data-tip': 'Sensor IoT de flujo urbano' }, g);
  });
})();

/* ---- 3.11 Lluvia sobre el mapa ---- */
const rainDrops = [];
(function buildMapRain() {
  const g = $('#mapRain');
  for (let i = 0; i < 46; i++) {
    const drop = svgEl('line', { x1: 0, y1: 0, x2: -4, y2: 14, opacity: .6 }, g);
    rainDrops.push({ el: drop, x: rand(0, 1200), y: rand(-800, 0), v: rand(380, 560) });
  }
})();

function updateMapRain(dt) {
  if (state.weather !== 'rain') return;
  rainDrops.forEach((d) => {
    d.y += d.v * dt;
    d.x -= d.v * 0.12 * dt;
    if (d.y > 810) { d.y = rand(-60, -10); d.x = rand(0, 1250); }
    d.el.setAttribute('transform', `translate(${d.x} ${d.y})`);
  });
}

/* ---- 3.12 Nieve sobre el mapa ---- */
const snowFlakes = [];
(function buildMapSnow() {
  const g = $('#mapSnow');
  for (let i = 0; i < 55; i++) {
    const flake = svgEl('circle', { cx: 0, cy: 0, r: rand(1.6, 3.2) }, g);
    snowFlakes.push({ el: flake, x: rand(0, 1200), y: rand(-800, 0), v: rand(45, 90), t: rand(0, 10) });
  }
})();

function updateMapSnow(dt) {
  if (state.weather !== 'snow') return;
  snowFlakes.forEach((f) => {
    f.t += dt;
    f.y += f.v * dt;
    f.x += Math.sin(f.t * 1.8) * 14 * dt;   // caída ondulante
    if (f.y > 810) { f.y = rand(-40, -10); f.x = rand(0, 1200); }
    f.el.setAttribute('transform', `translate(${f.x} ${f.y})`);
  });
}

/* ============================================================
   4. PARTÍCULAS DE FONDO (canvas)
   ============================================================ */
const canvas = $('#particles');
const ctx = canvas.getContext('2d');
let particles = [];

function resizeCanvas() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

(function buildParticles() {
  const COLORS = ['rgba(34,211,238,', 'rgba(168,85,247,', 'rgba(59,130,246,'];
  for (let i = 0; i < 70; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: rand(0.8, 2.6),
      vy: rand(-14, -4),          // flotan hacia arriba
      vx: rand(-5, 5),
      c: COLORS[i % 3],
      a: rand(0.15, 0.55),
    });
  }
})();

function updateParticles(dt) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
    if (p.x < -10) p.x = canvas.width + 10;
    if (p.x > canvas.width + 10) p.x = -10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.c + p.a + ')';
    ctx.fill();
  });
}

/* ============================================================
   5. CICLO DÍA / NOCHE + CLIMA DINÁMICO
   ============================================================ */
function setNight(night, manual = false) {
  state.isNight = night;
  state.dayTimer = 0;
  if (manual) state.autoDayNight = true;   // el ciclo continúa desde el nuevo modo

  document.body.classList.toggle('night', night);
  document.body.classList.toggle('day', !night);
  $('#modeIcon').textContent  = night ? '🌙' : '🌞';
  $('#modeLabel').textContent = night ? 'Modo Noche' : 'Modo Día';

  // Alumbrado inteligente: se enciende solo de noche
  if (state.lightsAuto) setLights(night, true);
  refreshWindows();
  updateWeatherUI();
}

function updateDayNight(dt) {
  if (!state.autoDayNight || !state.cityOn) return;
  state.dayTimer += dt;
  const limit = state.isNight ? state.NIGHT_LEN : state.DAY_LEN;
  if (state.dayTimer >= limit) {
    setNight(!state.isNight);
    log(state.isNight ? 'Anochece: alumbrado inteligente activado.' : 'Amanece: alumbrado en reposo, paneles solares generando.');
  }
}

/* ---- Alumbrado público ---- */
function setLights(on, auto = false) {
  state.lightsOn = on && state.cityOn;
  if (!auto) state.lightsAuto = false;     // control manual desactiva el automático
  document.body.classList.toggle('lights-on', state.lightsOn);
  $('#btnLights').classList.toggle('active', state.lightsOn);
}

/* ---- Clima (4 estados: despejado, nublado, lluvia, nieve) ---- */
const WEATHER_TYPES = [
  { id: 'sun',   label: 'Despejado', icon: '☀️', night: '🌙', tDay: 23, tNight: 14 },
  { id: 'cloud', label: 'Nublado',   icon: '☁️', night: '☁️', tDay: 20, tNight: 12 },
  { id: 'rain',  label: 'Lluvia',    icon: '🌧', night: '🌧', tDay: 17, tNight: 10 },
  { id: 'snow',  label: 'Nieve',     icon: '❄️', night: '❄️', tDay: 2,  tNight: -3 },
];
let weatherTimer = 0;

const currentWeather = () => WEATHER_TYPES.find(w => w.id === state.weather);

/** Punto único de cambio de clima: actualiza UI, techo del estadio y registro. */
function setWeather(id, manual = false) {
  state.weather = id;
  weatherTimer = 0;                 // reinicia el ciclo automático
  updateWeatherUI();
  updateStadiumRoof();
  log(`${manual ? 'Clima cambiado desde el panel' : 'Estación meteorológica: cambio de clima'} a "${currentWeather().label}".`);
}

function updateWeather(dt) {
  weatherTimer += dt;
  if (weatherTimer < 28) return;
  // Clima aleatorio con más probabilidad de despejado
  const roll = Math.random();
  const next = roll < 0.45 ? 'sun' : roll < 0.7 ? 'cloud' : roll < 0.88 ? 'rain' : 'snow';
  if (next !== state.weather) setWeather(next);
  else weatherTimer = 0;
}

function updateWeatherUI() {
  const w = currentWeather();
  $('#weatherIcon').textContent  = state.isNight ? w.night : w.icon;
  $('#weatherLabel').textContent = w.label;
  $('#mapRain').setAttribute('opacity', state.weather === 'rain' ? '0.75' : '0');
  $('#mapSnow').setAttribute('opacity', state.weather === 'snow' ? '0.9'  : '0');
}

/** Techo retráctil del estadio: se cierra solo con lluvia o nieve. */
function updateStadiumRoof() {
  const mustClose = state.weather === 'rain' || state.weather === 'snow';
  const roof = $('#stadiumRoof');
  const wasClosed = roof.classList.contains('closed');
  roof.classList.toggle('closed', mustClose);
  if (mustClose !== wasClosed) {
    log(mustClose
      ? `Estadio La Scaloneta: ${currentWeather().label.toLowerCase()} detectada, cerrando techo retráctil. 🇦🇷`
      : 'Estadio La Scaloneta: cielo despejándose, abriendo techo retráctil. ⭐⭐⭐');
    beep(mustClose ? 392 : 587, 0.14);
  }
}

/* ============================================================
   6. SEMÁFOROS INTELIGENTES + PEATÓN
   ============================================================ */
/* Fases del cruce:
   hGreen  → avenida horizontal en verde
   hYellow → avenida en amarillo
   vGreen  → calle vertical en verde + peatón cruza la avenida
   vYellow → calle vertical en amarillo                         */
const PHASES = [
  { name: 'hGreen',  dur: 8   },
  { name: 'hYellow', dur: 2.5 },
  { name: 'vGreen',  dur: 7   },
  { name: 'vYellow', dur: 2.5 },
];
const lights = { idx: 0, t: 0 };

const phaseName   = () => PHASES[lights.idx].name;
const hCanGo      = () => phaseName() === 'hGreen';
const vCanGo      = () => phaseName() === 'vGreen';
const pedCanCross = () => phaseName() === 'vGreen';

/** Pinta los círculos de los tres semáforos según la fase. */
function renderLights() {
  const p = phaseName();
  const set = (id, on, color) => {
    const el = $(id);
    el.classList.toggle('light-on', on);
    el.classList.toggle(color, on);
  };
  // Semáforo horizontal
  set('#tlGreen',  p === 'hGreen',  'green');
  set('#tlYellow', p === 'hYellow', 'yellow');
  set('#tlRed',    p === 'vGreen' || p === 'vYellow', 'red');
  // Semáforo vertical (inverso)
  set('#tlvGreen',  p === 'vGreen',  'green');
  set('#tlvYellow', p === 'vYellow', 'yellow');
  set('#tlvRed',    p === 'hGreen' || p === 'hYellow', 'red');
  // Semáforo peatonal
  set('#pedGreen', pedCanCross(), 'green');
  set('#pedRed',  !pedCanCross(), 'red');
}

function advancePhase() {
  lights.idx = (lights.idx + 1) % PHASES.length;
  lights.t = 0;
  renderLights();
  if (pedCanCross()) startPedestrian();
}

function updateLights(dt) {
  lights.t += dt;
  if (lights.t >= PHASES[lights.idx].dur) advancePhase();
}

/* ---- Peatón que cruza por la cebra ---- */
const ped = { walking: false, y: 356, el: $('#pedestrian') };

function startPedestrian() {
  if (ped.walking) return;
  ped.walking = true;
  ped.y = 352;
  ped.el.setAttribute('opacity', '1');
}

function updatePedestrian(dt) {
  if (!ped.walking) return;
  ped.y += dt * 26;                              // velocidad de caminata
  ped.el.setAttribute('transform', `translate(271 ${ped.y})`);
  if (ped.y > 472) {                             // terminó de cruzar
    ped.walking = false;
    ped.el.setAttribute('opacity', '0');
  }
}

/* ============================================================
   7. TRÁFICO INTELIGENTE (vehículos)
   ============================================================ */
/* Carriles:
   hr → avenida, hacia la derecha  (y = 396)
   hl → avenida, hacia la izquierda(y = 428)
   vd → calle vertical, hacia abajo(x = 316)
   vu → calle vertical, hacia arriba(x = 348)                  */
const CAR_COLORS = ['#22d3ee', '#f472b6', '#fbbf24', '#4ade80', '#a855f7', '#fb923c'];
const CAR_GAP = 42;        // distancia mínima entre autos
const cars = [];

/** Dibuja un auto (vista superior) y lo agrega al SVG. */
function makeCarEl(color) {
  const g = svgEl('g', { 'data-tip': 'Vehículo autónomo conectado' }, $('#vehicles'));
  svgEl('rect',  { x: -13, y: -7, width: 26, height: 14, rx: 5, fill: color, filter: 'url(#softShadow)' }, g);
  svgEl('rect',  { x: -4,  y: -5, width: 9,  height: 10, rx: 2, fill: '#0f172a', opacity: .75 }, g);
  svgEl('circle',{ cx: 12, cy: -4, r: 1.6, fill: '#fef9c3' }, g);
  svgEl('circle',{ cx: 12, cy:  4, r: 1.6, fill: '#fef9c3' }, g);
  return g;
}

(function buildTraffic() {
  const setup = [
    { lane: 'hr', start:   40 }, { lane: 'hr', start: 520 },
    { lane: 'hl', start: 1150 }, { lane: 'hl', start: 620 },
    { lane: 'vd', start:   80 }, { lane: 'vu', start: 720 },
  ];
  setup.forEach((s, i) => {
    cars.push({
      lane: s.lane,
      pos: s.start,
      speed: rand(65, 105),
      el: makeCarEl(CAR_COLORS[i % CAR_COLORS.length]),
    });
  });
})();

/** Líneas de detención activas para cada carril. */
function stopLinesFor(lane) {
  const linesArr = [];
  const bridgeBusy = bridge.state !== 'closed';
  if (lane === 'hr') {
    if (!hCanGo()) linesArr.push(232);              // semáforo + cebra
    if (bridgeBusy) linesArr.push(846);             // puente abierto
  }
  if (lane === 'hl') {
    if (!hCanGo()) linesArr.push(1200 - 402);       // se mide en "distancia recorrida"
    if (bridgeBusy) linesArr.push(1200 - 1004);
  }
  if (lane === 'vd' && !vCanGo()) linesArr.push(352);
  if (lane === 'vu' && !vCanGo()) linesArr.push(800 - 474);
  return linesArr;
}

/* Para simplificar los cuatro sentidos, cada auto avanza sobre una
   coordenada "d" (distancia recorrida) y luego se traduce a x/y.   */
function carXY(car) {
  switch (car.lane) {
    case 'hr': return { x: car.pos,        y: 396, rot: 0   };
    case 'hl': return { x: 1200 - car.pos, y: 428, rot: 180 };
    case 'vd': return { x: 316, y: car.pos,        rot: 90  };
    case 'vu': return { x: 348, y: 800 - car.pos,  rot: -90 };
  }
}

function laneLength(lane) {
  return (lane === 'hr' || lane === 'hl') ? 1200 : 800;
}

function updateTraffic(dt) {
  const speedFactor = state.cityOn ? 1 : 0;

  cars.forEach((car) => {
    let next = car.pos + car.speed * speedFactor * dt;

    // 1) Respetar semáforos y puente (líneas de detención)
    stopLinesFor(car.lane).forEach((line) => {
      const front = car.pos + 14;
      if (front <= line && next + 14 > line) next = line - 14;
    });

    // 2) No chocar con el auto de adelante (mismo carril)
    cars.forEach((other) => {
      if (other === car || other.lane !== car.lane) return;
      const ahead = other.pos > car.pos && other.pos - car.pos < 200;
      if (ahead && next > other.pos - CAR_GAP) next = other.pos - CAR_GAP;
    });

    car.pos = Math.max(car.pos, next);

    // 3) Reaparecer al salir del mapa (recorren distintas calles en bucle)
    if (car.pos > laneLength(car.lane) + 60) {
      car.pos = -60;
      car.speed = rand(65, 105);
    }

    // 4) Dibujar
    const { x, y, rot } = carXY(car);
    car.el.setAttribute('transform', `translate(${x} ${y}) rotate(${rot})`);
  });
}

/* ============================================================
   8. PUENTE LEVADIZO + BARCO
   ============================================================ */
const bridge = {
  state: 'closed',       // closed | opening | open | closing
  timer: 0,
  MOVE_TIME: 2.6,        // coincide con la transición CSS
};

function setBridge(target) {
  if (target === 'open'  && (bridge.state === 'open'  || bridge.state === 'opening')) return;
  if (target === 'close' && (bridge.state === 'closed' || bridge.state === 'closing')) return;

  bridge.state = target === 'open' ? 'opening' : 'closing';
  bridge.timer = 0;
  const el = $('#bridge');
  el.classList.add('moving');
  el.classList.toggle('open', target === 'open');
  log(target === 'open'
    ? 'Puente levadizo: apertura en curso. Tránsito detenido.'
    : 'Puente levadizo: cerrando. El tránsito se reanudará en segundos.');
  beep(target === 'open' ? 520 : 440, 0.12);
}

function updateBridge(dt) {
  if (bridge.state === 'opening' || bridge.state === 'closing') {
    bridge.timer += dt;
    if (bridge.timer >= bridge.MOVE_TIME) {
      bridge.state = bridge.state === 'opening' ? 'open' : 'closed';
      $('#bridge').classList.remove('moving');
      if (bridge.state === 'closed') log('Puente cerrado. Tránsito reanudado.');
      if (bridge.state === 'open')   log('Puente abierto. Paso náutico habilitado.');
    }
  }
}

/* ---- Barco ---- */
const boat = { y: 880, speed: 42, el: $('#boat') };

function updateBoat(dt) {
  if (!state.cityOn) return;

  const approaching = boat.y < 640 && boat.y > 330;   // zona de sensor náutico
  const underBridge = boat.y < 470 && boat.y > 350;

  // Sensor: al acercarse el barco, el puente se abre automáticamente
  if (approaching && bridge.state === 'closed') setBridge('open');

  // El barco espera al sur del puente hasta que esté completamente abierto
  const blocked = bridge.state !== 'open' && boat.y - boat.speed * dt < 500 && boat.y > 470;
  if (!blocked) boat.y -= boat.speed * dt;

  // Al terminar de pasar, el puente se cierra solo
  if (boat.y < 320 && bridge.state === 'open') setBridge('close');

  // Reaparece por el sur del río
  if (boat.y < -80) boat.y = 900;

  boat.el.setAttribute('transform', `translate(925 ${boat.y})`);
}

/* ============================================================
   9. ESTACIONAMIENTO INTELIGENTE
   ============================================================ */
const parking = {
  barrierOpen: false,
  mode: 'auto',          // auto | forced-open | forced-closed
  modeTimer: 0,
  spawnTimer: 4,
  cars: [],              // autos del estacionamiento (llegando / saliendo)
};

const freeSpots = () => SPOTS.filter(s => !s.occupied).length;

function setBarrier(open) {
  parking.barrierOpen = open;
  $('#barrierGroup').classList.toggle('open', open);
}

/** Actualiza el semáforo de disponibilidad y el contador del cartel. */
function renderParkingDisplay() {
  const free = freeSpots();
  $('#parkGreen').classList.toggle('on', free > 0);
  $('#parkRed').classList.toggle('on', free === 0);
  $('#parkCountText').textContent = free;
  $('#dashParking').textContent = `${free} / ${SPOTS.length}`;
}

/** Crea un auto del estacionamiento con su ruta de puntos (waypoints). */
function spawnParkingCar() {
  const el = makeCarEl('#e2e8f0');
  parking.cars.push({
    el,
    x: 151, y: 840,
    phase: 'arriving',      // arriving | waiting | parking | parked | leaving
    spot: null,
    waypoints: [{ x: 151, y: 762 }],   // hasta el sensor de la barrera
    wait: 0,
    dwell: rand(12, 30),
  });
}

/** Mueve un auto hacia su siguiente waypoint. Devuelve true al llegar. */
function moveTowards(car, dt, speed = 55) {
  const wp = car.waypoints[0];
  if (!wp) return true;
  const dx = wp.x - car.x, dy = wp.y - car.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (dist <= step) {
    car.x = wp.x; car.y = wp.y;
    car.waypoints.shift();
    return car.waypoints.length === 0;
  }
  car.x += (dx / dist) * step;
  car.y += (dy / dist) * step;
  car.rot = Math.atan2(dy, dx) * 180 / Math.PI;
  return false;
}

function updateParking(dt) {
  // Modo manual con tiempo limitado: luego vuelve al automático
  if (parking.mode !== 'auto') {
    parking.modeTimer -= dt;
    if (parking.modeTimer <= 0) {
      parking.mode = 'auto';
      log('Barrera del estacionamiento: control automático restablecido.');
    }
  }
  if (parking.mode === 'forced-open'  && !parking.barrierOpen) setBarrier(true);
  if (parking.mode === 'forced-closed' && parking.barrierOpen) setBarrier(false);

  // Llegada periódica de autos
  if (state.cityOn) {
    parking.spawnTimer -= dt;
    const movingCars = parking.cars.filter(c => c.phase !== 'parked').length;
    if (parking.spawnTimer <= 0 && movingCars < 2) {
      spawnParkingCar();
      parking.spawnTimer = rand(7, 13);
    }
  }

  const sensorBusy = parking.cars.some(c => c.phase === 'waiting' || (c.phase === 'arriving' && c.y < 790));
  $('#parkSensor').classList.toggle('active', sensorBusy);

  parking.cars.forEach((car) => {
    switch (car.phase) {
      case 'arriving':
        if (moveTowards(car, dt)) car.phase = 'waiting';
        break;

      case 'waiting': {
        car.wait += dt;
        const canEnter = freeSpots() > 0 && parking.mode !== 'forced-closed';
        // La barrera solo se abre si hay espacio disponible
        if (canEnter) {
          if (parking.mode === 'auto' && !parking.barrierOpen) setBarrier(true);
          if (parking.barrierOpen && car.wait > 1.1) {
            car.spot = SPOTS.find(s => !s.occupied);
            car.spot.occupied = true;
            car.spot.mark.setAttribute('stroke', '#f87171');
            car.waypoints = [
              { x: 151, y: 700 },
              { x: car.spot.x, y: 700 },
              { x: car.spot.x, y: car.spot.y },
            ];
            car.phase = 'parking';
            renderParkingDisplay();
            log(`Vehículo ingresando. Espacios libres: ${freeSpots()}.`);
          }
        } else if (car.wait > 8) {
          // Sin espacio o barrera forzada: el auto se retira
          car.waypoints = [{ x: 151, y: 850 }];
          car.phase = 'leaving';
          log('Estacionamiento completo: vehículo redirigido.');
        }
        break;
      }

      case 'parking':
        if (moveTowards(car, dt)) {
          car.phase = 'parked';
          car.timer = car.dwell;
          // Cierra la barrera cuando el auto ya pasó el sensor
          if (parking.mode === 'auto') setBarrier(false);
        }
        break;

      case 'parked':
        car.timer -= dt;
        if (car.timer <= 0 && state.cityOn) {
          car.spot.occupied = false;
          car.spot.mark.setAttribute('stroke', '#38bdf8');
          car.spot = null;
          car.waypoints = [
            { x: car.x, y: 700 },
            { x: 151, y: 700 },
            { x: 151, y: 850 },
          ];
          car.phase = 'leaving';
          if (parking.mode === 'auto') setBarrier(true);   // salida habilitada
          renderParkingDisplay();
          log(`Vehículo saliendo. Espacios libres: ${freeSpots()}.`);
        }
        break;

      case 'leaving':
        if (moveTowards(car, dt)) {
          car.el.remove();
          car.done = true;
          if (parking.mode === 'auto') setBarrier(false);
        }
        break;
    }
    car.el.setAttribute('transform', `translate(${car.x} ${car.y}) rotate(${car.rot ?? -90})`);
  });

  parking.cars = parking.cars.filter(c => !c.done);
}

/** Al apagar la ciudad, deja el estacionamiento en un estado limpio:
    los autos que iban hacia un cajón se estacionan al instante,
    los que llegaban o salían se retiran, y la barrera queda cerrada. */
function shutdownParking() {
  parking.cars = parking.cars.filter((car) => {
    if (car.phase === 'parked') return true;              // ya estacionado: se queda
    if (car.phase === 'parking' && car.spot) {            // en camino al cajón: llega al instante
      car.x = car.spot.x;
      car.y = car.spot.y;
      car.waypoints = [];
      car.phase = 'parked';
      car.timer = car.dwell;
      car.el.setAttribute('transform', `translate(${car.x} ${car.y}) rotate(-90)`);
      return true;
    }
    car.el.remove();                                      // llegando / esperando / saliendo: se retira
    return false;
  });
  parking.mode = 'auto';
  setBarrier(false);
  $('#parkSensor').classList.remove('active');
  renderParkingDisplay();
}

/* ============================================================
   10. PARQUE DE DIVERSIONES
   ============================================================ */
function setPark(on) {
  state.parkOn = on && state.cityOn;
  $('#funpark').classList.toggle('park-off', !state.parkOn);
  $('#funpark').classList.toggle('park-on', state.parkOn);
  $('#btnPark').classList.toggle('active', state.parkOn);
}

/* ============================================================
   11. DRONES DE VIGILANCIA
   ============================================================ */
const drones = [];
(function buildDrones() {
  const layer = $('#drones');
  const conf = [
    { y: 60,  speed: 55,  dir: 1  },
    { y: 500, speed: 42,  dir: -1 },
  ];
  conf.forEach((c, i) => {
    const g = svgEl('g', { 'data-tip': 'Dron de vigilancia urbana' }, layer);
    svgEl('rect',   { x: -8, y: -3, width: 16, height: 6, rx: 3, fill: '#94a3b8' }, g);
    svgEl('line',   { x1: -11, y1: 0, x2: 11, y2: 0, stroke: '#64748b', 'stroke-width': 2 }, g);
    svgEl('circle', { cx: -11, cy: 0, r: 3, fill: '#334155' }, g);
    svgEl('circle', { cx:  11, cy: 0, r: 3, fill: '#334155' }, g);
    svgEl('circle', { cx: 0, cy: -5, r: 2, fill: i ? '#f87171' : '#22d3ee', class: 'drone-led' }, g);
    drones.push({ el: g, x: rand(0, 1200), baseY: c.y, speed: c.speed, dir: c.dir, t: rand(0, 10) });
  });
})();

function updateDrones(dt) {
  drones.forEach((d) => {
    d.t += dt;
    d.x += d.speed * d.dir * dt;
    if (d.dir > 0 && d.x > 1260) d.x = -60;
    if (d.dir < 0 && d.x < -60)  d.x = 1260;
    const y = d.baseY + Math.sin(d.t * 1.6) * 12;   // vuelo ondulante
    d.el.setAttribute('transform', `translate(${d.x} ${y})`);
  });
}

/* ============================================================
   12. PANEL DE CONTROL (botones)
   ============================================================ */
function setCity(on) {
  state.cityOn = on;
  document.body.classList.toggle('city-off', !on);
  $('#cityOffOverlay').classList.toggle('hidden', on);
  if (!on) {
    setLights(false, true);
    setPark(false);
    shutdownParking();
    log('Ciudad apagada. Todos los sistemas en reposo.');
  } else {
    state.lightsAuto = true;
    setLights(state.isNight, true);
    setPark(true);
    log('Ciudad encendida. Todos los sistemas operativos.');
  }
  refreshWindows();
}

function setPaused(p) {
  state.paused = p;
  document.body.classList.toggle('paused', p);
  p ? citySvg.pauseAnimations() : citySvg.unpauseAnimations();
  const btn = $('#btnPause');
  btn.textContent = p ? '▶ Reanudar todo' : '⏸ Pausar todo';
  btn.classList.toggle('active', p);
  log(p ? 'Simulación en pausa.' : 'Simulación reanudada.');
}

/* ---- Conexión de todos los botones ---- */
const buttonActions = {
  btnCityOn:  () => setCity(true),
  btnCityOff: () => setCity(false),
  btnNight:   () => { setNight(true,  true); log('Modo noche forzado desde el panel.'); },
  btnDay:     () => { setNight(false, true); log('Modo día forzado desde el panel.'); },
  btnLights:  () => {
    setLights(!state.lightsOn);
    log(state.lightsOn ? 'Alumbrado público encendido (manual).' : 'Alumbrado público apagado (manual).');
  },
  btnCycle:   () => { advancePhase(); log('Ciclo de semáforos avanzado manualmente.'); },
  btnBridgeOpen:  () => setBridge('open'),
  btnBridgeClose: () => setBridge('close'),
  btnBarrierOpen: () => {
    parking.mode = 'forced-open'; parking.modeTimer = 8;
    setBarrier(true);
    log('Barrera abierta manualmente (8 s, luego vuelve al modo automático).');
  },
  btnBarrierClose: () => {
    parking.mode = 'forced-closed'; parking.modeTimer = 8;
    setBarrier(false);
    log('Barrera cerrada manualmente (8 s, luego vuelve al modo automático).');
  },
  btnPark:  () => {
    setPark(!state.parkOn);
    log(state.parkOn ? 'Parque de diversiones activado. ¡Que giren las luces!' : 'Parque de diversiones detenido.');
  },
  btnWeather: () => {
    // Cicla en orden los 4 climas: despejado → nublado → lluvia → nieve
    const idx = WEATHER_TYPES.findIndex(w => w.id === state.weather);
    setWeather(WEATHER_TYPES[(idx + 1) % WEATHER_TYPES.length].id, true);
  },
  btnPause: () => setPaused(!state.paused),
  btnSound: () => {
    state.soundOn = !state.soundOn;
    $('#btnSound').textContent = state.soundOn ? '🔊 Sonido: ON' : '🔇 Sonido: OFF';
    $('#btnSound').classList.toggle('active', state.soundOn);
    beep(880, 0.1);
  },
};

Object.entries(buttonActions).forEach(([id, fn]) => {
  document.getElementById(id).addEventListener('click', () => { beep(); fn(); });
});

/* ============================================================
   13. DASHBOARD EN TIEMPO REAL
   ============================================================ */
function updateDashboard() {
  // Hora digital (real)
  const now = new Date();
  const hhmmss = now.toLocaleTimeString('es-CL', { hour12: false });
  $('#clock').textContent     = hhmmss;
  $('#dashClock').textContent = hhmmss;

  // Temperatura simulada (según modo día/noche y clima actual)
  const w = currentWeather();
  const target = state.isNight ? w.tNight : w.tDay;
  state.temp += (target - state.temp) * 0.08 + rand(-0.15, 0.15);
  $('#dashTemp').textContent = state.temp.toFixed(1);

  // Vehículos activos
  const moving = cars.length + parking.cars.filter(c => c.phase !== 'parked').length;
  $('#dashCars').textContent = state.cityOn ? moving : 0;

  // Estados de sistemas
  const bridgeLabels = { closed: 'Cerrado', opening: 'Abriendo…', open: 'Abierto', closing: 'Cerrando…' };
  $('#dashBridge').textContent = bridgeLabels[bridge.state];
  $('#dashLights').textContent = state.lightsOn ? 'Encendido' : 'Apagado';

  const phaseLabels = { hGreen: 'Verde (avenida)', hYellow: 'Amarillo', vGreen: 'Verde (vertical)', vYellow: 'Amarillo' };
  $('#dashLight').textContent = phaseLabels[phaseName()];

  // Consumo energético simulado
  let kw = state.cityOn ? 82 : 6;
  if (state.lightsOn) kw += LAMP_POS.length * 1.2;
  if (state.parkOn)   kw += state.isNight ? 74 : 58;
  if (bridge.state === 'opening' || bridge.state === 'closing') kw += 26;
  kw += moving * 1.8 + rand(-2, 2);
  state.energy = Math.max(0, kw);
  $('#dashEnergy').textContent = state.energy.toFixed(0);

  // Ciudadanos conectados (pequeña variación aleatoria)
  state.citizens += Math.round(rand(-6, 8));
  $('#dashCitizens').textContent = state.citizens.toLocaleString('es-CL');

  // Energía ahorrada por alumbrado inteligente
  $('#dashSaved').textContent = state.energySaved.toFixed(1);

  renderParkingDisplay();
}

setInterval(updateDashboard, 1000);

/* ============================================================
   14. BUCLE PRINCIPAL DE ANIMACIÓN
   ============================================================ */
let lastTime = performance.now();

function loop(now) {
  requestAnimationFrame(loop);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;          // evita saltos al cambiar de pestaña

  updateParticles(dt);               // las partículas siguen aun en pausa (ambiente)
  if (state.paused) return;

  // Ciclos ambientales
  updateDayNight(dt);
  updateWeather(dt);
  updateMapRain(dt);
  updateMapSnow(dt);

  // Ahorro energético: de día el alumbrado LED permanece apagado
  if (state.cityOn) {
    state.energySaved += (!state.isNight && !state.lightsOn ? 0.05 : 0.008) * dt * 10;
  }

  if (state.cityOn) {
    updateLights(dt);
    updatePedestrian(dt);
    updateTraffic(dt);
    updateBoat(dt);
    updateBridge(dt);
    updateParking(dt);
    updateDrones(dt);
    if (state.parkOn) {
      updateFerris(dt);
      updateCarousel(dt);
    }
  }
}

/* ---------- Arranque de la simulación ---------- */
setNight(false);
renderLights();
renderParkingDisplay();
setPark(true);
updateStadiumRoof();
updateDashboard();
requestAnimationFrame(loop);

console.log('%cSMART CITY v1.0 — todos los sistemas en línea 🏙⚡',
  'color:#22d3ee; font-weight:bold; font-size:14px;');
