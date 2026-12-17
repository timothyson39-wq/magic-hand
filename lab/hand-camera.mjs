const packageUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
const modelUrl = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const stallTimeoutMs = 2000;
const fallbackFps = 15;
const maxResultAgeMs = 200;

export async function loadTracker() {
  const { HandLandmarker, FilesetResolver } = await import(packageUrl + '/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(packageUrl + '/wasm');
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: modelUrl },
    runningMode: 'VIDEO',
    numHands: 1,
  });
}

// Only video time matters here. A live feed without a visible hand is healthy.
export function createFrameGate() {
  let lastVideoTime;
  let waitingSince;
  return (now, tracking, videoTime) => {
    if (!tracking) {
      waitingSince = undefined;
      return 'wait';
    }
    if (Number.isFinite(videoTime) && videoTime !== lastVideoTime) {
      lastVideoTime = videoTime;
      waitingSince = now;
      return 'process';
    }
    waitingSince ??= now;
    return now - waitingSince >= stallTimeoutMs ? 'stalled' : 'wait';
  };
}

export function createHandCamera(video, { onFrame, onStatus, shouldTrack = () => true, conserveWhenIdle = () => false }) {
  let stream;
  let tracker;
  let worker;
  let startupTimer;
  let videoCallback;
  let animation;
  let watchdog;
  let generation = 0;
  let session = 0;
  let active = false;

  function cancelTracking() {
    cancelAnimationFrame(animation);
    if (videoCallback !== undefined) video.cancelVideoFrameCallback(videoCallback);
    videoCallback = undefined;
    clearTimeout(startupTimer);
    clearInterval(watchdog);
    worker?.terminate();
    worker = undefined;
  }

  function stop(message = 'Camera off') {
    active = false;
    session++;
    cancelTracking();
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
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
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
      const gate = createFrameGate();
      let pending;
      let nextScan = -Infinity;
      let direct = typeof globalThis.VideoFrame === 'function';
      let videoTime;
      let lastHand = -Infinity;
      const useVideoFrames = typeof video.requestVideoFrameCallback === 'function';
      function presented(now, metadata) {
        if (activeSession !== session) return;
        videoTime = metadata.mediaTime;
        videoCallback = video.requestVideoFrameCallback(presented);
        frame(now);
      }
      function ready() {
        clearTimeout(startupTimer);
        onStatus('ready', 'Looking for a hand', worker ? 'worker' : 'fallback');
        if (useVideoFrames) {
          videoCallback = video.requestVideoFrameCallback(presented);
          // No animation-frame polling on high-refresh displays. A frozen
          // stream never calls presented(), so keep a low-rate stall check.
          watchdog = setInterval(() => frame(performance.now()), 500);
        } else animation = requestAnimationFrame(frame);
      }
      async function fallback() {
        if (activeSession !== session) return;
        cancelTracking();
        pending = undefined;
        try {
          const loaded = await loadTracker();
          if (activeSession !== session) return loaded.close();
          tracker = loaded;
          ready();
        } catch {
          if (activeSession === session) stop('Could not start hand tracking. Check your connection and try again.');
        }
      }
      function failWorker() {
        if (activeSession !== session || !worker) return;
        fallback();
      }
      async function scan(now) {
        const job = { now, generation };
        pending = job;
        try {
          // A transferable VideoFrame can share the camera's backing store.
          // On unsupported devices retry with bitmaps, still in the worker.
          const bitmap = direct ? new VideoFrame(video) : await createImageBitmap(video);
          if (activeSession !== session || pending !== job || generation !== job.generation || !shouldTrack()) {
            bitmap.close();
            if (pending === job) pending = undefined;
            return;
          }
          try {
            worker.postMessage({ bitmap, now }, [bitmap]);
          } catch (error) {
            bitmap.close();
            throw error;
          }
        } catch {
          if (pending === job) rejectFrame();
        }
      }
      function rejectFrame() {
        if (!direct || !pending) return failWorker();
        direct = false;
        pending = undefined;
      }
      function receive({ data }) {
        if (activeSession !== session || !worker) return;
        if (data.failed) return rejectFrame();
        if (data.ready) return ready();
        const job = pending;
        pending = undefined;
        if (!job || generation !== job.generation || !shouldTrack()
            || performance.now() - job.now > maxResultAgeMs) return;
        try {
          if (data.landmarks?.length) {
            lastHand = job.now;
            nextScan = Math.min(nextScan, job.now + 1000/30);
          }
          onFrame(data, job.now);
        } catch {
          stop('Tracking stopped unexpectedly. Try restarting the camera.');
        }
      }
      function frame(now) {
        if (activeSession !== session) return;
        try {
          if (pending && now - pending.now >= stallTimeoutMs) return failWorker();
          const current = useVideoFrames ? videoTime : video.currentTime;
          const action = gate(now, shouldTrack(), video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA ? current : undefined);
          if (action === 'stalled') {
            stop('Camera frames stopped arriving. Restart the camera to resume tracking.');
            return;
          }
          // Skip intermediate frames instead of queuing gestures behind a slow scan.
          // Under load, skip alternate camera frames only after a full
          // second without a hand. Restore normal cadence on first detection.
          const idle = now - lastHand > 1000 && conserveWhenIdle();
          const interval = 1000 / (worker && !idle ? 30 : fallbackFps);
          // Allow small presentation jitter without accumulating a backlog.
          if (action === 'process' && !pending && now >= nextScan - (worker ? 6 : 2)) {
            nextScan = Math.max(nextScan, now - 3) + interval;
            if (worker) scan(now);
            else onFrame(tracker.detectForVideo(video, now), now);
          }
          if (activeSession === session && !useVideoFrames) animation = requestAnimationFrame(frame);
        } catch {
          stop('Tracking stopped unexpectedly. Try restarting the camera.');
        }
      }
      if (!globalThis.Worker || !globalThis.createImageBitmap || !globalThis.OffscreenCanvas) {
        return fallback();
      }
      try {
        worker = new Worker(new URL('./hand-worker.mjs', import.meta.url));
        worker.onmessage = receive;
        worker.onerror = worker.onmessageerror = failWorker;
        startupTimer = setTimeout(failWorker, 20000);
      } catch {
        return fallback();
      }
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
  return { start, stop, discardPending() { generation++; } };
}
