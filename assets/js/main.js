/* =====================================================================
   Dawat-e-Walima · Kalim & Muskan — interactions
   1) Zipper cover (canvas, drag the K&M seal down)
   2) Curtain reveal (GSAP, with a CSS fallback)
   3) Scratch-to-reveal heart (canvas)
   4) Confetti, countdown, Save the Date (.ics), WhatsApp share, music
   ===================================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var body = document.body;
  var hasGsap = !!window.gsap;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var ease = {
    inOut: function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    in: function (t) { return t * t * t; },
    back: function (t) { var c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  };
  function tween(from, to, ms, fn, ez, done) {
    var t0 = performance.now();
    (function step(now) {
      var p = clamp((now - t0) / ms, 0, 1);
      fn(from + (to - from) * (ez || ease.inOut)(p));
      if (p < 1) requestAnimationFrame(step); else if (done) done();
    })(t0);
  }

  /* ---------------- Seal outline (scalloped cartouche) ---------------- */
  (function () {
    var cx = 100, cy = 120, rx = 84, ry = 106, n = 26, amp = 6, d = '';
    for (var i = 0; i <= n; i++) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / n;
      var x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a);
      if (!i) { d += 'M' + x.toFixed(1) + ' ' + y.toFixed(1); continue; }
      var am = a - Math.PI / n;
      d += 'Q' + (cx + (rx + amp * 2) * Math.cos(am)).toFixed(1) + ' ' + (cy + (ry + amp * 2) * Math.sin(am)).toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    $('sealShape').setAttribute('d', d + 'Z');
  })();

  /* ---------------- Music ---------------- */
  var audio = $('audio'), musicBtn = $('music');
  function setMusic(on) { musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  audio.addEventListener('play', function () { setMusic(true); });
  audio.addEventListener('pause', function () { setMusic(false); });
  function playMusic() {
    musicBtn.classList.add('show');
    try { audio.volume = .85; var p = audio.play(); if (p && p.catch) p.catch(function () { setMusic(false); }); } catch (e) {}
  }
  musicBtn.addEventListener('click', function () {
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } else audio.pause();
  });

  /* =====================================================================
     1) ZIPPER COVER
     ===================================================================== */
  var cover = $('cover'), cv = $('coverCanvas'), ctx = cv.getContext('2d');
  var seal = $('seal'), hint = $('zipHint');
  var W = 0, H = 0, dpr = 1, fabric = null, s0 = 0, s = 0, apart = 0, state = 'idle';
  var SEAL_H = 158, LINK = 16, queued = false;
  var emboss = new Image();
  emboss.onload = function () { buildFabric(); draw(); };
  emboss.src = 'assets/img/emboss.svg';

  function noiseTile() {
    var c = document.createElement('canvas'); c.width = c.height = 96;
    var x = c.getContext('2d'), img = x.createImageData(96, 96), d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var px = (i / 4) % 96, py = Math.floor(i / 4 / 96);
      var weave = ((px + py) % 4 === 0 ? 14 : 0) + ((px - py + 96) % 6 === 0 ? 10 : 0);
      var v = Math.random() * 40 + weave;
      d[i] = d[i + 1] = d[i + 2] = Math.random() < .5 ? 255 : 20;
      d[i + 3] = v * .55;
    }
    x.putImageData(img, 0, 0); return c;
  }
  var noise = noiseTile();

  function buildFabric() {
    if (!W) return;
    fabric = document.createElement('canvas');
    fabric.width = Math.round(W * dpr); fabric.height = Math.round(H * dpr);
    var f = fabric.getContext('2d'); f.setTransform(dpr, 0, 0, dpr, 0, 0);
    f.fillStyle = '#89947B'; f.fillRect(0, 0, W, H);
    if (emboss.complete && emboss.naturalWidth) {
      f.save(); f.fillStyle = f.createPattern(emboss, 'repeat');
      f.translate((W / 2) % 260 - 130, 0); f.fillRect(-260, 0, W + 520, H); f.restore();
    }
    f.fillStyle = f.createPattern(noise, 'repeat'); f.globalAlpha = .5; f.fillRect(0, 0, W, H); f.globalAlpha = 1;
    var folds = f.createLinearGradient(0, 0, W, 0);
    [[0, .10], [.22, -.05], [.38, .04], [.5, -.06], [.62, .04], [.78, -.05], [1, .10]].forEach(function (s) {
      folds.addColorStop(s[0], s[1] > 0 ? 'rgba(25,32,20,' + s[1] + ')' : 'rgba(255,255,240,' + (-s[1]) + ')');
    });
    f.fillStyle = folds; f.fillRect(0, 0, W, H);
    var vg = f.createRadialGradient(W / 2, H * .42, Math.min(W, H) * .2, W / 2, H * .5, Math.max(W, H) * .78);
    vg.addColorStop(0, 'rgba(255,255,240,.10)'); vg.addColorStop(1, 'rgba(25,32,20,.32)');
    f.fillStyle = vg; f.fillRect(0, 0, W, H);
  }

  function resize() {
    var nw = innerWidth, nh = innerHeight;
    if (nw === W && Math.abs(nh - H) < 2) return;
    W = nw; H = nh; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var prog = s0 ? (s - s0) / Math.max(1, H - s0) : 0;
    s0 = Math.round(H / 2 - LINK - SEAL_H / 2);
    if (state === 'idle') s = s0 + prog * (H - s0);
    buildFabric(); draw();
  }

  function tooth(x, y, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = '#8E7247'; ctx.fillRect(-4.5, -2.2, 9, 4.6);
    ctx.fillStyle = '#CDB287'; ctx.fillRect(-4.5, -2.2, 9, 3.4);
    ctx.fillStyle = '#F3E5C4'; ctx.fillRect(-3.5, -1.9, 7, 1.1);
    ctx.restore();
  }

  function halfPath(dir, c, g, my) { // dir -1 = left half, 1 = right half
    var e = dir < 0 ? 0 : W;
    ctx.beginPath(); ctx.moveTo(e, -2); ctx.lineTo(c, -2); ctx.lineTo(c, s0);
    ctx.quadraticCurveTo(c + dir * g * 2, my, c, s); ctx.lineTo(c, H + 2); ctx.lineTo(e, H + 2); ctx.closePath();
  }

  function draw() {
    queued = false;
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    var c = W / 2, open = Math.max(0, s - s0), g = Math.min(W * .45, open * .3), my = (s0 + Math.min(s, H + 60)) / 2;
    var off = apart * (c + 30);

    [-1, 1].forEach(function (dir) {
      ctx.save(); ctx.translate(dir * off, 0);
      halfPath(dir, c, g, my);
      ctx.save(); ctx.shadowColor = 'rgba(15,20,10,.5)'; ctx.shadowBlur = 22; ctx.fillStyle = '#89947B'; ctx.fill(); ctx.restore();
      ctx.save(); halfPath(dir, c, g, my); ctx.clip();
      if (fabric) ctx.drawImage(fabric, 0, 0, W, H); else { ctx.fillStyle = '#89947B'; ctx.fillRect(0, 0, W, H); }
      ctx.beginPath(); ctx.moveTo(c, -2); ctx.lineTo(c, s0); ctx.quadraticCurveTo(c + dir * g * 2, my, c, s); ctx.lineTo(c, H + 2);
      ctx.strokeStyle = 'rgba(52,62,44,.55)'; ctx.lineWidth = 22; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,235,.14)'; ctx.lineWidth = 25; ctx.globalCompositeOperation = 'source-atop'; ctx.stroke();
      ctx.restore();
      // teeth along the open edge
      if (open > 2) {
        var len = open + g, n = Math.max(2, Math.floor(len / 6.2));
        for (var i = 0; i <= n; i++) {
          var t = i / n, u = 1 - t;
          var x = u * u * c + 2 * u * t * (c + dir * g * 2) + t * t * c, y = u * u * s0 + 2 * u * t * my + t * t * s;
          var tx = 2 * u * (dir * g * 2) + 2 * t * (-dir * g * 2), ty = 2 * u * (my - s0) + 2 * t * (s - my);
          var nl = Math.hypot(tx, ty) || 1, nx = -dir * ty / nl * -1, ny = dir * tx / nl * -1;
          // normal pointing into the opening
          if ((dir < 0 && nx < 0) || (dir > 0 && nx > 0)) { nx = -nx; ny = -ny; }
          tooth(x + nx * 2.5, y + ny * 2.5, Math.atan2(ny, nx));
        }
      }
      ctx.restore();
    });

    if (apart > 0) return;
    // closed (interlocked) teeth above the start point and below the slider
    var k = 0, y;
    for (y = 3; y < s0; y += 5.4, k++) tooth(c + (k % 2 ? 3.2 : -3.2), y, 0);
    for (y = s + 14, k = 0; y < H + 6; y += 5.4, k++) tooth(c + (k % 2 ? 3.2 : -3.2), y, 0);

    // slider
    var gr = ctx.createLinearGradient(c - 14, 0, c + 14, 0);
    gr.addColorStop(0, '#8E7247'); gr.addColorStop(.35, '#E9D8B4'); gr.addColorStop(.55, '#F7EDD5'); gr.addColorStop(1, '#9A7D4E');
    ctx.save(); ctx.shadowColor = 'rgba(15,20,10,.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.moveTo(c - 14, s - 16); ctx.lineTo(c + 14, s - 16); ctx.quadraticCurveTo(c + 15, s - 15, c + 14, s - 12);
    ctx.lineTo(c + 8, s + 12); ctx.quadraticCurveTo(c, s + 17, c - 8, s + 12); ctx.lineTo(c - 14, s - 12);
    ctx.quadraticCurveTo(c - 15, s - 15, c - 14, s - 16); ctx.closePath();
    ctx.fillStyle = gr; ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(110,85,50,.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(c - 9, s - 13, 18, 1.5);
    ctx.beginPath(); ctx.arc(c, s + LINK - 3, 4.2, 0, Math.PI * 2); ctx.strokeStyle = '#B0925F'; ctx.lineWidth = 2.2; ctx.stroke();
  }

  function render() {
    if (!queued) { queued = true; requestAnimationFrame(draw); }
    var top = s + LINK;
    seal.style.transform = 'translate3d(0,' + top + 'px,0)';
    hint.style.transform = 'translate3d(0,' + (top + SEAL_H + 12) + 'px,0)';
  }

  // drag the seal (or the zipper line) down
  var startY = 0, startS = 0, moved = 0, pid = null;
  cover.addEventListener('pointerdown', function (e) {
    if (state !== 'idle') return;
    var onSeal = seal.contains(e.target);
    var nearZip = Math.abs(e.clientX - W / 2) < 60 && e.clientY > s - 40 && e.clientY < s + LINK + SEAL_H + 20;
    if (!onSeal && !nearZip) return;
    state = 'drag'; pid = e.pointerId; startY = e.clientY; startS = s; moved = 0;
    try { cover.setPointerCapture(pid); } catch (x) {}
    cover.classList.add('dragging'); e.preventDefault();
  });
  cover.addEventListener('pointermove', function (e) {
    if (state !== 'drag' || e.pointerId !== pid) return;
    var dy = e.clientY - startY; moved = Math.max(moved, Math.abs(dy));
    s = clamp(startS + dy, s0, H - 30); render();
    if ((s - s0) / (H - 30 - s0) > .82) release(true);
  });
  function release(force) {
    if (state !== 'drag') return;
    state = 'idle'; cover.classList.remove('dragging');
    var prog = (s - s0) / (H - 30 - s0);
    if (force || moved < 6 || prog > .35) finishOpen();
    else { state = 'spring'; tween(s, s0, 380, function (v) { s = v; render(); }, ease.back, function () { state = 'idle'; }); }
  }
  cover.addEventListener('pointerup', function () { release(false); });
  cover.addEventListener('pointercancel', function () { release(false); });
  seal.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finishOpen(); } });

  function finishOpen() {
    if (state === 'opening' || state === 'done') return;
    state = 'opening'; cover.classList.add('dragging');
    playMusic(); // inside the tap/drag gesture, so phones allow sound
    var dist = H + 60 - s;
    tween(s, H + 60, clamp(dist * 1.6, 450, 1300), function (v) { s = v; render(); }, ease.in, function () {
      seal.style.transition = 'opacity .4s'; seal.style.opacity = 0;
      tween(0, 1, 1100, function (v) { apart = v; draw(); cover.style.opacity = String(1 - Math.max(0, v - .55) / .45); }, ease.inOut, function () {
        state = 'done'; cover.remove(); openCurtains();
      });
    });
  }

  addEventListener('resize', function () { if (state === 'idle' || state === 'spring') resize(); });
  resize(); render();
  // gentle nudge so guests see the zipper moves
  setTimeout(function () {
    if (state !== 'idle' || reduce) return;
    state = 'spring';
    tween(s0, s0 + 46, 650, function (v) { s = v; render(); }, ease.inOut, function () {
      tween(s0 + 46, s0, 700, function (v) { s = v; render(); }, ease.back, function () { if (state === 'spring') state = 'idle'; });
    });
  }, 1400);

  /* =====================================================================
     2) CURTAINS
     ===================================================================== */
  var curL = document.querySelector('.curtain.left'), curR = document.querySelector('.curtain.right');
  if (hasGsap) gsap.set(curR, { scaleX: -1 });
  function openCurtains() {
    body.classList.remove('locked'); body.classList.add('opened');
    if (hasGsap && !reduce) {
      var tl = gsap.timeline();
      // 1) curtains shiver, 2) warm light pours through the gap, 3) they sweep open in soft waves
      tl.to([curL, curR], { x: function (i) { return i ? 6 : -6; }, duration: .18, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 0)
        .to('.curtain-glow', { opacity: 1, duration: .9, ease: 'power2.out' }, .45)
        .to(curL, { scaleX: .16, skewY: -2, duration: 3.2, ease: 'power3.inOut' }, .6)
        .to(curR, { scaleX: -.16, skewY: 2, duration: 3.2, ease: 'power3.inOut' }, .6)
        .to([curL, curR], { skewY: 0, duration: 1.2, ease: 'elastic.out(1,.5)' }, 3.6)
        .to('.valance', { yPercent: -12, duration: 3, ease: 'power2.inOut' }, .6)
        .to('.curtain-glow', { opacity: 0, scale: 1.4, duration: 2.2, ease: 'power2.inOut' }, 1.6)
        .add(function () { confetti('petals'); }, 1.4)
        .add(function () { body.classList.add('names-in'); }, 2.9)
        .from('.arch-frame', { opacity: 0, scale: .96, duration: 1.6, ease: 'power2.out' }, 1.0)
        .from('.pillar', { opacity: 0, y: 40, duration: 1.6, ease: 'power3.out', stagger: .1 }, 1.1)
        .from('.fountain', { opacity: 0, y: 30, duration: 1.6, ease: 'power3.out' }, 1.3)
        .from('.garland .g, .cap-flowers', { opacity: 0, y: -16, duration: 1.4, ease: 'power2.out', stagger: .06 }, 1.4)
        .from('.garland .r', { opacity: 0, scale: .5, duration: 1.1, ease: 'back.out(1.8)', stagger: .09 }, 1.7)
        .from('.stage-text .st', { opacity: 0, y: -40, duration: 1.1, ease: 'power3.out', stagger: .2 }, 1.5);
    } else {
      [curL, curR].forEach(function (el, i) {
        el.style.transition = 'transform 2.6s ease-in-out';
        requestAnimationFrame(function () { el.style.transform = i ? 'scaleX(-.16)' : 'scaleX(.16)'; });
      });
      setTimeout(function () { body.classList.add('names-in'); }, reduce ? 0 : 2000);
    }
  }

  /* ---------------- Scroll hint ---------------- */
  addEventListener('scroll', function () { if (scrollY > 60) body.classList.add('scrolled'); }, { passive: true });

  /* ---------------- Scroll reveal ---------------- */
  var rvs = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: .15 });
    rvs.forEach(function (el) { io.observe(el); });
  } else rvs.forEach(function (el) { el.classList.add('in'); });

  /* =====================================================================
     3) SCRATCH HEART
     ===================================================================== */
  var hw = $('heartWrap'), hc = $('heart'), hx = hc.getContext('2d', { willReadFrequently: true });
  var hDone = false, total = 1, hDown = false, hLast = null, hMoves = 0, hW = 0, hH = 0;
  function heartPath(c, w, h) {
    var x = w / 100, y = h / 92;
    c.beginPath(); c.moveTo(50 * x, 90 * y);
    c.bezierCurveTo(20 * x, 70 * y, 0, 52 * y, 0, 28 * y);
    c.bezierCurveTo(0, 12 * y, 12 * x, 0, 27 * x, 0);
    c.bezierCurveTo(38 * x, 0, 46 * x, 6 * y, 50 * x, 15 * y);
    c.bezierCurveTo(54 * x, 6 * y, 62 * x, 0, 73 * x, 0);
    c.bezierCurveTo(88 * x, 0, 100 * x, 12 * y, 100 * x, 28 * y);
    c.bezierCurveTo(100 * x, 52 * y, 80 * x, 70 * y, 50 * x, 90 * y);
    c.closePath();
  }
  function star(c, x, y, r) {
    c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
  }
  function paintHeart() {
    if (hDone) return;
    var r = hc.getBoundingClientRect(); if (!r.width) return;
    var d = Math.min(window.devicePixelRatio || 1, 2);
    hW = r.width; hH = r.height; hc.width = Math.round(hW * d); hc.height = Math.round(hH * d);
    hx.setTransform(d, 0, 0, d, 0, 0); hx.globalCompositeOperation = 'source-over'; hx.clearRect(0, 0, hW, hH);
    heartPath(hx, hW, hH); hx.save(); hx.clip();
    var g = hx.createLinearGradient(0, 0, hW, hH);
    g.addColorStop(0, '#AEB6A2'); g.addColorStop(.45, '#89947B'); g.addColorStop(1, '#66705A');
    hx.fillStyle = g; hx.fillRect(0, 0, hW, hH);
    var cols = ['255,255,255', '236,222,190', '201,173,128', '66,77,56'];
    for (var i = 0; i < 2200; i++) {
      hx.fillStyle = 'rgba(' + cols[i % 4] + ',' + (Math.random() * .7 + .15).toFixed(2) + ')';
      var sz = Math.random() * 1.6 + .5; hx.fillRect(Math.random() * hW, Math.random() * hH, sz, sz);
    }
    hx.fillStyle = 'rgba(255,255,250,.9)';
    for (i = 0; i < 16; i++) star(hx, Math.random() * hW, Math.random() * hH, Math.random() * 3.5 + 1.5);
    var sh = hx.createLinearGradient(0, 0, hW * .8, hH * .7);
    sh.addColorStop(0, 'rgba(255,255,255,.32)'); sh.addColorStop(.35, 'rgba(255,255,255,0)'); sh.addColorStop(.6, 'rgba(255,255,255,.12)'); sh.addColorStop(.8, 'rgba(255,255,255,0)');
    hx.fillStyle = sh; hx.fillRect(0, 0, hW, hH);
    hx.fillStyle = '#FFF8ED'; hx.textAlign = 'center'; hx.textBaseline = 'middle';
    hx.shadowColor = 'rgba(40,48,32,.45)'; hx.shadowBlur = 4;
    hx.font = '600 13px Cinzel, serif'; hx.fillText('SCRATCH HERE', hW / 2, hH * .38);
    hx.font = '500 14px "Noto Sans Devanagari", sans-serif'; hx.fillText('यहाँ खुरचें', hW / 2, hH * .38 + 24);
    hx.restore();
    heartPath(hx, hW, hH); hx.lineWidth = 3; hx.strokeStyle = '#C9AD80'; hx.stroke();
    total = opaque() || 1;
  }
  function opaque() {
    var d = hx.getImageData(0, 0, hc.width, hc.height).data, n = 0;
    for (var i = 3; i < d.length; i += 48) if (d[i] > 100) n++;
    return n;
  }
  function hp(e) { var r = hc.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function rub(p) {
    hx.globalCompositeOperation = 'destination-out'; hx.lineCap = hx.lineJoin = 'round'; hx.lineWidth = 38;
    hx.beginPath(); hx.moveTo((hLast || p).x, (hLast || p).y); hx.lineTo(p.x, p.y); hx.stroke();
    hx.beginPath(); hx.arc(p.x, p.y, 19, 0, Math.PI * 2); hx.fill();
    hLast = p;
    if (++hMoves % 6 === 0 && 1 - opaque() / total > .5) revealHeart();
  }
  function revealHeart() {
    if (hDone) return; hDone = true; hw.classList.add('done');
    try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
    confetti('confetti');
  }
  hc.addEventListener('pointerdown', function (e) { hDown = true; hLast = null; try { hc.setPointerCapture(e.pointerId); } catch (x) {} rub(hp(e)); e.preventDefault(); });
  hc.addEventListener('pointermove', function (e) { if (hDown) rub(hp(e)); });
  ['pointerup', 'pointercancel'].forEach(function (t) { hc.addEventListener(t, function () { hDown = false; hLast = null; }); });
  hc.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); revealHeart(); } });
  var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (Math.abs(hc.getBoundingClientRect().width - hW) > 2) paintHeart(); }, 150); });
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(paintHeart);
  paintHeart();

  /* =====================================================================
     4) CONFETTI / PETALS
     ===================================================================== */
  var cf = $('confetti'), cfx = cf.getContext('2d'), parts = [], running = false;
  function confetti(kind) {
    if (reduce) return;
    var d = Math.min(window.devicePixelRatio || 1, 2);
    cf.width = innerWidth * d; cf.height = innerHeight * d; cfx.setTransform(d, 0, 0, d, 0, 0);
    var petals = kind === 'petals', n = petals ? 90 : 130;
    var cols = petals ? ['#C8102E', '#A50D26', '#E0314B', '#8E0B20', '#D42240'] : ['#89947B', '#C9AD80', '#E8DCCB', '#FFF8ED', '#424D38', '#E9D8B4'];
    for (var i = 0; i < n; i++) {
      parts.push({
        x: petals ? Math.random() * innerWidth : innerWidth / 2 + (Math.random() - .5) * 80,
        y: petals ? -20 - Math.random() * innerHeight * .6 : innerHeight * .45,
        vx: petals ? (Math.random() - .5) * .8 : (Math.random() - .5) * 9,
        vy: petals ? Math.random() * .8 + .6 : -Math.random() * 11 - 4,
        r: Math.random() * Math.PI, vr: (Math.random() - .5) * .2,
        w: petals ? 9 + Math.random() * 6 : 5 + Math.random() * 4, h: petals ? 12 + Math.random() * 6 : 9 + Math.random() * 6,
        c: cols[i % cols.length], petal: petals, life: 0, sway: Math.random() * 6
      });
    }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  function loop() {
    cfx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(function (p) { return p.y < innerHeight + 40 && p.life < 900; });
    parts.forEach(function (p) {
      p.life++;
      if (p.petal) { p.x += p.vx + Math.sin((p.life + p.sway * 20) / 30) * .7; p.y += p.vy; }
      else { p.vy += .32; p.vx *= .985; p.x += p.vx; p.y += p.vy; }
      p.r += p.vr;
      cfx.save(); cfx.translate(p.x, p.y); cfx.rotate(p.r); cfx.fillStyle = p.c;
      if (p.petal) {
        cfx.shadowColor = 'rgba(90,80,60,.25)'; cfx.shadowBlur = 3;
        cfx.beginPath(); cfx.moveTo(0, -p.h / 2); cfx.bezierCurveTo(p.w * .7, -p.h / 2, p.w * .6, p.h * .35, 0, p.h / 2); cfx.bezierCurveTo(-p.w * .6, p.h * .35, -p.w * .7, -p.h / 2, 0, -p.h / 2); cfx.fill();
        cfx.shadowBlur = 0; cfx.fillStyle = 'rgba(255,255,255,.16)'; cfx.beginPath(); cfx.ellipse(-p.w * .12, -p.h * .12, p.w * .18, p.h * .22, 0, 0, Math.PI * 2); cfx.fill();
      } else cfx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.life / 8)));
      cfx.restore();
    });
    if (parts.length) requestAnimationFrame(loop); else { running = false; cfx.clearRect(0, 0, innerWidth, innerHeight); }
  }
  $('petalBtn').addEventListener('click', function () { confetti('petals'); });

  /* ---------------- Countdown (Devanagari digits) ---------------- */
  var target = new Date('2026-12-11T18:00:00+05:30').getTime(), dev = '०१२३४५६७८९';
  function hi(n) { return String(n).replace(/\d/g, function (d) { return dev[d]; }); }
  var cd = { d: $('cd-d'), h: $('cd-h'), m: $('cd-m'), s: $('cd-s') };
  function tick() {
    var t = Math.max(0, target - Date.now());
    cd.d.textContent = hi(Math.floor(t / 864e5));
    cd.h.textContent = hi(Math.floor(t / 36e5) % 24);
    cd.m.textContent = hi(Math.floor(t / 6e4) % 60);
    cd.s.textContent = hi(Math.floor(t / 1e3) % 60);
  }
  tick(); setInterval(tick, 1000);

  /* ---------------- Save the Date (.ics) ---------------- */
  $('calBtn').addEventListener('click', function () {
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Walima Invite//HI', 'BEGIN:VEVENT',
      'UID:walima-kalim-muskan-20261211', 'DTSTAMP:20261204T000000Z',
      'DTSTART:20261211T123000Z', 'DTEND:20261211T153000Z',
      'SUMMARY:दावत-ए-वलिमा · कलिम & मुस्कान',
      'LOCATION:साई सागर मंगल कार्यालय\\, रेस्ट हाऊस के पास\\, खंडाळा',
      'DESCRIPTION:तमाम पठाण परिवार की तरफ से दावत-ए-वलिमा',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'walima-kalim-muskan.ics'; document.body.appendChild(a); a.click(); a.remove();
  });

  /* ---------------- RSVP (sent on WhatsApp) ----------------
     Put the host's WhatsApp number here (country code, digits only, e.g. '919876543210')
     so replies go straight to them. Left empty, the guest picks who to send it to. */
  var RSVP_WA = '919158160786';
  var hiNum = function (n) { return String(n).replace(/\d/g, function (d) { return '०१२३४५६७८९'[d]; }); };
  var rsvpChoice = 'इंशाअल्लाह, ज़रूर आएंगे', rsvpPeople = 2;
  var rsvpBtns = document.querySelectorAll('.rsvp-choice button');
  [].forEach.call(rsvpBtns, function (b) {
    b.addEventListener('click', function () {
      [].forEach.call(rsvpBtns, function (x) { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); });
      b.classList.add('on'); b.setAttribute('aria-checked', 'true'); rsvpChoice = b.dataset.v;
      $('rsvpCountWrap').classList.toggle('hide', rsvpChoice.indexOf('नहीं') > -1);
    });
  });
  function setPeople(n) { rsvpPeople = clamp(n, 1, 20); $('rsvpCount').textContent = hiNum(rsvpPeople); }
  $('rsvpMinus').addEventListener('click', function () { setPeople(rsvpPeople - 1); });
  $('rsvpPlus').addEventListener('click', function () { setPeople(rsvpPeople + 1); });
  $('rsvpName').addEventListener('input', function () { this.classList.remove('bad'); $('rsvpErr').textContent = ''; });
  $('rsvpSend').addEventListener('click', function () {
    var name = $('rsvpName').value.trim();
    if (!name) {
      $('rsvpName').classList.add('bad'); $('rsvpErr').textContent = 'मेहरबानी करके अपना नाम लिखें';
      $('rsvpName').focus(); return;
    }
    var coming = rsvpChoice.indexOf('नहीं') === -1;
    var msg = $('rsvpMsg').value.trim();
    var text = 'अस्सलामु अलैकुम 🌹\nदावत-ए-वलिमा · कलिम & मुस्कान (११ डिसेंबर २०२६)\n\n' +
      'नाम: ' + name + '\nआमद: ' + rsvpChoice +
      (coming ? '\nमेहमान: ' + hiNum(rsvpPeople) : '') +
      (msg ? '\nदुआ: ' + msg : '');
    window.open('https://wa.me/' + RSVP_WA + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    if (coming) confetti('petals');
  });

  /* ---------------- WhatsApp share ---------------- */
  $('shareBtn').addEventListener('click', function () {
    var text = 'दावत-ए-वलिमा · कलिम & मुस्कान\nजुम्मा, ११ डिसेंबर २०२६ · शाम ६ से ९ तक\nसाई सागर मंगल कार्यालय, खंडाळा\n' + location.href;
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  });
})();
