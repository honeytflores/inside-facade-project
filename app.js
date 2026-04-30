const EMOTIONS = ['happy', 'sad', 'angry', 'fearful', 'disgusted', 'surprised', 'neutral'];

const EMOTION_EMOJI = {
  happy:     '◉‿◉',
  sad:       '◉︵◉',
  angry:     'ಠ_ಠ',
  fearful:   '◉○◉',
  disgusted: '⊙_ʘ',
  surprised: '○_○',
  neutral:   '—_—',
};

const EMOTION_COLOR = {
  happy:     '#ffff00',
  sad:       '#4488ff',
  angry:     '#ff2222',
  fearful:   '#aa44ff',
  disgusted: '#44ff44',
  surprised: '#ff8800',
  neutral:   '#00ff88',
};

const EMOTION_BAR_CLASS = {
  happy:     'em-happy',
  sad:       'em-sad',
  angry:     'em-angry',
  fearful:   'em-fearful',
  disgusted: 'em-disgusted',
  surprised: 'em-surprised',
  neutral:   'em-neutral',
};

// ─── State ───────────────────────────────────────────────────────────────────
let isRunning = false;
let videoStream = null;
let detectionLoop = null;
let modelsLoaded = false;
let frameCount = 0;
let faceCount = 0;
let emotionTally = {};
EMOTIONS.forEach(e => emotionTally[e] = 0);

// ─── DOM Refs ─────────────────────────────────────────────────────────────────
const video          = document.getElementById('webcam');
const overlayCanvas  = document.getElementById('overlay-canvas');
const placeholder    = document.getElementById('cam-placeholder');
const btnStart       = document.getElementById('btn-start');
const btnStop        = document.getElementById('btn-stop');
const btnSnap        = document.getElementById('btn-snapshot');
const statusBadge    = document.getElementById('status-badge');
const statusText     = document.getElementById('status-text');
const statusDot      = statusBadge.querySelector('.status-dot');
const domEmotion     = document.getElementById('dominant-emotion');
const domEmoji       = document.getElementById('dominant-emoji');
const domConf        = document.getElementById('dominant-conf');
const emotionBarsEl  = document.getElementById('emotion-bars');
const logConsole     = document.getElementById('log-console');
const statFrames     = document.getElementById('stat-frames');
const statFaces      = document.getElementById('stat-faces');
const statTop        = document.getElementById('stat-top');
const snapshotWrap   = document.getElementById('snapshot-wrap');
const snapshotCanvas = document.getElementById('snapshot-canvas');
const snapDownload   = document.getElementById('snap-download');
const videoWrap      = document.getElementById('video-wrap');

// ─── Boot Sequence ────────────────────────────────────────────────────────────
const bootLines = [
  'EMOTE.EXE INITIALIZING...',
  'CHECKING SYSTEM MEMORY... OK',
  'LOADING FACE DETECTION MODULE...',
  'LOADING LANDMARK DETECTOR...',
  'LOADING EMOTION CLASSIFIER...',
  'CALIBRATING PIXEL MATRIX...',
  'ALL SYSTEMS NOMINAL.',
  '',
  'PRESS START TO ENGAGE CAMERA.',
];

async function runBootSequence() {
  const bootLog = document.getElementById('boot-log');
  for (let i = 0; i < bootLines.length; i++) {
    await sleep(i === 0 ? 300 : 180 + Math.random() * 120);
    const line = document.createElement('div');
    line.className = 'boot-line';
    line.style.animationDelay = '0s';
    line.textContent = '> ' + bootLines[i];
    if (i === bootLines.length - 1) line.style.color = '#ffff00';
    bootLog.appendChild(line);
    bootLog.scrollTop = bootLog.scrollHeight;
  }
  await sleep(600);
  document.getElementById('boot-screen').style.transition = 'opacity 0.4s steps(8)';
  document.getElementById('boot-screen').style.opacity = '0';
  await sleep(400);
  document.getElementById('boot-screen').style.display = 'none';
  document.getElementById('app').style.opacity = '1';
  log('SYSTEM READY. MODELS WILL LOAD ON START.');
}

// ─── Logging ─────────────────────────────────────────────────────────────────
function log(msg, color = '#00aa55') {
  const ts = new Date().toLocaleTimeString('en-US', { hour12: false });
  const line = document.createElement('div');
  line.innerHTML = `<span style="color:#005533;">[${ts}]</span> <span style="color:${color};">${msg}</span>`;
  logConsole.appendChild(line);
  logConsole.scrollTop = logConsole.scrollHeight;
  // Keep log trimmed
  while (logConsole.children.length > 40) {
    logConsole.removeChild(logConsole.firstChild);
  }
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
function setStatus(text, color) {
  statusText.textContent = text;
  statusBadge.style.color = color;
  statusDot.style.background = color;
}

// ─── Model Loading ────────────────────────────────────────────────────────────
async function loadModels() {
  const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model';
  log('LOADING NEURAL NETWORK WEIGHTS...');
  setStatus('LOADING', '#ffff00');
  try {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
      faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
    ]);
    modelsLoaded = true;
    log('MODELS LOADED SUCCESSFULLY ✓', '#ffff00');
  } catch (err) {
    log('MODEL LOAD FAILED: ' + err.message, '#ff4444');
    log('TRYING ALTERNATE CDN...', '#ff8800');
    try {
      const ALT_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(ALT_URL),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(ALT_URL),
        faceapi.nets.faceExpressionNet.loadFromUri(ALT_URL),
      ]);
      modelsLoaded = true;
      log('MODELS LOADED (ALT CDN) ✓', '#ffff00');
    } catch (err2) {
      log('FATAL: ' + err2.message, '#ff2222');
      setStatus('ERROR', '#ff2222');
      throw err2;
    }
  }
}

// ─── Camera ───────────────────────────────────────────────────────────────────
async function startCamera() {
  log('REQUESTING CAMERA ACCESS...');
  try {
    videoStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    });
    video.srcObject = videoStream;
    await new Promise(res => video.onloadedmetadata = res);
    video.style.display = 'block';
    placeholder.style.display = 'none';
    overlayCanvas.width  = video.videoWidth;
    overlayCanvas.height = video.videoHeight;
    overlayCanvas.style.display = 'block';
    log(`CAMERA ACTIVE @ ${video.videoWidth}x${video.videoHeight}`, '#ffff00');
    return true;
  } catch (err) {
    log('CAMERA ERROR: ' + err.message, '#ff2222');
    setStatus('CAM ERR', '#ff2222');
    return false;
  }
}

function stopCamera() {
  if (videoStream) {
    videoStream.getTracks().forEach(t => t.stop());
    videoStream = null;
  }
  video.srcObject = null;
  video.style.display = 'none';
  overlayCanvas.style.display = 'none';
  placeholder.style.display = 'flex';
}

// ─── Detection Loop ───────────────────────────────────────────────────────────
async function detect() {
  if (!isRunning) return;

  const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 });

  try {
    const detections = await faceapi
      .detectAllFaces(video, options)
      .withFaceLandmarks(true)
      .withFaceExpressions();

    frameCount++;
    statFrames.textContent = frameCount;

    const ctx = overlayCanvas.getContext('2d');
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    if (detections.length > 0) {
      faceCount++;
      statFaces.textContent = faceCount;

      // Draw pixel-style overlays
      detections.forEach(det => {
        const box = det.detection.box;
        const expressions = det.expressions;
        const dominant = getDominant(expressions);

        // Update tally
        emotionTally[dominant.name]++;
        updateTopStat();

        // Draw bounding box — pixel style
        ctx.strokeStyle = EMOTION_COLOR[dominant.name] || '#00ff88';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 4]);
        ctx.strokeRect(box.x, box.y, box.width, box.height);
        ctx.setLineDash([]);

        // Corner ticks
        const t = 16;
        ctx.lineWidth = 4;
        [[box.x, box.y], [box.x + box.width, box.y],
         [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]
        ].forEach(([cx, cy], i) => {
          ctx.beginPath();
          const sx = i % 2 === 0 ? 1 : -1;
          const sy = i < 2 ? 1 : -1;
          ctx.moveTo(cx, cy);  ctx.lineTo(cx + sx * t, cy);
          ctx.moveTo(cx, cy);  ctx.lineTo(cx, cy + sy * t);
          ctx.stroke();
        });

        // Label bg + text
        const label = `${dominant.name.toUpperCase()} ${(dominant.score * 100).toFixed(0)}%`;
        ctx.font = 'bold 12px "Press Start 2P", monospace';
        const tw = ctx.measureText(label).width;
        const lx = box.x;
        const ly = box.y - 4;
        ctx.fillStyle = '#080c0a';
        ctx.fillRect(lx - 2, ly - 16, tw + 10, 20);
        ctx.strokeStyle = EMOTION_COLOR[dominant.name] || '#00ff88';
        ctx.lineWidth = 1;
        ctx.strokeRect(lx - 2, ly - 16, tw + 10, 20);
        ctx.fillStyle = EMOTION_COLOR[dominant.name] || '#00ff88';
        ctx.fillText(label, lx + 3, ly - 2);

        // Landmark dots (pixelated)
        if (det.landmarks) {
          ctx.fillStyle = EMOTION_COLOR[dominant.name] + '88';
          det.landmarks.positions.forEach((pt, idx) => {
            if (idx % 3 === 0) { // thin out for performance
              ctx.fillRect(Math.round(pt.x) - 1, Math.round(pt.y) - 1, 3, 3);
            }
          });
        }

        // Update UI
        updateEmotionUI(expressions, dominant);
      });
    } else {
      // No face
      if (frameCount % 30 === 0) {
        domEmotion.textContent = '---';
        domEmoji.textContent = '🔲';
        domConf.textContent = 'NO FACE DETECTED';
        domConf.style.color = '#ff4444';
        updateBarsEmpty();
      }
    }
  } catch (err) {
    // silently ignore detection errors mid-loop
  }

  detectionLoop = requestAnimationFrame(detect);
}

// ─── UI Updates ───────────────────────────────────────────────────────────────
function getDominant(expressions) {
  let top = { name: 'neutral', score: 0 };
  for (const [name, score] of Object.entries(expressions)) {
    if (score > top.score) top = { name, score };
  }
  return top;
}

function updateEmotionUI(expressions, dominant) {
  const color = EMOTION_COLOR[dominant.name] || '#00ff88';
  domEmotion.textContent = dominant.name.toUpperCase();
  domEmotion.style.color = color;
  domEmoji.textContent = EMOTION_EMOJI[dominant.name] || '?_?';
  domConf.textContent = `CONF: ${(dominant.score * 100).toFixed(1)}%`;
  domConf.style.color = color;
  updateBars(expressions);
}

function initBars() {
  emotionBarsEl.innerHTML = '';
  EMOTIONS.forEach(em => {
    const row = document.createElement('div');
    row.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <span class="vt323 text-sm" style="font-size:14px; color:${EMOTION_COLOR[em]}; min-width:80px;">${em.toUpperCase()}</span>
        <span id="pct-${em}" class="vt323 text-sm" style="font-size:14px; color:${EMOTION_COLOR[em]};">0%</span>
      </div>
      <div class="emotion-bar-track">
        <div id="bar-${em}" class="emotion-bar-fill ${EMOTION_BAR_CLASS[em]}" style="width:0%;"></div>
      </div>
    `;
    emotionBarsEl.appendChild(row);
  });
}

function updateBars(expressions) {
  EMOTIONS.forEach(em => {
    const val = expressions[em] || 0;
    const pct = Math.round(val * 100);
    const barEl = document.getElementById(`bar-${em}`);
    const pctEl = document.getElementById(`pct-${em}`);
    if (barEl) barEl.style.width = pct + '%';
    if (pctEl) pctEl.textContent = pct + '%';
  });
}

function updateBarsEmpty() {
  EMOTIONS.forEach(em => {
    const barEl = document.getElementById(`bar-${em}`);
    const pctEl = document.getElementById(`pct-${em}`);
    if (barEl) barEl.style.width = '0%';
    if (pctEl) pctEl.textContent = '0%';
  });
}

function updateTopStat() {
  let top = { name: 'neutral', count: 0 };
  for (const [em, cnt] of Object.entries(emotionTally)) {
    if (cnt > top.count) top = { name: em, count: cnt };
  }
  statTop.textContent = top.name.toUpperCase();
  statTop.style.color = EMOTION_COLOR[top.name] || '#00ff88';
}

// ─── Start / Stop ─────────────────────────────────────────────────────────────
async function startDetection() {
  btnStart.disabled = true;
  btnStart.style.opacity = '0.4';
  setStatus('LOADING', '#ffff00');

  if (!modelsLoaded) {
    try {
      await loadModels();
    } catch {
      btnStart.disabled = false;
      btnStart.style.opacity = '1';
      return;
    }
  }

  const ok = await startCamera();
  if (!ok) {
    btnStart.disabled = false;
    btnStart.style.opacity = '1';
    return;
  }

  isRunning = true;
  setStatus('LIVE', '#00ff88');
  log('DETECTION STARTED. SCANNING FOR FACES...', '#ffff00');
  initBars();

  btnStop.disabled = false;
  btnStop.style.opacity = '1';
  btnSnap.disabled = false;
  btnSnap.style.opacity = '1';

  detectionLoop = requestAnimationFrame(detect);
}

function stopDetection() {
  isRunning = false;
  if (detectionLoop) cancelAnimationFrame(detectionLoop);
  stopCamera();
  setStatus('OFFLINE', '#ff4444');
  log('DETECTION STOPPED.', '#ff4444');
  domEmotion.textContent = '---';
  domEmoji.textContent = '🔲';
  domConf.textContent = 'CONF: --.--%';
  domConf.style.color = '#00aa55';

  btnStart.disabled = false;
  btnStart.style.opacity = '1';
  btnStop.disabled = true;
  btnStop.style.opacity = '0.4';
  btnSnap.disabled = true;
  btnSnap.style.opacity = '0.4';
}

// ─── Snapshot ─────────────────────────────────────────────────────────────────
function takeSnapshot() {
  const sc = snapshotCanvas;
  sc.width  = video.videoWidth;
  sc.height = video.videoHeight;
  const ctx = sc.getContext('2d');
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(video, -sc.width, 0);
  ctx.restore();

  // Composite overlay
  const octx = overlayCanvas.getContext('2d');
  const imgData = octx.getImageData(0, 0, overlayCanvas.width, overlayCanvas.height);
  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = overlayCanvas.width;
  tmpCanvas.height = overlayCanvas.height;
  tmpCanvas.getContext('2d').putImageData(imgData, 0, 0);
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(tmpCanvas, -sc.width, 0);
  ctx.restore();

  // Pixel text watermark
  ctx.fillStyle = '#00ff88';
  ctx.font = '10px "Press Start 2P", monospace';
  ctx.fillText('EMOTE.EXE', 8, sc.height - 8);

  snapshotWrap.style.display = 'block';
  snapDownload.href = sc.toDataURL('image/png');
  log('SNAPSHOT CAPTURED ◈', '#ffff00');

  // Flash effect
  videoWrap.classList.add('detecting');
  setTimeout(() => videoWrap.classList.remove('detecting'), 600);
}

// ─── Button Wiring ────────────────────────────────────────────────────────────
btnStart.addEventListener('click', startDetection);
btnStop.addEventListener('click', stopDetection);
btnSnap.addEventListener('click', takeSnapshot);

// ─── Helpers ─────────────────────────────────────────────────────────────────
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Init ─────────────────────────────────────────────────────────────────────
runBootSequence();
