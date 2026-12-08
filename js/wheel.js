/* Disegna la ruota su un <canvas>. L'animazione la fa il CSS (rotate). */
(function () {
  const COLORS = ['#e63946', '#f6b93b', '#2a9d8f', '#3a86ff', '#8338ec', '#ff7b00', '#06d6a0', '#ef476f'];

  window.drawWheel = function (canvas, emojis) {
    const size = canvas.width;
    const ctx = canvas.getContext('2d');
    const c = size / 2;
    const r = c - 16;
    const n = emojis.length;
    const step = (Math.PI * 2) / n;

    ctx.clearRect(0, 0, size, size);

    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + i * step;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, r, a0, a0 + step);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fbf3e1';
      ctx.stroke();

      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(a0 + step / 2);
      ctx.translate(r * 0.64, 0);
      ctx.rotate(Math.PI / 2);
      ctx.font = Math.round(size * 0.115) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emojis[i], 0, 0);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#f6b93b';
    ctx.stroke();

    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + (i * step) / 2;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#fbf3e1';
      ctx.fill();
    }
  };
})();
