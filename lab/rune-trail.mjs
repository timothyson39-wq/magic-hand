export function createRuneTrail(canvas, video) {
  const brush = canvas.getContext('2d');
  return stroke => {
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    brush.clearRect(0, 0, canvas.width, canvas.height);
    if (!stroke?.length) return;

    brush.beginPath();
    for (const [index, point] of stroke.entries()) {
      const x = point.x * canvas.width;
      const y = point.y * canvas.height;
      if (index === 0) brush.moveTo(x, y);
      else brush.lineTo(x, y);
    }
    brush.strokeStyle = '#f0c579';
    brush.lineWidth = 4;
    brush.lineCap = 'round';
    brush.lineJoin = 'round';
    brush.stroke();
  };
}
