const EMOTIONS = ['happy', 'sad', 'angry', 'fearful', 'disgusted', 'surprised', 'neutral'];

const EMOTION_COLOR = {
  happy:     '#FFB33F', // Amber
  sad:       '#134E8E', // Navy
  angry:     '#C00707', // Deep Red
  fearful:   '#FF4400', // Bright Orange
  disgusted: '#C00707', // Deep Red
  surprised: '#FFB33F', // Amber
  neutral:   '#134E8E', // Navy
};

const EMOTION_BAR_CLASS = {
  happy:     'bg-[#FFB33F]',
  sad:       'bg-[#134E8E]',
  angry:     'bg-[#C00707]',
  fearful:   'bg-[#FF4400]',
  disgusted: 'bg-[#C00707]',
  surprised: 'bg-[#FFB33F]',
  neutral:   'bg-[#134E8E]',
};

// --- System State ---
let isRunning = false;
let videoStream = null;
let modelsLoaded = false;

// --- Elements ---
const video = document.getElementById('webcam');
const canvas = document.getElementById('overlay-canvas');
const logEl = document.getElementById('log-console');

function log(msg, color = '#FFB33F') {
  const line = document.createElement('div');
  line.innerHTML = `<span style="color:#134E8E;">></span> <span style="color:${color};">${msg}</span>`;
  logEl.appendChild(line);
  logEl.scrollTop = logEl.scrollHeight;
}

async function loadModels() {
  const URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model';
  log('SYNCING AI MODELS...');
  await faceapi.nets.tinyFaceDetector.loadFromUri(URL);
  await faceapi.nets.faceLandmark68TinyNet.loadFromUri(URL);
  await faceapi.nets.faceExpressionNet.loadFromUri(URL);
  modelsLoaded = true;
  log('SYSTEM ONLINE');
}

async function startDetection() {
  if (!modelsLoaded) await loadModels();
  try {
    videoStream = await navigator.mediaDevices.getUserMedia({ video: {} });
    video.srcObject = videoStream;
    video.onloadedmetadata = () => {
      canvas.width = video.offsetWidth;
      canvas.height = video.offsetHeight;
      isRunning = true;
      detect();
    };
    document.getElementById('btn-start').disabled = true;
    document.getElementById('btn-stop').disabled = false;
  } catch (err) {
    log('CAMERA ERROR', '#C00707');
  }
}

async function detect() {
  if (!isRunning) return;
  const detections = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
    .withFaceExpressions();

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (detections.length > 0) {
    const resized = faceapi.resizeResults(detections, { width: canvas.width, height: canvas.height });
    resized.forEach(det => {
      const best = Object.entries(det.expressions).reduce((a, b) => a[1] > b[1] ? a : b);
      const color = EMOTION_COLOR[best[0]];

      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.strokeRect(det.detection.box.x, det.detection.box.y, det.detection.box.width, det.detection.box.height);
      
      document.getElementById('dominant-emotion').textContent = best[0].toUpperCase();
      document.getElementById('dominant-emotion').style.color = color;
      
      // Update bars
      EMOTIONS.forEach(em => {
        const val = (det.expressions[em] || 0) * 100;
        const bar = document.getElementById(`bar-${em}`);
        if(bar) bar.style.width = val + '%';
      });
    });
  }
  requestAnimationFrame(detect);
}

document.getElementById('btn-start').addEventListener('click', startDetection);
document.getElementById('btn-stop').addEventListener('click', () => location.reload());