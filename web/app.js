/* Miglioratore immagini · versione web
   Porta in JavaScript la pipeline di main.py (Pillow/NumPy): tutto avviene nel browser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var items = []; // { file, name, srcUrl, outBlob, outUrl, outName, status }
  var log = function (lvl, msg, data) { if (window.MFLog) MFLog[lvl]('app', msg, data); };

  /* ---------- Algoritmi (equivalenti a process_single_image) ---------- */
  function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }

  function whiteBalance(d) {
    var n = d.length / 4, s = [0, 0, 0];
    for (var i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; }
    var m = s.map(function (v) { return Math.max(v / n, 1); });
    var avg = (m[0] + m[1] + m[2]) / 3, f = m.map(function (v) { return avg / v; });
    for (i = 0; i < d.length; i += 4) {
      d[i] = clamp(d[i] * f[0]); d[i + 1] = clamp(d[i + 1] * f[1]); d[i + 2] = clamp(d[i + 2] * f[2]);
    }
  }

  function brightness(d) { // ImageStat mean -> ImageEnhance.Brightness
    var n = d.length / 4, s = 0;
    for (var i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    var mean = s / n / 3;
    var f = Math.min(Math.max(128 / Math.max(mean, 1), 0.8), 1.5);
    for (i = 0; i < d.length; i += 4) { d[i] = clamp(d[i] * f); d[i + 1] = clamp(d[i + 1] * f); d[i + 2] = clamp(d[i + 2] * f); }
  }

  function luma(r, g, b) { return (r * 299 + g * 587 + b * 114) / 1000; }

  function contrast(d) { // getextrema -> ImageEnhance.Contrast (blend con il grigio medio)
    var mn = [255, 255, 255], mx = [0, 0, 0], ls = 0, n = d.length / 4;
    for (var i = 0; i < d.length; i += 4) {
      for (var c = 0; c < 3; c++) { var v = d[i + c]; if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v; }
      ls += Math.floor(luma(d[i], d[i + 1], d[i + 2]));
    }
    var f = 0;
    for (c = 0; c < 3; c++) f += 255 / Math.max(mx[c] - mn[c], 1);
    f = Math.min(Math.max(f / 3, 0.8), 2.0);
    var mean = Math.floor(ls / n + 0.5);
    for (i = 0; i < d.length; i += 4)
      for (c = 0; c < 3; c++) d[i + c] = clamp(mean + f * (d[i + c] - mean));
  }

  function saturation(d) { // media canale S (HSV) -> ImageEnhance.Color
    var n = d.length / 4, s = 0;
    for (var i = 0; i < d.length; i += 4) {
      var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      s += mx ? Math.floor((mx - mn) * 255 / mx) : 0;
    }
    var mean = s / n;
    if (mean <= 0) return;
    var f = Math.min(Math.max(128 / mean, 1.0), 2.0);
    for (i = 0; i < d.length; i += 4) {
      var l = luma(d[i], d[i + 1], d[i + 2]);
      for (var c = 0; c < 3; c++) d[i + c] = clamp(l + f * (d[i + c] - l));
    }
  }

  function percentile(hist, total, p) { // come np.percentile (interpolazione lineare)
    var pos = (total - 1) * p / 100, lo = Math.floor(pos), frac = pos - lo;
    var acc = 0, vLo = -1, vHi = -1;
    for (var v = 0; v < 256; v++) {
      acc += hist[v];
      if (vLo < 0 && acc > lo) vLo = v;
      if (vHi < 0 && acc > lo + 1) { vHi = v; break; }
    }
    if (vHi < 0) vHi = vLo;
    return vLo + (vHi - vLo) * frac;
  }

  function blackWhite(d, mode) { // apply_black_and_white_conversion
    var n = d.length / 4, g = new Float32Array(n), hist = new Uint32Array(256), mn = 255, mx = 0;
    for (var i = 0, j = 0; i < d.length; i += 4, j++) {
      var v = Math.floor(luma(d[i], d[i + 1], d[i + 2]) + 0.5); // conversione "L"
      g[j] = v; hist[v]++; if (v < mn) mn = v; if (v > mx) mx = v;
    }
    var lo = mn, range;
    if (mode === 1) range = mx > mn ? mx - mn : 0;
    else if (mode === 2) range = Math.max(mx - mn, 1);
    else { lo = percentile(hist, n, 10); range = Math.max(percentile(hist, n, 90) - lo, 1); }
    for (i = 0, j = 0; i < d.length; i += 4, j++) {
      var o = range ? clamp(Math.floor((g[j] - lo) / range * 255)) : g[j];
      d[i] = d[i + 1] = d[i + 2] = o;
    }
  }

  function opts() {
    return {
      wb: $('optWb').checked, br: $('optBr').checked, ct: $('optCt').checked,
      sat: $('optSat').checked, bw: $('optBw').checked, bwMode: +$('bwMode').value,
      format: $('outFormat').value, quality: +$('quality').value / 100
    };
  }

  /* ---------- Elaborazione ---------- */
  function outInfo(name, format) {
    var dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name;
    var ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
    var type;
    if (format === 'auto') type = (ext === 'jpg' || ext === 'jpeg') ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
    else type = format;
    var outExt = type === 'image/jpeg' ? (ext === 'jpeg' ? 'jpeg' : 'jpg') : type === 'image/webp' ? 'webp' : 'png';
    return { type: type, name: stem + '_edit.' + outExt };
  }

  async function processItem(it, o) {
    var bmp = await createImageBitmap(it.file);
    var canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bmp.width, bmp.height) : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0); bmp.close && bmp.close();
    var img = ctx.getImageData(0, 0, canvas.width, canvas.height), d = img.data;
    if (o.wb) whiteBalance(d);
    if (o.br) brightness(d);
    if (o.ct) contrast(d);
    if (o.sat && !o.bw) saturation(d);
    if (o.bw) blackWhite(d, o.bwMode);
    ctx.putImageData(img, 0, 0);
    var info = outInfo(it.file.name, o.format);
    var q = info.type === 'image/png' ? undefined : o.quality;
    var blob = canvas.convertToBlob ? await canvas.convertToBlob({ type: info.type, quality: q })
      : await new Promise(function (r) { canvas.toBlob(r, info.type, q); });
    if (it.outUrl) URL.revokeObjectURL(it.outUrl);
    it.outBlob = blob; it.outUrl = URL.createObjectURL(blob); it.outName = info.name;
  }

  async function runAll() {
    if (!items.length) return;
    var o = opts(), ok = 0;
    $('btnRun').disabled = $('btnZip').disabled = true;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      it.status = 'work'; render();
      $('progressBar').style.width = (i / items.length * 100) + '%';
      $('status').textContent = 'Elaborazione ' + (i + 1) + ' di ' + items.length + '…';
      await new Promise(function (r) { setTimeout(r, 0); });
      try { await processItem(it, o); it.status = 'ok'; ok++; }
      catch (e) { it.status = 'err'; log('error', 'Elaborazione fallita: ' + it.file.name, e); }
    }
    $('progressBar').style.width = '100%';
    $('status').textContent = 'Completato: ' + ok + ' su ' + items.length + ' immagini.';
    log('info', 'Batch completato', { ok: ok, totale: items.length });
    $('btnRun').disabled = false; $('btnZip').disabled = ok === 0;
    render();
    if (selected == null && ok) select(0); else if (selected != null) select(selected);
  }

  /* ---------- Interfaccia ---------- */
  var selected = null;
  function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }

  function render() {
    var list = $('fileList');
    list.innerHTML = '';
    $('count').textContent = items.length;
    $('emptyHint').classList.toggle('hidden', items.length > 0);
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'file-row' + (i === selected ? ' active' : '');
      var icon = { idle: 'fa-regular fa-clock muted', work: 'fa-solid fa-spinner fa-spin', ok: 'fa-solid fa-circle-check ok', err: 'fa-solid fa-triangle-exclamation err' }[it.status];
      li.innerHTML = '<img alt="" src="' + it.srcUrl + '"><div class="file-meta"><span class="file-name"></span><span class="small muted mono"></span></div><i class="' + icon + '"></i>';
      li.querySelector('.file-name').textContent = it.file.name;
      li.querySelector('.mono').textContent = fmtSize(it.file.size) + (it.outBlob ? ' → ' + fmtSize(it.outBlob.size) : '');
      if (it.outBlob) {
        var a = document.createElement('a');
        a.className = 'mf-icon-btn'; a.href = it.outUrl; a.download = it.outName; a.title = 'Scarica ' + it.outName;
        a.innerHTML = '<i class="fa-solid fa-download"></i>';
        a.addEventListener('click', function (e) { e.stopPropagation(); });
        li.appendChild(a);
      }
      li.addEventListener('click', function () { select(i); });
      list.appendChild(li);
    });
  }

  function select(i) {
    selected = i; render();
    var it = items[i];
    $('previewEmpty').classList.add('hidden');
    $('compare').classList.remove('hidden');
    $('imgBefore').src = it.srcUrl;
    $('imgAfter').src = it.outUrl || it.srcUrl;
    $('previewName').textContent = it.outName ? it.file.name + ' → ' + it.outName : it.file.name + ' (non ancora elaborata)';
  }

  function addFiles(fileList) {
    var accepted = 0;
    Array.prototype.forEach.call(fileList, function (f) {
      if (!/^image\//.test(f.type) && !/\.(jpe?g|png|bmp|webp|gif)$/i.test(f.name)) return;
      items.push({ file: f, srcUrl: URL.createObjectURL(f), status: 'idle' });
      accepted++;
    });
    log('info', 'File aggiunti', { accettati: accepted });
    $('btnRun').disabled = items.length === 0;
    render();
    if (selected == null && items.length) select(0);
  }

  function clearAll() {
    items.forEach(function (it) { URL.revokeObjectURL(it.srcUrl); if (it.outUrl) URL.revokeObjectURL(it.outUrl); });
    items = []; selected = null;
    $('compare').classList.add('hidden'); $('previewEmpty').classList.remove('hidden');
    $('btnRun').disabled = $('btnZip').disabled = true;
    $('progressBar').style.width = '0'; $('status').textContent = '-';
    render();
  }

  async function downloadZip() {
    var zip = new JSZip(), used = {};
    items.forEach(function (it) {
      if (!it.outBlob) return;
      var n = it.outName, k = 1;
      while (used[n]) n = it.outName.replace(/(\.[^.]+)$/, '_' + (k++) + '$1');
      used[n] = 1; zip.file(n, it.outBlob);
    });
    $('status').textContent = 'Creazione ZIP…';
    var blob = await zip.generateAsync({ type: 'blob' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'immagini_migliorate.zip';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    $('status').textContent = 'ZIP scaricato.';
  }

  /* ---------- Eventi ---------- */
  var drop = $('dropZone');
  $('fileInput').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { addFiles(e.dataTransfer.files); });
  $('btnRun').addEventListener('click', runAll);
  $('btnZip').addEventListener('click', downloadZip);
  $('btnClear').addEventListener('click', clearAll);
  $('optBw').addEventListener('change', function () { $('bwRow').classList.toggle('hidden', !this.checked); $('optSat').disabled = this.checked; });
  $('outFormat').addEventListener('change', function () { $('qualityRow').classList.toggle('hidden', this.value === 'image/png'); });
  $('quality').addEventListener('input', function () { $('qualityVal').textContent = this.value; });
  $('slider').addEventListener('input', function () { $('compare').style.setProperty('--pos', this.value + '%'); });

  window.MIG = { get items() { return items; }, runAll: runAll, addFiles: addFiles }; // utile per i test in console
  render();
})();
