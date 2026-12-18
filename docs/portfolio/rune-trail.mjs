export function createRuneTrail(canvas, video, maxWidth = Infinity) {
  const brush = canvas.getContext('2d');
  let painted = false;
  return (stroke, landmarks, phase, tip) => {
    const visible = Boolean(stroke?.length || landmarks?.length || (phase === 'aiming' && tip));
    if (!visible && !painted) return;
    painted = visible;
    const scale = Math.min(1, maxWidth / (video.videoWidth || 1));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    brush.clearRect(0, 0, canvas.width, canvas.height);
    if (!canvas.width || !canvas.height) return;
    const unit = Math.max(0.5, canvas.height / 480);
    function ring(x, y, radius, color) {
      brush.beginPath();
      brush.arc(x * canvas.width, y * canvas.height, radius * unit, 0, Math.PI * 2);
      brush.strokeStyle = '#151c21';
      brush.lineWidth = 7 * unit;
      brush.stroke();
      brush.strokeStyle = color;
      brush.lineWidth = 4 * unit;
      brush.stroke();
    }
    if (phase === 'aiming' && tip && Number.isFinite(tip.x) && Number.isFinite(tip.y)) {
      ring(1 - tip.x, tip.y, 13, '#84fff4');
    }
    for (const [index, point] of (landmarks ?? []).entries()) {
      brush.beginPath();
      brush.arc((1 - point.x) * canvas.width, point.y * canvas.height, index === 8 ? 7 : 4, 0, 2 * Math.PI);
      brush.fillStyle = index === 8 ? '#ffcf73' : '#84fff4';
      brush.fill();
    }
    if (!stroke?.length) return;

    brush.beginPath();
    for (const [index, point] of stroke.entries()) {
      const x = point.x * canvas.width;
      const y = point.y * canvas.height;
      if (index === 0) brush.moveTo(x, y);
      else brush.lineTo(x, y);
    }
    brush.lineCap = 'round';
    brush.lineJoin = 'round';
    brush.strokeStyle = '#151c21';
    brush.lineWidth = 9 * unit;
    brush.stroke();
    brush.strokeStyle = '#f0c579';
    brush.lineWidth = 5 * unit;
    brush.stroke();
    // The detector already mirrors stroke coordinates, unlike raw camera tips.
    const end = stroke.at(-1);
    if (phase === 'paused') ring(end.x, end.y, 21, '#ff9677');
    else ring(end.x, end.y, 8, '#ffda8a');
  };
}
