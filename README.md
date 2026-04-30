# EMOTE.EXE — Emotion Detection Web App

A retro style real-time facial emotion detection system built using modern browser-based AI. EMOTE.EXE uses your webcam to analyze facial expressions and classify emotions instantly with a pixel-art interface.

---

## Features

-  Real-time webcam-based face detection  
-  Emotion classification (happy, sad, angry, fearful, disgusted, surprised, neutral)  
-  Live emotion probability bars  
-  Dominant emotion display with confidence score  
-  Session statistics (frames processed, faces detected, top emotion)  
-  Snapshot capture with overlay + download option  
-  Retro pixel UI with boot animation and system logs  

---

## Tech Stack

- Frontend: Vanilla JavaScript (ES6)  
- AI Model: face-api.js  
- Styling: Tailwind CSS  
- Rendering: HTML5 Canvas  
- Browser APIs: WebRTC (getUserMedia)  

---

##  Getting Started (Run Locally)

### 1. Clone or Download the Project
```bash
git clone https://github.com/kevsvoid/emotion-detection
cd emote-exe
```

### 2. Run a Local Server
```bash
python3 -m http.server 8080
```

### 3. Open in Browser
```bash
http://localhost:8080
```

---

##  How to Use
### 1. Open the app in your browser
### 2. Wait for the boot sequence to finish
### 3. Click ▶ START
### 4. Allow camera access when prompted
### 5. View detected emotions in real-time
### 6. Click ◈ SNAP to capture a snapshot

---
## Notes

- Camera access is required for detection 
- Works best in modern browsers (Chrome, Edge)
- Internet is required to load AI models from CDN
- Performance may vary depending on device  

If you encounter issues:
```bash
# try restarting server or clearing cache
```

---

## 📂 Project Structure

```bash
emotion-detection/
├── index.html
├── app.js
└── README.md
```

---

## 📄 License

This project is for academic and educational purposes.