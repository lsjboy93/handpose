// 웹 제스쳐 인식 PoC
// MediaPipe Tasks Vision - Gesture Recognizer 사용 (브라우저 클라이언트에서 전부 실행)
import {
  GestureRecognizer,
  FilesetResolver,
  DrawingUtils,
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

const video = document.getElementById("webcam");
const overlay = document.getElementById("overlay");
const ctx = overlay.getContext("2d");
const statusEl = document.getElementById("status");
const startBtn = document.getElementById("startBtn");

const gestureNameEl = document.getElementById("gestureName");
const gestureScoreEl = document.getElementById("gestureScore");
const demoBox = document.getElementById("demoBox");
const demoEmoji = document.getElementById("demoEmoji");
const demoText = document.getElementById("demoText");
const likeCountEl = document.getElementById("likeCount");

let gestureRecognizer = null;
let running = false;
let lastVideoTime = -1;
let likeCount = 0;
let lastTriggered = ""; // 같은 제스쳐 연속 트리거 방지용

const COLORS = ["#2a2f3a", "#3b5bdb", "#2f9e44", "#e8590c", "#9c36b5", "#0c8599"];
let colorIndex = 0;
let boxScale = 1;
let boxRotation = 0;

// 1) 모델 로드
async function initRecognizer() {
  statusEl.textContent = "모델 로딩 중...";
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numHands: 1,
  });
  statusEl.textContent = "모델 로드 완료. 카메라 권한을 요청합니다...";
}

// 2) 카메라 권한 + 스트림
async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480 },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  // 캔버스 크기를 영상에 맞춤
  overlay.width = video.videoWidth;
  overlay.height = video.videoHeight;
}

// 3) 인식 루프
const drawingUtils = () => new DrawingUtils(ctx);

function loop() {
  if (!running) return;
  const now = performance.now();

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const results = gestureRecognizer.recognizeForVideo(video, now);
    render(results);
  }
  requestAnimationFrame(loop);
}

function render(results) {
  ctx.clearRect(0, 0, overlay.width, overlay.height);

  // 손 랜드마크 그리기
  if (results.landmarks && results.landmarks.length) {
    const utils = drawingUtils();
    for (const landmarks of results.landmarks) {
      utils.drawConnectors(landmarks, GestureRecognizer.HAND_CONNECTIONS, {
        color: "#4f9dff",
        lineWidth: 3,
      });
      utils.drawLandmarks(landmarks, { color: "#ffffff", lineWidth: 1, radius: 3 });
    }
  }

  // 제스쳐 판정
  if (results.gestures && results.gestures.length) {
    const top = results.gestures[0][0];
    const name = top.categoryName;
    const score = top.score;
    gestureNameEl.textContent = name === "None" ? "—" : name;
    gestureScoreEl.textContent = `신뢰도 ${(score * 100).toFixed(0)}%`;

    if (score > 0.6 && name !== "None") {
      triggerAction(name);
    }
  } else {
    gestureNameEl.textContent = "—";
    gestureScoreEl.textContent = "";
    lastTriggered = "";
  }
}

// 4) 제스쳐 → UI 동작
function triggerAction(name) {
  // 동일 제스쳐가 계속 인식될 때 연속 트리거되지 않도록 디바운스
  if (name === lastTriggered) return;
  lastTriggered = name;

  switch (name) {
    case "Open_Palm":
      colorIndex = (colorIndex + 1) % COLORS.length;
      demoBox.style.background = COLORS[colorIndex];
      setDemo("🖐️", "색 변경!");
      break;
    case "Closed_Fist":
      boxScale = Math.max(0.5, boxScale - 0.15);
      applyTransform();
      setDemo("✊", "축소");
      break;
    case "Pointing_Up":
      boxScale = Math.min(1.8, boxScale + 0.15);
      applyTransform();
      setDemo("☝️", "확대");
      break;
    case "Victory":
      boxRotation += 45;
      applyTransform();
      setDemo("✌️", "회전");
      break;
    case "Thumb_Up":
      likeCount++;
      likeCountEl.textContent = likeCount;
      setDemo("👍", "좋아요!");
      break;
    case "Thumb_Down":
      likeCount = Math.max(0, likeCount - 1);
      likeCountEl.textContent = likeCount;
      setDemo("👎", "취소");
      break;
    default:
      break;
  }
}

function applyTransform() {
  demoBox.style.transform = `scale(${boxScale}) rotate(${boxRotation}deg)`;
}

function setDemo(emoji, text) {
  demoEmoji.textContent = emoji;
  demoText.textContent = text;
}

// 시작 버튼
startBtn.addEventListener("click", async () => {
  startBtn.disabled = true;
  try {
    if (!gestureRecognizer) await initRecognizer();
    await startCamera();
    running = true;
    statusEl.textContent = "인식 중... 손 제스쳐를 보여주세요.";
    loop();
  } catch (err) {
    console.error(err);
    statusEl.textContent = "오류: " + err.message + " (카메라 권한/HTTPS 확인 필요)";
    startBtn.disabled = false;
  }
});
