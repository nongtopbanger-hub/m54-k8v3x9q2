/**
 * =========================================================================
 *  CINEMA AUDIO ENGINE — Dual-Deck Crossfader, Auto SFX-Zone Ducking & WAV FX
 *  Экспортирует window.CINEMA_AUDIO
 * =========================================================================
 */

window.CINEMA_AUDIO = (function () {
  const DATA = window.MUSEUM_DATA;
  if (!DATA || !Array.isArray(DATA.TRACKS) || !DATA.TRACKS.length) {
    return {
      crossfadeToIndex: function () {},
      crossfadeById: function () {},
      onChapterEnter: function () {},
      togglePlay: function () {},
      nextTrack: function () {},
      prevTrack: function () {},
      setAutoChapterSync: function () {},
      playSfx: function () {},
      playFanfare: function () {},
      syncJukeboxUI: function () {},
      getCurrentTrackIndex: function () { return 0; },
      isPlaying: function () { return false; },
      isInSfxZone: function () { return false; }
    };
  }

  const ICONS = {
    play: '<svg class="svg-ico" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg class="svg-ico" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    note: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>'
  };

  function clamp01(v) {
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(1, v));
  }

  // -----------------------------------------------------------------------
  // DOM REFERENCES
  // -----------------------------------------------------------------------
  const deckA = document.getElementById('audio-deck-a');
  const deckB = document.getElementById('audio-deck-b');
  const heroStartBtn = document.getElementById('hero-start-btn');
  const vinylDisc = document.getElementById('vinyl-disc');
  const vinylCore = document.getElementById('vinyl-core');
  const tonearm = document.getElementById('tonearm');
  const vinylStatus = document.getElementById('vinyl-status');
  const footAuto = document.getElementById('foot-auto');
  const miniVinyl = document.getElementById('mini-vinyl');
  const miniTitle = document.getElementById('mini-title');
  const miniSub = document.getElementById('mini-sub');
  const miniPlayBtn = document.getElementById('mini-play');
  const miniPrevBtn = document.getElementById('mini-prev');
  const miniNextBtn = document.getElementById('mini-next');
  const cinemaPlayer = document.getElementById('cinema-player');
  const progressTrack = document.getElementById('player-progress-track');
  const progressFill = document.getElementById('player-progress-fill');

  // -----------------------------------------------------------------------
  // STATE
  // -----------------------------------------------------------------------
  let activeDeck = deckA;
  let standbyDeck = deckB;

  let currentTrackIndex = 0; // 0 = КИНО — Камчатка
  let targetTrackIndex = 0;
  let playingState = false;
  let userStartedMusic = false;
  let autoChapterSync = true;
  let hasDroppedNeedle = false;
  let transitionToken = 0;

  // Crossfade state (normalized gains 0..1)
  let isCrossfading = false;
  let fadeRaf = null;
  let crossfadeOutgoing = null;
  let crossfadeIncoming = null;
  let crossfadeOutGain = 0;
  let crossfadeInGain = 1;

  // Zone-based automatic volume ducking state
  const activeSfxZones = new Set();
  let inSfxZone = false;
  let zoneVolume = 1.0;
  let zoneRaf = null;

  // Short-term ducking for fanfare outside SFX zones
  let tempDuckFactor = 1.0;
  let tempDuckRaf = null;
  let tempDuckRestoreTimer = null;

  // Rhythm notes & progress ticker
  let noteTimer = null;
  let progressRaf = null;
  let fanfareTimers = [];

  // -----------------------------------------------------------------------
  // REAL RECORDED MP3 SFX ENGINE (FLUIDR3_GM INSTRUMENTS + STUDIO FOLEY)
  // -----------------------------------------------------------------------
  const SFX_CONFIG = {
    'trumpet-1':      { file: 'sfx/trumpet-1.mp3',      maxMs: 1600 },
    'trumpet-2':      { file: 'sfx/trumpet-2.mp3',      maxMs: 1600 },
    'trumpet-3':      { file: 'sfx/trumpet-3.mp3',      maxMs: 1600 },
    'trumpet-4':      { file: 'sfx/trumpet-4.mp3',      maxMs: 1900 },
    'piano-1':        { file: 'sfx/piano-1.mp3',        maxMs: 2200 },
    'piano-2':        { file: 'sfx/piano-2.mp3',        maxMs: 2200 },
    'piano-3':        { file: 'sfx/piano-3.mp3',        maxMs: 2200 },
    'piano-f':        { file: 'sfx/piano-f.mp3',        maxMs: 2200 },
    'piano-4':        { file: 'sfx/piano-4.mp3',        maxMs: 2200 },
    'piano-5':        { file: 'sfx/piano-5.mp3',        maxMs: 2200 },
    'piano-b':        { file: 'sfx/piano-b.mp3',        maxMs: 2200 },
    'piano-6':        { file: 'sfx/piano-6.mp3',        maxMs: 2400 },
    'anapa-splash':   { file: 'sfx/anapa-splash.mp3',   maxMs: 2800 },
    'skillet-sizzle': { file: 'sfx/skillet-sizzle.mp3', maxMs: 3200 },
    'vinyl-drop':     { file: 'sfx/vinyl-drop.mp3',     maxMs: 1800 },
    'wardrobe-creak': { file: 'sfx/wardrobe-creak.mp3', maxMs: 1900 },
    'stamp-thump':    { file: 'sfx/stamp-thump.mp3',    maxMs: 1200 },
    'ticket-punch':   { file: 'sfx/ticket-punch.mp3',   maxMs: 1100 },
    'curtain-swoosh': { file: 'sfx/curtain-swoosh.mp3', maxMs: 1700 },
    'potato-peel':    { file: 'sfx/potato-peel.mp3',    maxMs: 520  },
    'wipers-sweep':   { file: 'sfx/wipers-sweep.mp3',   maxMs: 1200 },
    'card-flick':     { file: 'sfx/card-flick.mp3',     maxMs: 850  },
    'envelope-open':  { file: 'sfx/envelope-open.mp3',  maxMs: 1500 },
    'rain-car':       { file: 'sfx/rain-car.mp3',       maxMs: 3600 },
    'zags-question':  { file: 'sfx/zags-question.wav',  maxMs: 8000 },
    'zags-march':     { file: 'sfx/zags-march.mp3',     maxMs: 14000 }
  };

  const sfxPools = new Map();
  const SFX_POOL_SIZE = 3;

  function getSfxPool(name) {
    let entry = sfxPools.get(name);
    if (!entry) {
      const cfg = SFX_CONFIG[name] || { file: `sfx/${name}.mp3`, maxMs: 2400 };
      const nodes = [];
      for (let i = 0; i < SFX_POOL_SIZE; i++) {
        const a = new Audio();
        a.preload = 'none';
        a.src = cfg.file;
        nodes.push({ audio: a, fadeTimer: null, fadeRaf: null });
      }
      entry = { nodes: nodes, cursor: 0, maxMs: cfg.maxMs || 2400 };
      sfxPools.set(name, entry);
    }
    return entry;
  }

  function stopSfxSlot(slot) {
    if (!slot) return;
    clearTimeout(slot.fadeTimer);
    cancelAnimationFrame(slot.fadeRaf);
    slot.fadeTimer = null;
    slot.fadeRaf = null;
  }

  function stopSfx(name, fadeMs) {
    const pool = sfxPools.get(name);
    if (!pool) return;
    const dur = fadeMs === undefined ? 350 : fadeMs;
    pool.nodes.forEach(function (slot) {
      stopSfxSlot(slot);
      const a = slot.audio;
      if (!a || a.paused) return;
      if (dur <= 0) {
        try { a.pause(); a.currentTime = 0; } catch (_) {}
        return;
      }
      const t0 = performance.now();
      const v0 = a.volume;
      function fadeOut(now) {
        const p = Math.min(1, (now - t0) / dur);
        try { a.volume = clamp01(v0 * (1 - p)); } catch (_) {}
        if (p < 1 && !a.paused) {
          slot.fadeRaf = requestAnimationFrame(fadeOut);
        } else {
          try { a.pause(); a.currentTime = 0; } catch (_) {}
        }
      }
      slot.fadeRaf = requestAnimationFrame(fadeOut);
    });
  }

  function playSfx(name, volume, opts) {
    if (!name) return;
    const vol = volume === undefined ? 0.88 : clamp01(volume);
    try {
      const pool = getSfxPool(name);
      let chosen = null;
      for (let i = 0; i < pool.nodes.length; i++) {
        const candidate = pool.nodes[i];
        if (candidate.audio.paused || candidate.audio.ended) {
          chosen = candidate;
          break;
        }
      }
      if (!chosen) {
        chosen = pool.nodes[pool.cursor % pool.nodes.length];
        pool.cursor = (pool.cursor + 1) % pool.nodes.length;
      }

      stopSfxSlot(chosen);
      const a = chosen.audio;
      const startAt = opts && typeof opts.startAt === 'number' ? opts.startAt : 0;
      const maxMs = opts && typeof opts.maxMs === 'number' ? opts.maxMs : pool.maxMs;

      try {
        a.currentTime = startAt;
      } catch (_) {}
      a.volume = vol;

      const playPromise = a.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function () {});
      }

      if (maxMs > 0) {
        const fadeLen = Math.min(260, Math.round(maxMs * 0.35));
        const holdMs = Math.max(40, maxMs - fadeLen);
        chosen.fadeTimer = setTimeout(function () {
          const t0 = performance.now();
          const v0 = a.volume;
          function fadeStep(now) {
            const p = Math.min(1, (now - t0) / fadeLen);
            try {
              a.volume = clamp01(v0 * (1 - p));
            } catch (_) {}
            if (p < 1 && !a.paused) {
              chosen.fadeRaf = requestAnimationFrame(fadeStep);
            } else {
              try {
                a.pause();
                a.currentTime = 0;
              } catch (_) {}
            }
          }
          chosen.fadeRaf = requestAnimationFrame(fadeStep);
        }, holdMs);
      }
    } catch (_) {
      // Silent fallback so SFX never throws
    }
  }

  function playNeedleDropOnce() {
    if (hasDroppedNeedle) return;
    hasDroppedNeedle = true;
    playSfx('vinyl-drop', 0.8);
  }

  // -----------------------------------------------------------------------
  // MASTER VOLUME BLENDING (CROSSFADE * ZONE DUCK * TEMP DUCK)
  // -----------------------------------------------------------------------
  function getMasterVolume() {
    return clamp01(zoneVolume * tempDuckFactor);
  }

  function applyMasterVolume() {
    const master = getMasterVolume();
    if (isCrossfading && crossfadeOutgoing && crossfadeIncoming) {
      try {
        crossfadeOutgoing.volume = clamp01(crossfadeOutGain * master);
        crossfadeIncoming.volume = clamp01(crossfadeInGain * master);
      } catch (_) {}
    } else if (activeDeck) {
      try {
        activeDeck.volume = master;
      } catch (_) {}
    }
  }

  function animateZoneVolume(target, durationMs) {
    cancelAnimationFrame(zoneRaf);
    const startVol = zoneVolume;
    const delta = target - startVol;
    if (Math.abs(delta) < 0.002) {
      zoneVolume = target;
      applyMasterVolume();
      return;
    }
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / durationMs);
      // Smooth sine ease-in-out
      const eased = 0.5 - 0.5 * Math.cos(p * Math.PI);
      zoneVolume = startVol + delta * eased;
      applyMasterVolume();
      if (p < 1) {
        zoneRaf = requestAnimationFrame(step);
      } else {
        zoneVolume = target;
        applyMasterVolume();
      }
    }
    zoneRaf = requestAnimationFrame(step);
  }

  function animateTempDuck(target, durationMs) {
    cancelAnimationFrame(tempDuckRaf);
    const start = tempDuckFactor;
    const delta = target - start;
    if (Math.abs(delta) < 0.002) {
      tempDuckFactor = target;
      applyMasterVolume();
      return;
    }
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 0.5 - 0.5 * Math.cos(p * Math.PI);
      tempDuckFactor = start + delta * eased;
      applyMasterVolume();
      if (p < 1) {
        tempDuckRaf = requestAnimationFrame(step);
      } else {
        tempDuckFactor = target;
        applyMasterVolume();
      }
    }
    tempDuckRaf = requestAnimationFrame(step);
  }

  function triggerTemporaryDuck(holdMs) {
    if (!playingState || inSfxZone) return;
    clearTimeout(tempDuckRestoreTimer);
    animateTempDuck(0.16, 260);
    tempDuckRestoreTimer = setTimeout(function () {
      animateTempDuck(1.0, 700);
    }, holdMs);
  }

  function playFanfare() {
    fanfareTimers.forEach(function (id) { clearTimeout(id); });
    fanfareTimers = [];

    triggerTemporaryDuck(1950);

    const sequence = [
      { sfx: 'trumpet-1', delay: 0, vol: 0.92 },
      { sfx: 'trumpet-2', delay: 210, vol: 0.92 },
      { sfx: 'trumpet-3', delay: 420, vol: 0.95 },
      { sfx: 'trumpet-4', delay: 640, vol: 1.0 },
      { sfx: 'trumpet-3', delay: 1080, vol: 0.95 },
      { sfx: 'trumpet-4', delay: 1280, vol: 1.0 }
    ];

    sequence.forEach(function (step) {
      if (step.delay === 0) {
        playSfx(step.sfx, step.vol);
      } else {
        const timerId = setTimeout(function () {
          playSfx(step.sfx, step.vol);
        }, step.delay);
        fanfareTimers.push(timerId);
      }
    });
  }

  // -----------------------------------------------------------------------
  // UI SYNCHRONIZATION & RHYTHM BEAT NOTES
  // -----------------------------------------------------------------------
  function spawnBeatNote() {
    if (!footAuto || !playingState) return;
    const note = document.createElement('span');
    note.className = 'beat-note';
    note.innerHTML = ICONS.note;
    note.style.left = `${52 + Math.random() * 28}px`;
    note.style.top = `${26 + Math.random() * 18}px`;
    note.style.setProperty('--nx', `${(Math.random() - 0.3) * 32}px`);
    footAuto.appendChild(note);
    setTimeout(function () {
      if (note.parentNode) note.remove();
    }, 950);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function updateMiniSub() {
    if (!miniSub) return;
    if (!userStartedMusic && !playingState) {
      miniSub.textContent = 'Автосмена по главам';
      return;
    }
    const timeStr = activeDeck && Number.isFinite(activeDeck.duration) && activeDeck.duration > 0
      ? `${formatTime(activeDeck.currentTime)} / ${formatTime(activeDeck.duration)}`
      : '';
    if (!playingState) {
      miniSub.textContent = timeStr ? `Пауза · ${timeStr}` : 'Пауза';
      return;
    }
    if (inSfxZone) {
      miniSub.innerHTML = `<span class="mini-eq" aria-hidden="true"><i></i><i></i><i></i></span>Тише · ${timeStr || 'интерактив'}`;
    } else {
      miniSub.innerHTML = `<span class="mini-eq" aria-hidden="true"><i></i><i></i><i></i></span>${timeStr || 'Сейчас звучит'}`;
    }
  }

  function syncJukeboxUI() {
    document.querySelectorAll('.jb-item').forEach(function (el) {
      el.classList.toggle('active', Number(el.dataset.trackIdx) === currentTrackIndex);
    });
  }

  function updateProgressBar() {
    if (!progressFill || !activeDeck) return;
    const dur = activeDeck.duration;
    const cur = activeDeck.currentTime;
    if (Number.isFinite(dur) && dur > 0) {
      const pct = clamp01(cur / dur) * 100;
      progressFill.style.width = `${pct.toFixed(2)}%`;
    } else {
      progressFill.style.width = '0%';
    }
  }

  function startProgressLoop() {
    cancelAnimationFrame(progressRaf);
    function tick() {
      updateProgressBar();
      if (playingState) {
        progressRaf = requestAnimationFrame(tick);
      }
    }
    if (playingState) {
      progressRaf = requestAnimationFrame(tick);
    }
  }

  function updatePlayerUI(playing) {
    playingState = Boolean(playing);

    if (vinylDisc) vinylDisc.classList.toggle('spinning', playingState);
    if (miniVinyl) miniVinyl.classList.toggle('spinning', playingState);
    if (cinemaPlayer) cinemaPlayer.classList.toggle('is-playing', playingState);
    if (tonearm) tonearm.classList.toggle('engaged', playingState);
    if (footAuto) footAuto.classList.toggle('is-tapping', playingState);
    if (miniPlayBtn) miniPlayBtn.innerHTML = playingState ? ICONS.pause : ICONS.play;

    const tr = DATA.TRACKS[currentTrackIndex] || DATA.TRACKS[0];
    const beatMs = Math.round(60000 / (tr.bpm || 110));
    document.documentElement.style.setProperty('--beat-ms', `${beatMs}ms`);

    if (vinylCore) vinylCore.style.background = tr.color;
    if (miniVinyl) miniVinyl.style.setProperty('--vinyl-color', tr.color);
    if (miniTitle) miniTitle.textContent = `${tr.artist} — ${tr.title}`;
    updateMiniSub();
    syncJukeboxUI();

    clearInterval(noteTimer);
    if (playingState) {
      noteTimer = setInterval(spawnBeatNote, beatMs);
      if (vinylStatus) {
        vinylStatus.textContent = 'Пластинка крутится — листай вниз, музыка сама плавно сменится в следующей главе';
      }
      startProgressLoop();
    } else {
      cancelAnimationFrame(progressRaf);
      if (vinylStatus && userStartedMusic) {
        vinylStatus.textContent = 'Пауза — нажми на пластинку, чтобы продолжить звучание';
      }
    }
  }

  // -----------------------------------------------------------------------
  // DUAL-DECK 1.6s SMOOTH CROSSFADE ENGINE
  // -----------------------------------------------------------------------
  function crossfadeToIndex(index, isManual) {
    const manual = Boolean(isManual);
    if (index < 0 || index >= DATA.TRACKS.length) return;
    if (!deckA || !deckB) return;

    if (manual) {
      userStartedMusic = true;
      playNeedleDropOnce();
    }
    if (!userStartedMusic) return;

    const tr = DATA.TRACKS[index];
    if (!tr) return;

    // Already playing or smoothly crossfading into this exact track
    if (index === currentTrackIndex && playingState && activeDeck && !activeDeck.paused && !isCrossfading) {
      return;
    }
    if (isCrossfading && index === targetTrackIndex) {
      return;
    }

    const token = ++transitionToken;
    cancelAnimationFrame(fadeRaf);

    const outgoing = activeDeck;
    const incoming = standbyDeck;
    const wasOutgoingPlaying = Boolean(outgoing && !outgoing.paused && outgoing.src);
    const startOutGain = isCrossfading ? Math.max(0.05, crossfadeInGain) : 1.0;

    targetTrackIndex = index;
    incoming.src = encodeURI(tr.src);
    try {
      incoming.currentTime = 0;
    } catch (_) {}

    const masterNow = getMasterVolume();
    incoming.volume = wasOutgoingPlaying ? 0.001 : masterNow;

    const playPromise = incoming.play();
    const onStarted = function () {
      if (token !== transitionToken) {
        incoming.pause();
        return;
      }

      currentTrackIndex = index;
      activeDeck = incoming;
      standbyDeck = outgoing;
      updatePlayerUI(true);
      updateProgressBar();

      if (!wasOutgoingPlaying) {
        if (outgoing) outgoing.pause();
        isCrossfading = false;
        crossfadeOutgoing = null;
        crossfadeIncoming = null;
        crossfadeOutGain = 0;
        crossfadeInGain = 1;
        applyMasterVolume();
        return;
      }

      isCrossfading = true;
      crossfadeOutgoing = outgoing;
      crossfadeIncoming = incoming;
      crossfadeOutGain = startOutGain;
      crossfadeInGain = 0;

      const duration = 1600;
      const t0 = performance.now();

      function step(now) {
        if (token !== transitionToken) return;
        const p = Math.min(1, (now - t0) / duration);
        // Smooth cosine equal-energy curve
        const eased = 0.5 - 0.5 * Math.cos(p * Math.PI);
        crossfadeOutGain = startOutGain * (1 - eased);
        crossfadeInGain = eased;
        applyMasterVolume();

        if (p < 1) {
          fadeRaf = requestAnimationFrame(step);
        } else {
          isCrossfading = false;
          if (outgoing) {
            outgoing.pause();
            try { outgoing.currentTime = 0; } catch (_) {}
          }
          crossfadeOutgoing = null;
          crossfadeIncoming = null;
          crossfadeOutGain = 0;
          crossfadeInGain = 1;
          applyMasterVolume();
        }
      }

      fadeRaf = requestAnimationFrame(step);
    };

    const onFailed = function () {
      if (token !== transitionToken) return;
      isCrossfading = false;
      crossfadeOutgoing = null;
      crossfadeIncoming = null;
      currentTrackIndex = index;
      updatePlayerUI(false);
    };

    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(onStarted).catch(onFailed);
    } else {
      onStarted();
    }
  }

  function crossfadeById(trackId, isManual) {
    const idx = DATA.TRACKS.findIndex(function (t) { return t.id === trackId; });
    if (idx !== -1) crossfadeToIndex(idx, isManual);
  }

  function onChapterEnter(trackId) {
    if (!trackId || !userStartedMusic) return;
    // Переключение между главами в обе стороны (вниз и обратно вверх) всегда возвращает автосинхронизацию
    autoChapterSync = true;
    const idx = DATA.TRACKS.findIndex(function (t) { return t.id === trackId; });
    if (idx === -1) return;
    if (idx === currentTrackIndex && playingState) return;
    if (isCrossfading && idx === targetTrackIndex) return;
    crossfadeToIndex(idx, false);
  }

  function togglePlay() {
    userStartedMusic = true;
    if (playingState && activeDeck && !activeDeck.paused) {
      transitionToken++;
      cancelAnimationFrame(fadeRaf);
      isCrossfading = false;
      crossfadeOutgoing = null;
      crossfadeIncoming = null;
      if (deckA) deckA.pause();
      if (deckB) deckB.pause();
      updatePlayerUI(false);
    } else {
      playNeedleDropOnce();
      if (!activeDeck || !activeDeck.src) {
        crossfadeToIndex(currentTrackIndex, true);
      } else {
        applyMasterVolume();
        const p = activeDeck.play();
        if (p && typeof p.then === 'function') {
          p.then(function () { updatePlayerUI(true); }).catch(function () {});
        } else {
          updatePlayerUI(true);
        }
      }
    }
  }

  function nextTrack() {
    autoChapterSync = false;
    crossfadeToIndex((currentTrackIndex + 1) % DATA.TRACKS.length, true);
  }

  function prevTrack() {
    autoChapterSync = false;
    crossfadeToIndex((currentTrackIndex - 1 + DATA.TRACKS.length) % DATA.TRACKS.length, true);
  }

  function setAutoChapterSync(enabled) {
    autoChapterSync = Boolean(enabled);
  }

  // -----------------------------------------------------------------------
  // AUTOMATIC VOLUME FADE-DOWN ON [data-sfx-zone] (INCLUDING FULL MUTE FOR ZAGS)
  // -----------------------------------------------------------------------
  let lastZoneTargetVol = 1.0;

  function evaluateSfxZones() {
    const zonesArr = Array.from(activeSfxZones);
    const nowInZone = zonesArr.length > 0;
    const needsFullMute = zonesArr.some(function (el) {
      return el.dataset && el.dataset.sfxMute === 'full';
    });
    const targetVol = !nowInZone ? 1.0 : (needsFullMute ? 0.0 : 0.12);

    inSfxZone = nowInZone;
    if (Math.abs(targetVol - lastZoneTargetVol) > 0.005) {
      lastZoneTargetVol = targetVol;
      animateZoneVolume(targetVol, targetVol < 0.5 ? 650 : 950);
    }
    updateMiniSub();

    try {
      window.dispatchEvent(new CustomEvent('sfxzonechange', {
        detail: {
          zones: zonesArr.map(function (el) { return el.dataset.sfxZone || ''; }),
          fullMute: needsFullMute
        }
      }));
    } catch (_) {}
  }

  function initSfxZoneObserver() {
    const zones = document.querySelectorAll('[data-sfx-zone]');
    if (!zones.length || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      function (entries) {
        const vh = window.innerHeight || 700;
        entries.forEach(function (entry) {
          // 0.35 threshold for normal blocks, plus safe fallback for extra-tall mobile blocks
          const meetsRatio = entry.intersectionRatio >= 0.35;
          const coversViewport = entry.intersectionRect && entry.intersectionRect.height >= vh * 0.35;
          if (entry.isIntersecting && (meetsRatio || coversViewport)) {
            activeSfxZones.add(entry.target);
          } else {
            activeSfxZones.delete(entry.target);
          }
        });
        evaluateSfxZones();
      },
      {
        threshold: [0, 0.15, 0.25, 0.35, 0.5]
      }
    );

    zones.forEach(function (zone) {
      observer.observe(zone);
    });
  }

  // -----------------------------------------------------------------------
  // BIND AUDIO DECK & PLAYER CONTROLS (SEAMLESS LOOP WHEN STAYING ON A PAGE)
  // -----------------------------------------------------------------------
  [deckA, deckB].forEach(function (deck) {
    if (!deck) return;
    deck.loop = true;
    deck.addEventListener('ended', function () {
      if (deck === activeDeck && playingState) {
        try {
          deck.currentTime = 0;
          const p = deck.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (_) {}
      }
    });
    deck.addEventListener('timeupdate', function () {
      if (deck === activeDeck) {
        updateProgressBar();
        updateMiniSub();
      }
    });
    deck.addEventListener('loadedmetadata', function () {
      if (deck === activeDeck) updateProgressBar();
    });
  });

  if (progressTrack) {
    progressTrack.addEventListener('click', function (e) {
      if (!activeDeck || !Number.isFinite(activeDeck.duration) || activeDeck.duration <= 0) return;
      const rect = progressTrack.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = clamp01((e.clientX - rect.left) / rect.width);
      try {
        activeDeck.currentTime = ratio * activeDeck.duration;
      } catch (_) {}
      updateProgressBar();
    });
  }

  if (vinylDisc) {
    vinylDisc.addEventListener('click', togglePlay);
    vinylDisc.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        togglePlay();
      }
    });
  }

  if (miniPlayBtn) miniPlayBtn.addEventListener('click', togglePlay);
  if (miniNextBtn) miniNextBtn.addEventListener('click', nextTrack);
  if (miniPrevBtn) miniPrevBtn.addEventListener('click', prevTrack);

  if (heroStartBtn) {
    heroStartBtn.addEventListener('click', function () {
      autoChapterSync = true;
      crossfadeToIndex(0, true); // КИНО — Камчатка
      const ch1 = document.getElementById('chapter-1');
      if (ch1) ch1.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Set initial vinyl core color for track 0
  if (DATA.TRACKS[0]) {
    if (vinylCore) vinylCore.style.background = DATA.TRACKS[0].color;
    if (miniVinyl) miniVinyl.style.setProperty('--vinyl-color', DATA.TRACKS[0].color);
  }

  initSfxZoneObserver();

  return {
    crossfadeToIndex: crossfadeToIndex,
    crossfadeById: crossfadeById,
    onChapterEnter: onChapterEnter,
    togglePlay: togglePlay,
    nextTrack: nextTrack,
    prevTrack: prevTrack,
    setAutoChapterSync: setAutoChapterSync,
    playSfx: playSfx,
    stopSfx: stopSfx,
    playFanfare: playFanfare,
    syncJukeboxUI: syncJukeboxUI,
    getCurrentTrackIndex: function () { return currentTrackIndex; },
    isPlaying: function () { return playingState; },
    isInSfxZone: function () { return inSfxZone; },
    hasUserStarted: function () { return userStartedMusic; }
  };
})();
