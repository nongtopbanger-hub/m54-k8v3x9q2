/**
 * =========================================================================
 *  CINEMA MOTION ENGINE — 2026 MOBILE 60FPS SCROLLYTELLING & CHOREOGRAPHY
 *  — Lightweight pinned tracks: calc(100dvh + (total - 1) * 38dvh)
 *  — Exponential spring-lerp interpolation (velvety iOS/Android inertia)
 *  — Instant tap-to-next / tap-to-prev + clickable dot navigation
 *  — Chapter pill spring reveal + seamless chapter audio sync
 *  — Silky IntersectionObserver reveals for non-pinned scene blocks
 *  — Warm cinema golden-ember confetti engine on #confetti-canvas
 * =========================================================================
 */

(function () {
  'use strict';

  const REELS = [];
  const REELS_BY_ID = new Map();

  let reelRafId = null;
  let lastFrameTime = 0;

  // Lock viewport height in exact pixels so mobile address-bar collapse/expand NEVER shifts scroll!
  let lastViewportWidth = window.innerWidth || document.documentElement.clientWidth || 390;
  let stableVh = Math.max(520, window.innerHeight || document.documentElement.clientHeight || 740);

  function applyStableVh(force) {
    const curW = window.innerWidth || document.documentElement.clientWidth || 390;
    if (!force && Math.abs(curW - lastViewportWidth) < 20) {
      return false; // Ignore vertical mobile address-bar resize noise!
    }
    lastViewportWidth = curW;
    stableVh = Math.max(520, window.innerHeight || document.documentElement.clientHeight || 740);
    document.documentElement.style.setProperty('--stable-vh', `${stableVh}px`);
    for (let i = 0; i < REELS.length; i++) {
      const r = REELS[i];
      r.track.style.height = `${Math.round(stableVh + Math.max(0, r.total - 1) * Math.round(stableVh * 0.42))}px`;
    }
    return true;
  }
  applyStableVh(true);

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function smoothstep(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  /* -----------------------------------------------------------------------
     1. PINNED SCROLLYTELLING ENGINE (SPRING-LERP + TAP NAV + DOTS)
     ----------------------------------------------------------------------- */

  function computeReelTargetF(reel) {
    if (reel.total <= 1) return 0;
    const rect = reel.track.getBoundingClientRect();
    const scrollable = Math.max(1, reel.track.offsetHeight - stableVh);
    const progress = clamp(-rect.top / scrollable, 0, 1);
    return progress * (reel.total - 1);
  }

  function renderReelFrame(reel) {
    const f = reel.currentF;
    const activeIdx = clamp(Math.round(f), 0, Math.max(0, reel.total - 1));

    if (activeIdx !== reel.activeIdx) {
      reel.activeIdx = activeIdx;
      const stageEl = reel.track.querySelector('.pin-stage');
      if (stageEl) stageEl.classList.toggle('is-title-slide', activeIdx === 0);

      if (reel.counter) {
        const curStr = String(activeIdx + 1).padStart(2, '0');
        const totStr = String(reel.total).padStart(2, '0');
        reel.counter.textContent = `${curStr} / ${totStr}`;
      }

      if (reel.dots && reel.dots.length) {
        for (let i = 0; i < reel.dots.length; i++) {
          const isAct = i === activeIdx;
          reel.dots[i].classList.toggle('active', isAct);
          reel.dots[i].setAttribute('aria-current', isAct ? 'true' : 'false');
        }
      }
    }

    for (let idx = 0; idx < reel.slides.length; idx++) {
      const slide = reel.slides[idx];
      const dist = idx - f;
      const absD = Math.abs(dist);

      if (absD > 1.12) {
        if (slide._cinemaVisible !== false) {
          slide._cinemaVisible = false;
          slide.style.opacity = '0';
          slide.style.transform = `translate3d(0, ${dist > 0 ? 30 : -30}px, 0) scale(0.96)`;
          slide.style.visibility = 'hidden';
          slide.classList.remove('is-active');
        }
        continue;
      }

      if (slide._cinemaVisible !== true) {
        slide._cinemaVisible = true;
        slide.style.visibility = 'visible';
      }

      const fade = 1 - smoothstep(absD * 1.24);
      const ty = dist * 26;
      const scale = 1 - absD * 0.035;

      slide.style.opacity = fade.toFixed(3);
      slide.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      slide.classList.toggle('is-active', absD < 0.45);
    }
  }

  function tickReels(now) {
    const dt = lastFrameTime ? clamp(now - lastFrameTime, 6, 36) : 16.667;
    lastFrameTime = now;

    // Crisp, tight frame-rate normalized tracking (0.28 at 60fps — responsive with zero rubber-band bounce)
    const alpha = 1 - Math.pow(1 - 0.28, dt / 16.667);
    let needsMore = false;

    for (let i = 0; i < REELS.length; i++) {
      const reel = REELS[i];
      reel.targetF = computeReelTargetF(reel);
      const diff = reel.targetF - reel.currentF;

      if (Math.abs(diff) < 0.002) {
        if (reel.currentF !== reel.targetF) {
          reel.currentF = reel.targetF;
          renderReelFrame(reel);
        }
      } else {
        reel.currentF += diff * alpha;
        renderReelFrame(reel);
        needsMore = true;
      }
    }

    if (needsMore) {
      reelRafId = requestAnimationFrame(tickReels);
    } else {
      reelRafId = null;
      lastFrameTime = 0;
    }
  }

  function scheduleReelLoop() {
    if (reelRafId === null && REELS.length > 0) {
      lastFrameTime = 0;
      reelRafId = requestAnimationFrame(tickReels);
    }
  }

  function snapAllReelsImmediate() {
    for (let i = 0; i < REELS.length; i++) {
      const reel = REELS[i];
      reel.targetF = computeReelTargetF(reel);
      reel.currentF = reel.targetF;
      renderReelFrame(reel);
    }
  }

  /**
   * Smoothly scrolls viewport directly to an exact slide inside a pinned reel.
   */
  function scrollToSlide(trackId, idx) {
    const reel = REELS_BY_ID.get(trackId);
    if (!reel || !reel.track || reel.total <= 0) return;

    const targetIdx = clamp(Math.round(idx), 0, reel.total - 1);
    const rect = reel.track.getBoundingClientRect();
    const trackTop = rect.top + window.scrollY;
    const scrollable = Math.max(1, reel.track.offsetHeight - stableVh);
    const ratio = reel.total > 1 ? targetIdx / (reel.total - 1) : 0;
    const targetY = Math.round(trackTop + ratio * scrollable);

    window.scrollTo({
      top: Math.max(0, targetY),
      behavior: 'smooth'
    });
  }

  function wireReelTapNavigation(reel) {
    const navWrap = document.querySelector(`[data-reel-nav="${reel.trackId}"]`);
    if (!navWrap) return;

    const prevBtn = navWrap.querySelector('.pin-tap-prev');
    const nextBtn = navWrap.querySelector('.pin-tap-next');

    function attachCleanTap(btn, handler) {
      if (!btn || btn._cinemaMotionWired) return;
      btn._cinemaMotionWired = true;
      let startX = 0;
      let startY = 0;
      let moved = false;
      btn.addEventListener('pointerdown', (e) => {
        startX = e.clientX;
        startY = e.clientY;
        moved = false;
      }, { passive: true });
      btn.addEventListener('pointermove', (e) => {
        if (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10) {
          moved = true;
        }
      }, { passive: true });
      btn.addEventListener('click', (e) => {
        if (moved) return;
        e.stopPropagation();
        handler();
      });
    }

    attachCleanTap(prevBtn, () => {
      const r = REELS_BY_ID.get(reel.trackId);
      if (!r) return;
      const current = clamp(Math.round(r.targetF), 0, r.total - 1);
      scrollToSlide(r.trackId, current > 0 ? current - 1 : 0);
    });

    attachCleanTap(nextBtn, () => {
      const r = REELS_BY_ID.get(reel.trackId);
      if (!r) return;
      const current = clamp(Math.round(r.targetF), 0, r.total - 1);
      if (current < r.total - 1) {
        scrollToSlide(r.trackId, current + 1);
      } else {
        const rect = r.track.getBoundingClientRect();
        const exitY = Math.round(rect.top + window.scrollY + r.track.offsetHeight - 12);
        window.scrollTo({ top: exitY, behavior: 'smooth' });
      }
    });
  }

  function buildReelDots(reel) {
    if (!reel.dotsWrap) return [];
    reel.dotsWrap.innerHTML = '';
    const dots = [];

    for (let i = 0; i < reel.total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pin-dot';
      btn.dataset.slideIdx = String(i);
      btn.setAttribute('aria-label', `Кадр ${i + 1} из ${reel.total}`);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        scrollToSlide(reel.trackId, i);
      });
      reel.dotsWrap.appendChild(btn);
      dots.push(btn);
    }

    return dots;
  }

  /**
   * Flexible pinned reel registration supporting both options object and positional args:
   *  - registerPinReel({ trackId, slidesId, counterId, dotsId, slides })
   *  - registerPinReel(trackId, slidesId, counterId, dotsId, slides)
   *  - registerPinReel(trackId, slides)
   */
  function registerPinReel(arg1, arg2, arg3, arg4, arg5) {
    let trackId = '';
    let slidesId = '';
    let counterId = '';
    let dotsId = '';
    let passedSlides = null;
    let trackEl = null;
    let slidesWrap = null;
    let counterEl = null;
    let dotsWrap = null;

    if (arg1 && typeof arg1 === 'object' && !(arg1 instanceof Element)) {
      trackId = arg1.trackId || (arg1.track && arg1.track.id) || '';
      slidesId = arg1.slidesId || '';
      counterId = arg1.counterId || '';
      dotsId = arg1.dotsId || '';
      passedSlides = arg1.slides || arg1.slideElements || null;
      trackEl = arg1.track || null;
      slidesWrap = arg1.slidesWrap || arg1.slidesEl || null;
      counterEl = arg1.counter || arg1.counterEl || null;
      dotsWrap = arg1.dotsWrap || arg1.dotsEl || null;
    } else {
      trackId = typeof arg1 === 'string' ? arg1 : (arg1 && arg1.id) || '';
      if (arg1 instanceof Element) trackEl = arg1;

      if (Array.isArray(arg2)) {
        passedSlides = arg2;
      } else {
        if (typeof arg2 === 'string') slidesId = arg2;
        if (typeof arg3 === 'string') counterId = arg3;
        else if (Array.isArray(arg3)) passedSlides = arg3;

        if (typeof arg4 === 'string') dotsId = arg4;
        else if (Array.isArray(arg4)) passedSlides = arg4;

        if (Array.isArray(arg5)) passedSlides = arg5;
      }
    }

    const suffix = trackId.replace(/^pin-/, '');
    if (!trackEl && trackId) trackEl = document.getElementById(trackId);
    if (!slidesWrap) slidesWrap = document.getElementById(slidesId || `slides-${suffix}`);
    if (!counterEl) counterEl = document.getElementById(counterId || `counter-${suffix}`);
    if (!dotsWrap) dotsWrap = document.getElementById(dotsId || `dots-${suffix}`);

    if (!trackEl || !slidesWrap) return null;

    if (Array.isArray(passedSlides) && passedSlides.length > 0) {
      passedSlides.forEach((el) => {
        if (el && el.parentNode !== slidesWrap) {
          slidesWrap.appendChild(el);
        }
      });
    }

    const slides = Array.isArray(passedSlides) && passedSlides.length > 0
      ? passedSlides
      : Array.from(slidesWrap.querySelectorAll('.pin-slide'));

    const total = slides.length;
    if (total === 0) return null;

    // Fixed pixel track height based on stableVh so mobile address-bar changes NEVER cause scroll jumps!
    trackEl.style.height = `${Math.round(stableVh + Math.max(0, total - 1) * Math.round(stableVh * 0.42))}px`;

    // Deduplicate if re-registered
    const existing = REELS_BY_ID.get(trackId);
    if (existing) {
      const oldIdx = REELS.indexOf(existing);
      if (oldIdx !== -1) REELS.splice(oldIdx, 1);
    }

    const reel = {
      trackId,
      track: trackEl,
      slidesWrap,
      slides,
      counter: counterEl,
      dotsWrap,
      dots: [],
      total,
      targetF: 0,
      currentF: 0,
      activeIdx: -1
    };

    reel.dots = buildReelDots(reel);
    wireReelTapNavigation(reel);

    reel.targetF = computeReelTargetF(reel);
    reel.currentF = reel.targetF;
    renderReelFrame(reel);

    REELS.push(reel);
    REELS_BY_ID.set(trackId, reel);

    return reel;
  }

  /* -----------------------------------------------------------------------
     2. CHAPTER PILL & AUTO-MUSIC CHAPTER SYNC
     ----------------------------------------------------------------------- */

  const chapterPill = document.getElementById('chapter-pill');
  let chapterSections = [];
  let lastChapterLabel = '';
  let lastChapterEl = null;
  let pillHideTimer = null;
  let chapterCheckPending = false;

  function refreshChapterSections() {
    chapterSections = Array.from(document.querySelectorAll('[data-chapter-label]'));
  }

  let chapterAudioDebounce = null;

  function evaluateChapters() {
    chapterCheckPending = false;
    if (!chapterSections.length) refreshChapterSections();

    const probeY = stableVh * 0.36;

    let activeEl = null;
    let activeLabel = '';
    let activeTrack = '';

    for (let i = 0; i < chapterSections.length; i++) {
      const el = chapterSections[i];
      const rect = el.getBoundingClientRect();
      if (rect.top <= probeY) {
        activeEl = el;
        activeLabel = el.dataset.chapterLabel || '';
        if (el.dataset.chapterTrack) {
          activeTrack = el.dataset.chapterTrack;
        }
      }
    }

    if (chapterPill) {
      if (activeLabel && activeLabel !== lastChapterLabel) {
        lastChapterLabel = activeLabel;
        chapterPill.textContent = activeLabel;
        chapterPill.classList.add('visible');
        clearTimeout(pillHideTimer);
        pillHideTimer = setTimeout(() => {
          chapterPill.classList.remove('visible');
        }, 2000);
      } else if (!activeLabel && lastChapterLabel) {
        lastChapterLabel = '';
        clearTimeout(pillHideTimer);
        chapterPill.classList.remove('visible');
      }
    }

    // При возврате на любую главу вверх или переходе вниз — плавно синхронизируем трек (с защитой от дребезга)
    if (activeEl !== lastChapterEl) {
      lastChapterEl = activeEl;
      clearTimeout(chapterAudioDebounce);
      if (activeTrack) {
        const trackToPlay = activeTrack;
        chapterAudioDebounce = setTimeout(() => {
          if (
            window.CINEMA_AUDIO &&
            typeof window.CINEMA_AUDIO.onChapterEnter === 'function'
          ) {
            window.CINEMA_AUDIO.onChapterEnter(trackToPlay);
          }
        }, 240);
      }
    }
  }

  function onWindowScroll() {
    scheduleReelLoop();
    if (!chapterCheckPending) {
      chapterCheckPending = true;
      requestAnimationFrame(evaluateChapters);
    }
  }

  window.addEventListener('scroll', onWindowScroll, { passive: true });
  window.addEventListener('resize', () => {
    if (applyStableVh(false)) {
      snapAllReelsImmediate();
      evaluateChapters();
    }
  }, { passive: true });
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      applyStableVh(true);
      snapAllReelsImmediate();
      evaluateChapters();
    }, 180);
  });

  /* -----------------------------------------------------------------------
     3. SCROLL REVEAL (.reveal-up) FOR NON-PINNED SCENE BLOCKS
     ----------------------------------------------------------------------- */

  function initScrollReveal() {
    const blocks = document.querySelectorAll('.scene-block, .finale-a24');
    if (!blocks.length) return;

    const targets = [];

    blocks.forEach((block) => {
      let staggerIndex = 0;
      const children = Array.from(block.children);

      children.forEach((child) => {
        if (
          child.classList.contains('subpanel') ||
          child.style.display === 'none' ||
          child.getAttribute('aria-hidden') === 'true'
        ) {
          return;
        }

        child.classList.add('reveal-up');
        const delayMs = Math.min(staggerIndex * 55, 165);
        if (delayMs > 0) {
          child.style.transitionDelay = `${delayMs}ms`;
        }
        staggerIndex++;
        targets.push(child);
      });
    });

    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.classList.add('is-visible');
          observer.unobserve(el);
          setTimeout(() => {
            el.style.transitionDelay = '';
          }, 900);
        });
      },
      {
        threshold: 0.05,
        rootMargin: '0px 0px -18px 0px'
      }
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
        el.classList.add('is-visible');
        el.style.transitionDelay = '';
      } else {
        observer.observe(el);
      }
    });
  }

  /* -----------------------------------------------------------------------
     4. GOLDEN EMBER CONFETTI ENGINE (#confetti-canvas)
     ----------------------------------------------------------------------- */

  const confettiCanvas = document.getElementById('confetti-canvas');
  const confettiCtx = confettiCanvas ? confettiCanvas.getContext('2d') : null;
  const CONFETTI_PALETTE = ['#E6C583', '#C7A474', '#C2532A', '#A63226', '#F1EAE0'];

  let confettiParticles = [];
  let confettiRafId = null;
  let confettiLastTime = 0;
  let canvasW = 0;
  let canvasH = 0;

  function resizeConfettiCanvas() {
    if (!confettiCanvas || !confettiCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;
    confettiCanvas.width = Math.floor(canvasW * dpr);
    confettiCanvas.height = Math.floor(canvasH * dpr);
    confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  if (confettiCanvas) {
    resizeConfettiCanvas();
    window.addEventListener('resize', resizeConfettiCanvas, { passive: true });
  }

  function tickConfetti(now) {
    if (!confettiCtx) {
      confettiRafId = null;
      return;
    }

    const dt = confettiLastTime ? clamp((now - confettiLastTime) / 16.667, 0.4, 2.2) : 1;
    confettiLastTime = now;

    confettiCtx.clearRect(0, 0, canvasW, canvasH);

    const alive = [];
    for (let i = 0; i < confettiParticles.length; i++) {
      const p = confettiParticles[i];
      p.life -= p.decay * dt;
      if (p.life <= 0.015 || p.y > canvasH + 30) continue;

      // Natural air drag + gentle gravity + soft horizontal sway
      p.vx *= Math.pow(p.drag, dt);
      p.vy = p.vy * Math.pow(0.992, dt) + p.gravity * dt;
      p.phase += p.swaySpeed * dt;

      p.x += (p.vx + Math.sin(p.phase) * p.swayAmp) * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.tilt += p.vtilt * dt;

      const alpha = Math.min(1, p.life * 1.4);

      confettiCtx.save();
      confettiCtx.globalAlpha = alpha;
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);

      if (p.isEmber) {
        confettiCtx.fillStyle = p.color;
        confettiCtx.shadowColor = p.color;
        confettiCtx.shadowBlur = 8;
        confettiCtx.beginPath();
        confettiCtx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
        confettiCtx.fill();
      } else {
        const tumble = Math.cos(p.tilt);
        confettiCtx.scale(1, Math.max(0.2, Math.abs(tumble)));
        confettiCtx.fillStyle = p.color;
        confettiCtx.fillRect(-p.size * 0.5, -p.height * 0.5, p.size, p.height);
      }

      confettiCtx.restore();
      alive.push(p);
    }

    confettiParticles = alive;

    if (confettiParticles.length > 0) {
      confettiRafId = requestAnimationFrame(tickConfetti);
    } else {
      confettiRafId = null;
      confettiLastTime = 0;
      confettiCtx.clearRect(0, 0, canvasW, canvasH);
    }
  }

  function launchConfetti(count) {
    if (!confettiCanvas || !confettiCtx) return;
    if (!canvasW || !canvasH) resizeConfettiCanvas();

    const total = typeof count === 'number' && count > 0 ? Math.min(count, 220) : 72;

    for (let i = 0; i < total; i++) {
      const isEmber = Math.random() < 0.28;
      const spreadAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.35;
      const speed = isEmber ? 3.5 + Math.random() * 6.5 : 5 + Math.random() * 9.5;
      const size = isEmber ? 4 + Math.random() * 4.5 : 5.5 + Math.random() * 6;

      confettiParticles.push({
        x: canvasW * (0.18 + Math.random() * 0.64),
        y: canvasH * (0.36 + Math.random() * 0.16),
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed - (1.2 + Math.random() * 2.2),
        drag: isEmber ? 0.978 : 0.984,
        gravity: isEmber ? 0.11 + Math.random() * 0.06 : 0.17 + Math.random() * 0.08,
        swayAmp: 0.45 + Math.random() * 1.15,
        swaySpeed: 0.045 + Math.random() * 0.06,
        phase: Math.random() * Math.PI * 2,
        size,
        height: size * (0.45 + Math.random() * 0.35),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.14,
        tilt: Math.random() * Math.PI * 2,
        vtilt: 0.06 + Math.random() * 0.12,
        color: CONFETTI_PALETTE[Math.floor(Math.random() * CONFETTI_PALETTE.length)],
        isEmber,
        life: 0.9 + Math.random() * 0.35,
        decay: isEmber ? 0.0085 + Math.random() * 0.005 : 0.007 + Math.random() * 0.0045
      });
    }

    if (confettiRafId === null) {
      confettiLastTime = 0;
      confettiRafId = requestAnimationFrame(tickConfetti);
    }
  }

  /* -----------------------------------------------------------------------
     5. BOOTSTRAP & PUBLIC API EXPORT
     ----------------------------------------------------------------------- */

  function boot() {
    refreshChapterSections();
    initScrollReveal();
    evaluateChapters();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.CINEMA_MOTION = {
    registerPinReel,
    scrollToSlide,
    launchConfetti
  };
})();
