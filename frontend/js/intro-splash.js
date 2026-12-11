(function () {
  const intro = document.getElementById("tracelab-intro");
  if (!intro) return;

  let seenIntro = false;
  try {
    seenIntro = sessionStorage.getItem("tracelab-intro-seen") === "1";
  } catch (_error) {}

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const MIN_DURATION = reduced || seenIntro ? 0 : 220;
  const startedAt = performance.now();

  let closed = false;
  let ready = false;
  let raf = 0;
  let resizeObserver = null;
  let finishTimer = 0;
  let particles = [];
  let canvasSize = { w: 0, h: 0 };
  let lastFrameAt = 0;

  const canvas = document.getElementById("tracelab-particles");
  const ctx = canvas?.getContext?.("2d");

  function resize() {
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = rect.width;
    const h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvasSize = { w, h };

    // Keep the decorative canvas deliberately lightweight.
    const count = Math.min(12, Math.max(8, Math.round((w * h) / 50000)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      r: 0.8 + Math.random() * 1.6,
      a: 0.25 + Math.random() * 0.5
    }));
  }

  function closeNow() {
    if (closed) return;
    closed = true;
    clearTimeout(finishTimer);
    try {
      sessionStorage.setItem("tracelab-intro-seen", "1");
    } catch (_error) {}
    intro.classList.add("is-leaving");
    if (raf) cancelAnimationFrame(raf);
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resize);
    window.setTimeout(() => intro.remove(), reduced ? 50 : 450);
  }

  function finish() {
    if (closed || !ready) return;
    const remaining = MIN_DURATION - (performance.now() - startedAt);
    if (remaining > 0) {
      clearTimeout(finishTimer);
      finishTimer = window.setTimeout(finish, remaining);
      return;
    }
    closeNow();
  }

  intro.addEventListener("click", () => {
    if (ready) closeNow();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !closed && ready) closeNow();
  }, { once: true });

  const markReady = () => {
    ready = true;
    finish();
  };
  window.addEventListener("tracelab:app-ready", markReady, { once: true });
  window.addEventListener("load", markReady, { once: true });

  // Returning visitors and reduced-motion users skip decorative animation.
  if (!reduced && !seenIntro && ctx) {
    resizeObserver = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (resizeObserver) resizeObserver.observe(canvas);
    else window.addEventListener("resize", resize);
    resize();

    const draw = (now) => {
      if (closed) return;
      raf = requestAnimationFrame(draw);
      if (document.hidden || now - lastFrameAt < 33) return;
      lastFrameAt = now;

      const { w, h } = canvasSize;
      const dark = document.body.dataset.theme === "dark";
      ctx.clearRect(0, 0, w, h);
      const t = (now - startedAt) / 1000;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx + Math.sin(t * 0.8 + i) * 0.08;
        p.y += p.vy;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = (dark ? "rgba(96,165,250," : "rgba(10,132,255,") + p.a + ")";
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 105) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = (dark ? "rgba(56,189,248," : "rgba(99,102,241,") +
              ((1 - distance / 105) * 0.18) + ")";
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
      }
    };

    raf = requestAnimationFrame(draw);
  }
})();
