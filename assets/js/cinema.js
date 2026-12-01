(() => {
  const site = document.querySelector('.cinema-site');
  if (!site) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hoverPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const header = site.querySelector('.site-header');
  const shot = site.querySelector('[data-cinema-image], .cinema-chapter-image');
  const scene = shot?.closest('.cinema-hero, .cinema-chapter');
  const hasPointerDrift = shot?.hasAttribute('data-cinema-image');

  const progress = document.createElement('div');
  progress.className = 'cinema-progress';
  progress.setAttribute('aria-hidden', 'true');
  header?.append(progress);

  let frameId = 0;
  let driftX = 0;
  let driftY = 0;
  let pointerX = 0;
  let pointerY = 0;

  function scheduleFrame() {
    if (!frameId && !reduceMotion.matches) {
      frameId = requestAnimationFrame(renderFrame);
    }
  }

  function renderFrame() {
    frameId = 0;
    const root = document.documentElement;
    const pageLength = root.scrollHeight - root.clientHeight;
    const scrollProgress = pageLength > 0 ? window.scrollY / pageLength : 0;
    progress.style.setProperty('--cinema-progress', Math.min(1, Math.max(0, scrollProgress)));

    if (!scene || !shot) return;
    const sceneBounds = scene.getBoundingClientRect();
    if (sceneBounds.bottom <= 0 || sceneBounds.top >= window.innerHeight) return;

    const scrollDrift = Math.max(0, Math.min(24, -sceneBounds.top * .057));
    const nextY = scrollDrift + pointerY;
    driftX += (pointerX - driftX) * .16;
    driftY += (nextY - driftY) * .16;
    shot.style.setProperty('--cinema-drift-x', `${driftX.toFixed(2)}px`);
    shot.style.setProperty('--cinema-drift-y', `${driftY.toFixed(2)}px`);

    if (Math.abs(driftX - pointerX) > .1 || Math.abs(driftY - nextY) > .1) {
      scheduleFrame();
    }
  }

  if (scene && hasPointerDrift) {
    scene.addEventListener('pointermove', (event) => {
      if (!hoverPointer.matches || event.pointerType !== 'mouse' || reduceMotion.matches) return;
      const bounds = scene.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / bounds.width - .5) * -18;
      pointerY = ((event.clientY - bounds.top) / bounds.height - .5) * -12;
      scheduleFrame();
    }, { passive: true });

    const resetPointer = () => {
      pointerX = 0;
      pointerY = 0;
      scheduleFrame();
    };
    scene.addEventListener('pointerleave', resetPointer);
    scene.addEventListener('pointercancel', resetPointer);
    window.addEventListener('blur', resetPointer);
  }

  window.addEventListener('scroll', scheduleFrame, { passive: true });
  window.addEventListener('resize', scheduleFrame, { passive: true });
  window.addEventListener('pageshow', scheduleFrame);

  if ('ResizeObserver' in window) {
    const pageSize = new ResizeObserver(scheduleFrame);
    pageSize.observe(site);
  }

  const reveals = new Set();
  if ('IntersectionObserver' in window && Element.prototype.animate) {
    const entrance = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entrance.unobserve(entry.target);
        if (reduceMotion.matches || entry.target.matches(':focus-within')) continue;

        const animation = entry.target.animate([
          { opacity: .38, translate: '0 16px' },
          { opacity: 1, translate: '0 0' },
        ], {
          duration: 730,
          easing: 'cubic-bezier(.2, .75, .25, 1)',
        });
        reveals.add(animation);
        const forget = () => reveals.delete(animation);
        animation.addEventListener('finish', forget, { once: true });
        animation.addEventListener('cancel', forget, { once: true });
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: .08 });

    site.querySelectorAll('[data-cinema-reveal]').forEach((element) => entrance.observe(element));
  }

  reduceMotion.addEventListener('change', () => {
    if (!reduceMotion.matches) {
      scheduleFrame();
      return;
    }
    cancelAnimationFrame(frameId);
    frameId = 0;
    pointerX = 0;
    pointerY = 0;
    driftX = 0;
    driftY = 0;
    shot?.style.removeProperty('--cinema-drift-x');
    shot?.style.removeProperty('--cinema-drift-y');
    reveals.forEach((animation) => animation.cancel());
  });

  scheduleFrame();
})();
