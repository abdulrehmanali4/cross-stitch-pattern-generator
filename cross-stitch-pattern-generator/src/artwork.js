// Finished artwork and local video export. No image uploads or network requests.
let mediaAnimation = 0,
  mediaRecorder = null,
  mediaStream = null,
  mediaCancelled = false,
  mediaURL = null;
function mediaStatus(s) {
  $('mediaStatus').textContent = s;
}
function finishOptions() {
  return {
    cloth: $('clothColor').value,
    frame: $('frameStyle').value,
    ratio: $('mediaRatio').value,
    mode: $('motion').value
  };
}
function buildArtwork(p, longSide, opts) {
  const W = opts.ratio === 'portrait' ? Math.round(longSide * .8) : longSide,
    H = longSide,
    base = canvas(W, H),
    layer = canvas(W, H),
    g = base.getContext('2d'),
    ink = layer.getContext('2d');
  g.fillStyle = opts.cloth;
  g.fillRect(0, 0, W, H);
  // Woven fabric: deterministic parallel strands, intersections, subtle holes.
  let pitch = Math.max(3, longSide / 330);
  for (let x = 0; x < W; x += pitch) {
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(x, 0, pitch * .35, H);
    g.fillStyle = 'rgba(75,49,24,.09)';
    g.fillRect(x + pitch * .65, 0, Math.max(.5, pitch * .14), H);
  }
  for (let y = 0; y < H; y += pitch) {
    g.fillStyle = 'rgba(255,255,255,.15)';
    g.fillRect(0, y, W, pitch * .35);
    g.fillStyle = 'rgba(75,49,24,.08)';
    g.fillRect(0, y + pitch * .7, W, Math.max(.5, pitch * .13));
  }
  const inset = longSide * .07,
    step = Math.min((W - 2 * inset) / p.w, (H - 2 * inset) / p.h),
    ox = (W - p.w * step) / 2,
    oy = (H - p.h * step) / 2;
  if (opts.frame !== 'none') {
    let f = longSide * .023;
    g.fillStyle = opts.frame === 'dark' ? '#33271f' : '#9c6939';
    g.fillRect(0, 0, W, f);
    g.fillRect(0, H - f, W, f);
    g.fillRect(0, 0, f, H);
    g.fillRect(W - f, 0, f, H);
    g.strokeStyle = 'rgba(255,255,255,.36)';
    g.lineWidth = f * .12;
    g.strokeRect(f * .4, f * .4, W - f * .8, H - f * .8);
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = `rgba(36,20,10,${.13 * (1 - k / 9)})`;
      g.lineWidth = 1;
      g.strokeRect(f + k, f + k, W - 2 * f - 2 * k, H - 2 * f - 2 * k);
    }
  }
  const order = p.cells.map((v, i) => v < 0 ? -1 : i).filter(i => i >= 0);
  if (opts.mode === 'color') order.sort((a, b) => p.cells[a] - p.cells[b] || a - b);
  function stitch(i) {
    let col = p.palette[p.cells[i]].hex,
      x = ox + i % p.w * step,
      y = oy + Math.floor(i / p.w) * step,
      a = step * .15,
      b = step * .85;
    const line = (x1, y1, x2, y2, color, width) => {
      ink.strokeStyle = color;
      ink.lineWidth = width;
      ink.lineCap = 'round';
      ink.beginPath();
      ink.moveTo(x1, y1);
      ink.lineTo(x2, y2);
      ink.stroke();
    };
    line(x + a, y + a + step * .08, x + b, y + b + step * .08, 'rgba(34,24,16,.24)', step * .31);
    line(x + b, y + a + step * .08, x + a, y + b + step * .08, 'rgba(34,24,16,.24)', step * .31);
    line(x + a, y + a, x + b, y + b, col, step * .28);
    line(x + a - step * .04, y + a, x + b - step * .04, y + b, 'rgba(255,255,255,.18)', step * .055);
    line(x + b, y + a, x + a, y + b, col, step * .29);
    line(x + b - step * .04, y + a, x + a - step * .04, y + b, 'rgba(255,255,255,.3)', step * .05);
  }
  let drawn = 0;
  return {
    W,
    H,
    base,
    layer,
    order,
    drawTo(fraction) {
      let n = Math.floor(clamp(fraction, 0, 1) * order.length);
      if (n < drawn) {
        ink.clearRect(0, 0, W, H);
        drawn = 0;
      }
      for (; drawn < n; drawn++) stitch(order[drawn]);
    },
    compose(target, progress) {
      target.width !== W && (target.width = W);
      target.height !== H && (target.height = H);
      let c = target.getContext('2d');
      c.clearRect(0, 0, W, H);
      c.drawImage(base, 0, 0);
      if (opts.mode === 'zoom') {
        this.drawTo(1);
        let scale = .92 + .08 * progress;
        c.save();
        c.translate(W / 2, H / 2);
        c.scale(scale, scale);
        c.drawImage(layer, -W / 2, -H / 2);
        c.restore();
      } else if (opts.mode === 'fade') {
        this.drawTo(1);
        c.globalAlpha = Math.min(1, progress / .75);
        c.drawImage(layer, 0, 0);
        c.globalAlpha = 1;
      } else {
        this.drawTo(Math.min(1, progress / .8));
        c.drawImage(layer, 0, 0);
      }
    }
  };
}
function mediaSnapshot() {
  return JSON.parse(JSON.stringify(pattern));
}
function finishedPreview() {
  if (!pattern) return;
  stopMedia();
  let a = buildArtwork(mediaSnapshot(), 720, finishOptions());
  a.compose($('artwork'), 1);
  mediaStatus('Finished artwork preview. The exported image uses the selected PNG resolution.');
}
function finalPNG() {
  if (!pattern) return;
  let a = buildArtwork(mediaSnapshot(), +$('pngSize').value, finishOptions()),
    c = canvas(a.W, a.H);
  a.compose(c, 1);
  c.toBlob(b => {
    if (b) download(b, filename() + '_Finished_Cross_Stitch.png', 'image/png');else mediaStatus('Image export failed. Try the smaller resolution.');
  });
}
function lockMedia(on) {
  for (let id of ['previewMotion', 'recordVideo', 'finishedPreview', 'motion', 'duration', 'videoSize', 'mediaRatio', 'clothColor', 'frameStyle']) $(id).disabled = on;
  $('stopMedia').disabled = !on;
}
function stopMedia() {
  mediaCancelled = true;
  cancelAnimationFrame(mediaAnimation);
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.__cancelled = true;
    mediaRecorder.stop();
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }
  lockMedia(false);
}
function supportedVideo() {
  if (typeof MediaRecorder === 'undefined') return [];
  return ['video/mp4;codecs=avc1.42001f', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].filter(t => MediaRecorder.isTypeSupported(t));
}
function runMotion(record = false) {
  if (!pattern) return;
  stopMedia();
  mediaCancelled = false;
  const opts = finishOptions(),
    seconds = num('duration', 4, 30),
    size = record ? +$('videoSize').value : 720,
    p = mediaSnapshot(),
    art = buildArtwork(p, size, opts),
    out = $('artwork'),
    name = filename();
  let chunks = [],
    stream = null,
    rec = null;
  try {
    art.compose(out, 0);
    if (record) {
      const supported = supportedVideo(),
        requested = $('videoFormat').value,
        mime = supported.find(t => requested === 'auto' || t.startsWith('video/' + requested));
      if (!mime) throw Error(requested === 'mp4' ? 'MP4 is unavailable in this browser. Select Auto / WebM or use a newer Chrome or Edge.' : 'Video recording is unavailable in this browser.');
      stream = out.captureStream(30);
      mediaStream = stream;
      rec = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 8000000
      });
      mediaRecorder = rec;
      rec.ondataavailable = e => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onerror = e => {
        mediaStatus('Recording failed. Try 720p or another format.');
        stopMedia();
      };
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (mediaRecorder === rec) {
          mediaRecorder = null;
          mediaStream = null;
          lockMedia(false);
        }
        if (rec.__cancelled) {
          if (!mediaRecorder) mediaStatus('Stopped. Incomplete video was not downloaded.');
          return;
        }
        let type = rec.mimeType || mime,
          blob = new Blob(chunks, {
            type
          });
        if (!blob.size) return mediaStatus('No video frames were recorded.');
        if (mediaURL) URL.revokeObjectURL(mediaURL);
        mediaURL = URL.createObjectURL(blob);
        $('videoResult').src = mediaURL;
        $('videoResult').hidden = false;
        download(blob, name + '_Stitch_Video.' + (type.includes('mp4') ? 'mp4' : 'webm'), type);
        mediaStatus('Video downloaded (' + (type.includes('mp4') ? 'MP4' : 'WebM') + '). Play it below to review.');
      };
      rec.start(1000);
    }
    lockMedia(true);
    let start = null;
    function tick(now) {
      if (mediaCancelled) return;
      if (start === null) start = now;
      let progress = Math.min(1, (now - start) / (seconds * 1000));
      art.compose(out, progress);
      $('mediaProgress').value = progress;
      mediaStatus((record ? 'Recording' : 'Previewing') + ' · ' + Math.round(progress * 100) + '%' + (record ? ' · Keep this tab visible' : ''));
      if (progress < 1) mediaAnimation = requestAnimationFrame(tick);else {
        if (rec && rec.state === 'recording') rec.stop();else {
          lockMedia(false);
          mediaStatus('Preview finished. Download the video when ready.');
        }
      }
    }
    mediaAnimation = requestAnimationFrame(tick);
  } catch (e) {
    stopMedia();
    mediaStatus(e.message);
  }
}
$('finishedPreview').onclick = finishedPreview;
$('finalPNG').onclick = finalPNG;
$('previewMotion').onclick = () => runMotion(false);
$('recordVideo').onclick = () => runMotion(true);
$('stopMedia').onclick = stopMedia;
for (let id of ['clothColor', 'frameStyle', 'mediaRatio']) $(id).onchange = finishedPreview;
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mediaRecorder && mediaRecorder.state === 'recording') {
    stopMedia();
    mediaStatus('Recording cancelled because the tab was hidden. Keep it visible and retry to avoid missing frames.');
  }
});
$('videoSupport').textContent = supportedVideo().some(t => t.startsWith('video/mp4')) ? 'This browser supports MP4 recording.' : 'MP4 is not supported here; Auto uses WebM. Chrome / Edge recommended.';
