export function createRuneTrail(canvas, video) {
  const brush = canvas.getContext('2d');
  return (stroke, landmarks) => {
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    brush.clearRect(0, 0, canvas.width, canvas.height);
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
    brush.strokeStyle = '#f0c579';
    brush.lineWidth = 4;
    brush.lineCap = 'round';
    brush.lineJoin = 'round';
    brush.stroke();
  };
}
