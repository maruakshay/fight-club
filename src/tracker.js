// Webcam -> hand landmarks. All processing is local.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
const LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
export async function makeLandmarker(mode = 'VIDEO') {
  const files = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  const make = delegate => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '/mediapipe/hand_landmarker.task', delegate }, runningMode: mode, numHands: 2, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.35 });
  try { return await make('GPU'); } catch { return make('CPU'); }
}
export class Tracker {
  constructor(video, canvas) { this.video = video; this.canvas = canvas; this.fps = 0; this.cost = 0; }
  async start(onHands) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 24 }, facingMode: 'user' } });
    this.video.srcObject = stream; await this.video.play(); this.lm = await makeLandmarker(); let last = 0;
    const step = () => {
      const t = performance.now(); if (t > last && this.video.videoWidth) {
        const r = this.lm.detectForVideo(this.video, t); this.cost += (performance.now() - t - this.cost) * 0.1; this.fps += (1000 / (t - last) - this.fps) * 0.1; last = t;
        const hands = r.landmarks.map((lm, i) => ({ lm, world: r.worldLandmarks[i] })); this.draw(hands); onHands(hands, t, this.video.videoHeight / this.video.videoWidth);
      }
      this.video.requestVideoFrameCallback(step);
    };
    this.video.requestVideoFrameCallback(step);
  }
  draw(hands) {
    const c = this.canvas, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.lineWidth = 3; g.strokeStyle = '#f0a848'; g.beginPath();
    for (const { lm } of hands) for (const [a, b] of LINKS) { g.moveTo(lm[a].x * c.width, lm[a].y * c.height); g.lineTo(lm[b].x * c.width, lm[b].y * c.height); } g.stroke();
  }
}
