const packageUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
const modelUrl = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export function createHandCamera(video, { onFrame, onStatus, shouldTrack = () => true }) {
  let stream;
  let tracker;
  let animation;
  let session = 0;
  let active = false;

  function stop(message = 'Camera off') {
    active = false;
    session++;
    cancelAnimationFrame(animation);
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    video.srcObject = null;
    tracker?.close();
    tracker = undefined;
    onStatus('off', message);
  }

  async function start() {
    if (active || document.hidden) return;
    active = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      stop('Camera access requires localhost or HTTPS and a supported browser.');
      return;
    }

    const activeSession = ++session;
    onStatus('permission', 'Waiting for camera permission…');
    try {
      const openedStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      if (activeSession !== session) {
        openedStream.getTracks().forEach(track => track.stop());
        return;
      }
      stream = openedStream;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (activeSession === session) stop('The camera disconnected.');
      }, { once: true });
      video.srcObject = stream;
      await video.play();
      if (activeSession !== session) return;

      onStatus('loading', 'Loading hand tracking…');
      const { HandLandmarker, FilesetResolver } = await import(packageUrl + '/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(packageUrl + '/wasm');
      if (activeSession !== session) return;
      const loadedTracker = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: modelUrl },
        runningMode: 'VIDEO',
        numHands: 1,
      });
      if (activeSession !== session) {
        loadedTracker.close();
        return;
      }
      tracker = loadedTracker;
      onStatus('ready', 'Looking for a hand');
      let lastVideoTime = -1;
      function frame(now) {
        try {
          if (shouldTrack() && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            onFrame(tracker.detectForVideo(video, now), now);
          }
          animation = requestAnimationFrame(frame);
        } catch {
          stop('Tracking stopped unexpectedly. Try restarting the camera.');
        }
      }
      animation = requestAnimationFrame(frame);
    } catch (error) {
      if (activeSession !== session) return;
      const message = error.name === 'NotAllowedError' ? 'Allow camera access in your browser and try again.'
        : error.name === 'NotFoundError' ? 'No webcam was found.'
        : error.name === 'NotReadableError' ? 'The camera is busy or unavailable. Close other camera apps and try again.'
        : 'Could not start hand tracking. Check your connection and try again.';
      stop(message);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) stop('Camera stopped while this tab was hidden. Enable it again when ready.');
  });
  window.addEventListener('pagehide', () => stop());
  return { start, stop };
}
