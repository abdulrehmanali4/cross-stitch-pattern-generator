// A transparent test motif, drawn locally so the demo works from file URLs.
function flower(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#285d48';
  ctx.fillRect(-4, 0, 8, 75);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = side === 1 ? '#479571' : '#285d48';
    ctx.fill(new Path2D('M0,71 Q-4,29 47,25 Q44,68 0,71Z'));
    ctx.restore();
  }
  ctx.fillStyle = color;
  ctx.translate(0, -25);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(0, 27, 19, 25, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#f6c052';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const sample = $('sample');
const blossom = $('blossom');
flower(blossom.getContext('2d'), 120, 120, 1.35, '#DB5772');
sample.onclick = () => {
  blossom.toBlob(data => {
    const image = new File([data], 'Meadow.png', { type: 'image/png' });
    $('size').value = 48;
    $('colors').value = 5;
    loadImage(image, true);
  });
};
