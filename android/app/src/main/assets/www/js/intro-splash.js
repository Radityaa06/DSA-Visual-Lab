(() => {
  const intro = document.getElementById("tracelab-intro");
  if (!intro) return;

  const seenKey = "tracelab-intro-seen";
  try {
    if (sessionStorage.getItem(seenKey) === "1") {
      intro.remove();
      return;
    }
  } catch {}

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false;
  const minimumDuration = reducedMotion ? 0 : 2400;
  const startedAt = performance.now();
  let closed = false;
  let ready = Boolean(window.__tracelabAppReady) || document.readyState === "complete";
  let frame = 0;
  let finishTimer = 0;
  let safetyTimer = 0;
  let resizeObserver = null;
  let particles = [];
  let canvasSize = { width: 0, height: 0 };

  const canvas = document.getElementById("tracelab-particles");
  const context = canvas?.getContext?.("2d") || null;

  const closeIntro = () => {
    if (closed) return;
    closed = true;
    clearTimeout(finishTimer);
    clearTimeout(safetyTimer);
    try {
      sessionStorage.setItem(seenKey, "1");
    } catch {}
    intro.classList.add("is-leaving");
    if (frame) cancelAnimationFrame(frame);
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resizeCanvas);
    window.removeEventListener("tracelab:app-ready", markReady);
    window.removeEventListener("load", markReady);
    document.removeEventListener("DOMContentLoaded", markReady);
    document.removeEventListener("keydown", handleKeydown);
    window.setTimeout(() => intro.remove(), reducedMotion ? 50 : 560);
  };

  const finishWhenReady = () => {
    if (closed || !ready) return;
    const remaining = minimumDuration - (performance.now() - startedAt);
    if (remaining > 0) {
      clearTimeout(finishTimer);
      finishTimer = window.setTimeout(finishWhenReady, remaining);
      return;
    }
    closeIntro();
  };

  function markReady() {
    ready = true;
    finishWhenReady();
  }

  function handleKeydown(event) {
    if (event.key === "Escape") closeIntro();
  }

  function resizeCanvas() {
    if (!canvas || !context) return;
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    canvasSize = { width: bounds.width, height: bounds.height };
    const count = Math.min(22, Math.max(12, Math.round(bounds.width * bounds.height / 28000)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * bounds.width,
      y: Math.random() * bounds.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      radius: 0.8 + Math.random() * 1.6,
      alpha: 0.25 + Math.random() * 0.5,
    }));
  }

  function drawParticles(timestamp) {
    if (closed || !context) return;
    const { width, height } = canvasSize;
    const dark = document.body.dataset.theme === "dark";
    const elapsed = (timestamp - startedAt) / 1000;
    context.clearRect(0, 0, width, height);

    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      particle.x += particle.vx + Math.sin(elapsed * 0.8 + index) * 0.08;
      particle.y += particle.vy;
      if (particle.x < 0) particle.x = width;
      if (particle.x > width) particle.x = 0;
      if (particle.y < 0) particle.y = height;
      if (particle.y > height) particle.y = 0;

      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fillStyle = `${dark ? "rgba(96,165,250," : "rgba(10,132,255,"}${particle.alpha})`;
      context.fill();

      for (let nextIndex = index + 1; nextIndex < particles.length; nextIndex += 1) {
        const next = particles[nextIndex];
        const distance = Math.hypot(particle.x - next.x, particle.y - next.y);
        if (distance >= 105) continue;
        context.beginPath();
        context.moveTo(particle.x, particle.y);
        context.lineTo(next.x, next.y);
        context.strokeStyle = `${dark ? "rgba(56,189,248," : "rgba(99,102,241,"}${(1 - distance / 105) * 0.18})`;
        context.lineWidth = 0.75;
        context.stroke();
      }
    }

    frame = requestAnimationFrame(drawParticles);
  }

  intro.addEventListener("click", closeIntro);
  document.addEventListener("keydown", handleKeydown);
  window.addEventListener("tracelab:app-ready", markReady, { once: true });
  window.addEventListener("load", markReady, { once: true });
  document.addEventListener("DOMContentLoaded", markReady, { once: true });

  if (ready) markReady();
  safetyTimer = window.setTimeout(markReady, 6500);

  if (!reducedMotion && context) {
    resizeObserver = window.ResizeObserver ? new ResizeObserver(resizeCanvas) : null;
    if (resizeObserver) resizeObserver.observe(canvas);
    else window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
    frame = requestAnimationFrame(drawParticles);
  }
})();
