// Classic worker: the pinned MediaPipe WASM loader uses importScripts.
let tracker;
async function initialize() {
  const { loadTracker } = await import('./hand-camera.mjs');
  tracker = await loadTracker();
  self.postMessage({ ready: true });
}

self.onmessage = ({ data: { bitmap, now } }) => {
  try {
    const { landmarks, worldLandmarks } = tracker.detectForVideo(bitmap, now);
    self.postMessage({ landmarks, worldLandmarks });
  } catch {
    self.postMessage({ failed: true });
  } finally {
    bitmap.close();
  }
};
initialize().catch(() => self.postMessage({ failed: true }));
