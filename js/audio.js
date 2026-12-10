/**
 * =========================================================================
 *  CINEMA AUDIO ENGINE — REAL-PHONE iOS / ANDROID EDITION
 *  — Web Audio API GainNode routing (works 100% on iOS Safari where audio.volume is read-only!)
 *  — Soft DynamicsCompressor + boosted AudioBuffer SFX (+8dB to +11dB over music)
 *  — Scroll-safe AudioBuffer playback (enables ZAGS voice autoplay on mobile scroll!)
 *  — Guaranteed full-mute + pause during ZAGS wedding ceremony, smooth return on leave
 *  — Deterministic viewport-overlap zone detection (never misses on any phone height)
 *  — Dual-deck 1.5s crossfade + bi-directional chapter sync + seamless track looping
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
      stopSfx: function () {},
      playFanfare: function () {},
      syncJukeboxUI: function () {},
      getCurrentTrackIndex: function () { return 0; },
      isPlaying: function () { return false; },
      isInSfxZone: function () { return false; },
      hasUserStarted: function () { return false; }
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

  // Commercial rock/pop MP3s are mastered very loud; keep background music at 0.36
  // while boosting natural studio SFX via Web Audio Gain + Compressor so SFX are crisp & loud!
  const MUSIC_BASE_GAIN = 0.36;
  const CAN_FETCH_AUDIO = window.location && (window.location.protocol === 'http:' || window.location.protocol === 'https:');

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
  // WEB AUDIO API GRAPH (iOS-PROOF VOLUME + SFX BOOST + COMPRESSOR)
  // -----------------------------------------------------------------------
  let audioCtx = null;
  let sfxCompressor = null;
  let deckAGain = null;
  let deckBGain = null;
  let webAudioDecksWired = false;
  let audioUnlocked = false;
  let decksBlessed = false;
  let pendingResumeAfterMute = false;

  // Tiny 44-byte silent PCM WAV data URI to gesture-bless both <audio> decks on iOS/Android
  const SILENT_WAV_URI = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

  function blessMediaDecksOnce() {
    if (decksBlessed) return;
    decksBlessed = true;
    [deckA, deckB].forEach(function (deck) {
      if (!deck || deck.dataset.realTrack === '1' || deck.src || !deck.paused) return;
      try {
        deck.muted = true;
        deck.src = SILENT_WAV_URI;
        const p = deck.play();
        if (p && typeof p.then === 'function') {
          p.then(function () {
            // Only reset if a real track wasn't assigned in the meantime!
            if (deck.dataset.realTrack === '1' || deck.src !== SILENT_WAV_URI) return;
            deck.pause();
            deck.muted = false;
            deck.removeAttribute('src');
            deck.load();
          }).catch(function () {
            if (deck.dataset.realTrack === '1' || deck.src !== SILENT_WAV_URI) return;
            deck.muted = false;
            deck.removeAttribute('src');
          });
        } else {
          if (deck.dataset.realTrack === '1' || deck.src !== SILENT_WAV_URI) return;
          deck.pause();
          deck.muted = false;
          deck.removeAttribute('src');
        }
      } catch (_) {
        if (deck.dataset.realTrack !== '1') {
          try { deck.muted = false; } catch (__) {}
        }
      }
    });
  }

  function ensureAudioContext() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') {
        try { audioCtx.resume().catch(function () {}); } catch (_) {}
      }
      return audioCtx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      audioCtx = new AC();
      sfxCompressor = audioCtx.createDynamicsCompressor();
      sfxCompressor.threshold.value = -10;
      sfxCompressor.knee.value = 12;
      sfxCompressor.ratio.value = 4;
      sfxCompressor.attack.value = 0.004;
      sfxCompressor.release.value = 0.14;
      sfxCompressor.connect(audioCtx.destination);

      // Route music decks through Web Audio GainNodes ONLY over http/https (same-origin)
      if (CAN_FETCH_AUDIO && deckA && deckB && !webAudioDecksWired) {
        try {
          const srcA = audioCtx.createMediaElementSource(deckA);
          const srcB = audioCtx.createMediaElementSource(deckB);
          deckAGain = audioCtx.createGain();
          deckBGain = audioCtx.createGain();
          deckAGain.gain.value = MUSIC_BASE_GAIN;
          deckBGain.gain.value = 0.0;
          srcA.connect(deckAGain);
          srcB.connect(deckBGain);
          deckAGain.connect(audioCtx.destination);
          deckBGain.connect(audioCtx.destination);
          webAudioDecksWired = true;
        } catch (_) {
          webAudioDecksWired = false;
        }
      }
    } catch (_) {
      audioCtx = null;
    }
    return audioCtx;
  }

  function unlockAudioOnGesture() {
    const ctx = ensureAudioContext();
    blessMediaDecksOnce();

    // If iOS suspended AudioContext or deferred resume after leaving ZAGS, recover immediately on touch
    if (pendingResumeAfterMute && !inFullMuteZone && userStartedMusic && !userManuallyPaused && activeDeck) {
      pendingResumeAfterMute = false;
      activeDeck.muted = false;
      const rp = activeDeck.play();
      if (rp && typeof rp.then === 'function') {
        rp.then(function () { updatePlayerUI(true); }).catch(function () {});
      }
    }

    if (audioUnlocked && ctx && ctx.state === 'running') return;
    if (!ctx) return;
    try {
      if (ctx.state !== 'running') {
        ctx.resume().catch(function () {});
      }
      // Play 1 silent sample to permanently unlock iOS WebKit audio hardware
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      audioUnlocked = true;
      preloadPrioritySfxBuffers();
    } catch (_) {}
  }

  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, unlockAudioOnGesture, { passive: true, capture: true });
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && audioCtx && audioCtx.state !== 'running') {
      try { audioCtx.resume().catch(function () {}); } catch (_) {}
    }
  });

  // -----------------------------------------------------------------------
  // STATE
  // -----------------------------------------------------------------------
  let activeDeck = deckA;
  let standbyDeck = deckB;

  let currentTrackIndex = 0; // 0 = КИНО — Камчатка
  let targetTrackIndex = 0;
  let playingState = false;
  let userStartedMusic = false;
  let userManuallyPaused = false;
  let pausedByFullMute = false;
  let autoChapterSync = true;
  let hasDroppedNeedle = false;
  let transitionToken = 0;

  let isCrossfading = false;
  let fadeRaf = null;
  let crossfadeOutgoing = null;
  let crossfadeIncoming = null;
  let crossfadeOutGain = 0;
  let crossfadeInGain = 1;

  // Zone-based automatic volume ducking / full-mute state
  let activeZoneNames = [];
  let inSfxZone = false;
  let inFullMuteZone = false;
  let zoneVolume = 1.0;
  let lastZoneTargetVol = 1.0;
  let zoneRaf = null;
  let fullMutePauseTimer = null;

  let tempDuckFactor = 1.0;
  let tempDuckRaf = null;
  let tempDuckRestoreTimer = null;

  let noteTimer = null;
  let progressRaf = null;
  let fanfareTimers = [];

  // -----------------------------------------------------------------------
  // STUDIO SFX ENGINE (WEB AUDIO BUFFER BOOST + HTMLAUDIO FALLBACK)
  // -----------------------------------------------------------------------
  const SFX_CONFIG = {
    'trumpet-1':      { file: 'sfx/trumpet-1.mp3',      maxMs: 1700, boost: 2.6 },
    'trumpet-2':      { file: 'sfx/trumpet-2.mp3',      maxMs: 1700, boost: 2.6 },
    'trumpet-3':      { file: 'sfx/trumpet-3.mp3',      maxMs: 1700, boost: 2.6 },
    'trumpet-4':      { file: 'sfx/trumpet-4.mp3',      maxMs: 2000, boost: 2.8 },
    'piano-1':        { file: 'sfx/piano-1.mp3',        maxMs: 2200, boost: 3.0 },
    'piano-2':        { file: 'sfx/piano-2.mp3',        maxMs: 2200, boost: 3.0 },
    'piano-3':        { file: 'sfx/piano-3.mp3',        maxMs: 2200, boost: 3.0 },
    'piano-f':        { file: 'sfx/piano-f.mp3',        maxMs: 2200, boost: 3.0 },
    'piano-4':        { file: 'sfx/piano-4.mp3',        maxMs: 2200, boost: 3.0 },
    'piano-5':        { file: 'sfx/piano-5.mp3',        maxMs: 2200, boost: 3.0 },
    'piano-b':        { file: 'sfx/piano-b.mp3',        maxMs: 2200, boost: 3.0 },
    'piano-6':        { file: 'sfx/piano-6.mp3',        maxMs: 2400, boost: 3.0 },
    'anapa-splash':   { file: 'sfx/anapa-splash.mp3',   maxMs: 2800, boost: 2.8 },
    'skillet-sizzle': { file: 'sfx/skillet-sizzle.mp3', maxMs: 3200, boost: 2.5 },
    'vinyl-drop':     { file: 'sfx/vinyl-drop.mp3',     maxMs: 1800, boost: 2.2 },
    'wardrobe-creak': { file: 'sfx/wardrobe-creak.mp3', maxMs: 1900, boost: 3.0 },
    'stamp-thump':    { file: 'sfx/stamp-thump.mp3',    maxMs: 1200, boost: 3.2 },
    'ticket-punch':   { file: 'sfx/ticket-punch.mp3',   maxMs: 1100, boost: 3.0 },
    'curtain-swoosh': { file: 'sfx/curtain-swoosh.mp3', maxMs: 1700, boost: 3.0 },
    'potato-peel':    { file: 'sfx/potato-peel.mp3',    maxMs: 460,  boost: 2.8 },
    'wipers-sweep':   { file: 'sfx/wipers-sweep.mp3',   maxMs: 1200, boost: 3.2 },
    'card-flick':     { file: 'sfx/card-flick.mp3',     maxMs: 800,  boost: 2.6 },
    'envelope-open':  { file: 'sfx/envelope-open.mp3',  maxMs: 1500, boost: 2.8 },
    'rain-car':       { file: 'sfx/rain-car.mp3',       maxMs: 3400, boost: 2.2 },
    'zags-question':  { file: 'sfx/zags-question.wav',  maxMs: 8500, boost: 3.4 },
    'zags-march':     { file: 'sfx/zags-march.mp3',     maxMs: 14000, boost: 1.6 }
  };

  // Decoded Web Audio buffer cache + active playing nodes (so stopSfx works on Web Audio too!)
  const sfxBufferCache = new Map();
  const sfxBufferPromises = new Map();
  const activeBufferNodes = new Map(); // name -> Set<{ src, gain, timer }>

  function loadSfxBuffer(name) {
    if (!CAN_FETCH_AUDIO) return Promise.resolve(null);
    if (sfxBufferCache.has(name)) return Promise.resolve(sfxBufferCache.get(name));
    if (sfxBufferPromises.has(name)) return sfxBufferPromises.get(name);

    const cfg = SFX_CONFIG[name] || { file: `sfx/${name}.mp3` };
    const ctx = ensureAudioContext();
    if (!ctx) return Promise.resolve(null);

    const p = fetch(cfg.file)
      .then(function (r) {
        if (!r.ok) throw new Error('SFX HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (ab) {
        return new Promise(function (resolve, reject) {
          const dec = ctx.decodeAudioData(ab, resolve, reject);
          if (dec && typeof dec.then === 'function') dec.then(resolve).catch(reject);
        });
      })
      .then(function (audioBuf) {
        sfxBufferCache.set(name, audioBuf);
        return audioBuf;
      })
      .catch(function () {
        sfxBufferPromises.delete(name);
        return null;
      });

    sfxBufferPromises.set(name, p);
    return p;
  }

  let preloadedPriority = false;
  function preloadPrioritySfxBuffers() {
    if (preloadedPriority || !CAN_FETCH_AUDIO) return;
    preloadedPriority = true;
    // Preload critical interactive & scroll-triggered audio early so mobile playback has 0 latency
    const priority = [
      'zags-question', 'stamp-thump', 'zags-march',
      'trumpet-1', 'trumpet-2', 'trumpet-3', 'trumpet-4',
      'piano-1', 'piano-2', 'piano-3', 'piano-f', 'piano-4', 'piano-5', 'piano-b', 'piano-6',
      'anapa-splash', 'wardrobe-creak', 'card-flick', 'ticket-punch', 'wipers-sweep', 'curtain-swoosh'
    ];
    priority.forEach(function (name, i) {
      setTimeout(function () { loadSfxBuffer(name); }, i * 70);
    });
  }

  // Fallback HTMLAudio pool (used on file:// or before buffer decode completes)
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

  function stopHtmlSfxSlot(slot) {
    if (!slot) return;
    clearTimeout(slot.fadeTimer);
    cancelAnimationFrame(slot.fadeRaf);
    slot.fadeTimer = null;
    slot.fadeRaf = null;
  }

  function playViaHtmlAudio(name, vol, opts) {
    try {
      const pool = getSfxPool(name);
      let chosen = null;
      for (let i = 0; i < pool.nodes.length; i++) {
        if (pool.nodes[i].audio.paused || pool.nodes[i].audio.ended) {
          chosen = pool.nodes[i];
          break;
        }
      }
      if (!chosen) {
        chosen = pool.nodes[pool.cursor % pool.nodes.length];
        pool.cursor = (pool.cursor + 1) % pool.nodes.length;
      }
      stopHtmlSfxSlot(chosen);
      const a = chosen.audio;
      const startAt = opts && typeof opts.startAt === 'number' ? opts.startAt : 0;
      const maxMs = opts && typeof opts.maxMs === 'number' ? opts.maxMs : pool.maxMs;
      try { a.currentTime = startAt; } catch (_) {}
      a.volume = clamp01(vol);
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});

      if (maxMs > 0) {
        const fadeLen = Math.min(260, Math.round(maxMs * 0.35));
        const holdMs = Math.max(40, maxMs - fadeLen);
        chosen.fadeTimer = setTimeout(function () {
          const t0 = performance.now();
          const v0 = a.volume;
          function fadeStep(now) {
            const pr = Math.min(1, (now - t0) / fadeLen);
            try { a.volume = clamp01(v0 * (1 - pr)); } catch (_) {}
            if (pr < 1 && !a.paused) {
              chosen.fadeRaf = requestAnimationFrame(fadeStep);
            } else {
              try { a.pause(); a.currentTime = 0; } catch (_) {}
            }
          }
          chosen.fadeRaf = requestAnimationFrame(fadeStep);
        }, holdMs);
      }
    } catch (_) {}
  }

  function startDecodedBuffer(name, audioBuf, vol, opts) {
    const ctx = ensureAudioContext();
    if (!ctx || !audioBuf) return false;
    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      const cfg = SFX_CONFIG[name] || { maxMs: 2400, boost: 2.4 };
      const boost = cfg.boost || 2.4;
      const startAt = opts && typeof opts.startAt === 'number' ? Math.min(opts.startAt, Math.max(0, audioBuf.duration - 0.1)) : 0;
      const maxMs = opts && typeof opts.maxMs === 'number' ? opts.maxMs : (cfg.maxMs || 2400);
      const playSec = Math.min(audioBuf.duration - startAt, maxMs / 1000);
      if (playSec <= 0.02) return false;

      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      const gain = ctx.createGain();
      const targetGain = Math.max(0.05, vol * boost);
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(targetGain, now);

      const fadeSec = Math.min(0.28, playSec * 0.25);
      if (playSec > fadeSec + 0.05) {
        gain.gain.setValueAtTime(targetGain, now + playSec - fadeSec);
        gain.gain.linearRampToValueAtTime(0.0001, now + playSec);
      }

      src.connect(gain);
      gain.connect(sfxCompressor || ctx.destination);

      let set = activeBufferNodes.get(name);
      if (!set) {
        set = new Set();
        activeBufferNodes.set(name, set);
      }
      const handle = { src: src, gain: gain };
      set.add(handle);
      src.onended = function () {
        set.delete(handle);
      };

      src.start(now, startAt, playSec + 0.04);
      return true;
    } catch (_) {
      return false;
    }
  }

  function playSfx(name, volume, opts) {
    if (!name) return;
    const vol = volume === undefined ? 0.92 : clamp01(volume);
    if (CAN_FETCH_AUDIO) {
      const cached = sfxBufferCache.get(name);
      if (cached) {
        if (startDecodedBuffer(name, cached, vol, opts)) return;
      } else {
        // Fetch & decode asynchronously, and play immediately once decoded!
        loadSfxBuffer(name).then(function (buf) {
          if (buf) {
            startDecodedBuffer(name, buf, vol, opts);
          } else {
            playViaHtmlAudio(name, vol, opts);
          }
        });
        return;
      }
    }
    playViaHtmlAudio(name, vol, opts);
  }

  function stopSfx(name, fadeMs) {
    const durSec = (fadeMs === undefined ? 320 : fadeMs) / 1000;
    const set = activeBufferNodes.get(name);
    if (set && audioCtx) {
      const now = audioCtx.currentTime;
      set.forEach(function (h) {
        try {
          h.gain.gain.cancelScheduledValues(now);
          h.gain.gain.setValueAtTime(Math.max(0.0001, h.gain.gain.value), now);
          if (durSec > 0.02) {
            h.gain.gain.linearRampToValueAtTime(0.0001, now + durSec);
            h.src.stop(now + durSec + 0.03);
          } else {
            h.src.stop(now);
          }
        } catch (_) {}
      });
      set.clear();
    }

    const pool = sfxPools.get(name);
    if (pool) {
      const dur = fadeMs === undefined ? 320 : fadeMs;
      pool.nodes.forEach(function (slot) {
        stopHtmlSfxSlot(slot);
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
  }

  function playNeedleDropOnce() {
    if (hasDroppedNeedle) return;
    hasDroppedNeedle = true;
    playSfx('vinyl-drop', 0.82);
  }

  // -----------------------------------------------------------------------
  // MASTER VOLUME BLENDING (WEB AUDIO GAINNODE + HTMLAUDIO MIRROR)
  // -----------------------------------------------------------------------
  function getMasterVolume() {
    return clamp01(zoneVolume * tempDuckFactor * MUSIC_BASE_GAIN);
  }

  function setDeckVolume(deck, linearVol) {
    if (!deck) return;
    const v = clamp01(linearVol);
    if (webAudioDecksWired && audioCtx) {
      const gNode = deck === deckA ? deckAGain : deckBGain;
      if (gNode) {
        try {
          gNode.gain.setTargetAtTime(v, audioCtx.currentTime, 0.02);
        } catch (_) {
          gNode.gain.value = v;
        }
      }
      // Keep HTML element at 1.0 when Web Audio Gain controls it
      try { deck.volume = 1.0; } catch (_) {}
    } else {
      try { deck.volume = v; } catch (_) {}
    }
  }

  function applyMasterVolume() {
    const master = getMasterVolume();
    if (isCrossfading && crossfadeOutgoing && crossfadeIncoming) {
      setDeckVolume(crossfadeOutgoing, crossfadeOutGain * master);
      setDeckVolume(crossfadeIncoming, crossfadeInGain * master);
    } else {
      if (activeDeck) setDeckVolume(activeDeck, master);
      if (standbyDeck) setDeckVolume(standbyDeck, 0);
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
    animateTempDuck(0.14, 240);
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
    if (!footAuto || !playingState || pausedByFullMute) return;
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
    if (pausedByFullMute) {
      miniSub.textContent = 'Тишина для церемонии';
      return;
    }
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
      progressFill.style.width = `${(clamp01(cur / dur) * 100).toFixed(2)}%`;
    } else {
      progressFill.style.width = '0%';
    }
  }

  function startProgressLoop() {
    cancelAnimationFrame(progressRaf);
    function tick() {
      updateProgressBar();
      if (playingState && !pausedByFullMute) {
        progressRaf = requestAnimationFrame(tick);
      }
    }
    if (playingState && !pausedByFullMute) {
      progressRaf = requestAnimationFrame(tick);
    }
  }

  function updatePlayerUI(playing) {
    playingState = Boolean(playing);
    const visuallyActive = playingState && !pausedByFullMute;

    if (vinylDisc) vinylDisc.classList.toggle('spinning', visuallyActive);
    if (miniVinyl) miniVinyl.classList.toggle('spinning', visuallyActive);
    if (cinemaPlayer) cinemaPlayer.classList.toggle('is-playing', visuallyActive);
    if (tonearm) tonearm.classList.toggle('engaged', visuallyActive);
    if (footAuto) footAuto.classList.toggle('is-tapping', visuallyActive);
    if (miniPlayBtn) miniPlayBtn.innerHTML = visuallyActive ? ICONS.pause : ICONS.play;

    const tr = DATA.TRACKS[currentTrackIndex] || DATA.TRACKS[0];
    const beatMs = Math.round(60000 / (tr.bpm || 110));
    document.documentElement.style.setProperty('--beat-ms', `${beatMs}ms`);

    if (vinylCore) vinylCore.style.background = tr.color;
    if (miniVinyl) miniVinyl.style.setProperty('--vinyl-color', tr.color);
    if (miniTitle) miniTitle.textContent = `${tr.artist} — ${tr.title}`;
    updateMiniSub();
    syncJukeboxUI();

    clearInterval(noteTimer);
    if (visuallyActive) {
      noteTimer = setInterval(spawnBeatNote, beatMs);
      if (vinylStatus) {
        vinylStatus.textContent = 'Пластинка крутится — листай вниз, музыка сама плавно сменится в следующей главе';
      }
      startProgressLoop();
    } else {
      cancelAnimationFrame(progressRaf);
      if (vinylStatus && userStartedMusic && !pausedByFullMute) {
        vinylStatus.textContent = 'Пауза — нажми на пластинку, чтобы продолжить звучание';
      }
    }
  }

  // -----------------------------------------------------------------------
  // DUAL-DECK 1.5s SMOOTH CROSSFADE ENGINE
  // -----------------------------------------------------------------------
  function crossfadeToIndex(index, isManual) {
    const manual = Boolean(isManual);
    if (index < 0 || index >= DATA.TRACKS.length) return;
    if (!deckA || !deckB) return;

    ensureAudioContext();

    if (manual) {
      userStartedMusic = true;
      userManuallyPaused = false;
      pausedByFullMute = false;
      playNeedleDropOnce();
    }
    if (!userStartedMusic || userManuallyPaused) return;

    const tr = DATA.TRACKS[index];
    if (!tr) return;

    // If we're currently inside a full-mute zone (ZAGS), remember the track but stay silent!
    if (inFullMuteZone && !manual) {
      currentTrackIndex = index;
      targetTrackIndex = index;
      if (activeDeck) {
        activeDeck.dataset.realTrack = '1';
        activeDeck.src = encodeURI(tr.src);
        activeDeck.pause();
      }
      pausedByFullMute = true;
      updatePlayerUI(true);
      return;
    }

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
    incoming.dataset.realTrack = '1';
    incoming.muted = false;
    incoming.src = encodeURI(tr.src);
    incoming.loop = true;
    try { incoming.currentTime = 0; } catch (_) {}

    const masterNow = getMasterVolume();
    setDeckVolume(incoming, wasOutgoingPlaying ? 0.001 : masterNow);

    const playPromise = incoming.play();
    const onStarted = function () {
      if (token !== transitionToken) {
        incoming.pause();
        return;
      }

      currentTrackIndex = index;
      activeDeck = incoming;
      standbyDeck = outgoing;
      pausedByFullMute = false;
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

      const duration = 1500;
      const t0 = performance.now();

      function step(now) {
        if (token !== transitionToken) return;
        const p = Math.min(1, (now - t0) / duration);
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

      // Mobile fallback: if crossfading to standbyDeck was blocked during scroll,
      // swap src directly onto the already-blessed activeDeck instead of killing playback!
      if (!manual && outgoing && wasOutgoingPlaying) {
        try {
          outgoing.muted = false;
          outgoing.src = encodeURI(tr.src);
          outgoing.loop = true;
          setDeckVolume(outgoing, getMasterVolume());
          const retry = outgoing.play();
          if (retry && typeof retry.then === 'function') {
            retry.then(function () {
              currentTrackIndex = index;
              activeDeck = outgoing;
              standbyDeck = incoming;
              updatePlayerUI(true);
            }).catch(function () {});
            return;
          }
        } catch (_) {}
      }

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
    if (!trackId || !userStartedMusic || userManuallyPaused) return;
    autoChapterSync = true;
    const idx = DATA.TRACKS.findIndex(function (t) { return t.id === trackId; });
    if (idx === -1) return;
    if (idx === currentTrackIndex && playingState) return;
    if (isCrossfading && idx === targetTrackIndex) return;
    crossfadeToIndex(idx, false);
  }

  function togglePlay() {
    ensureAudioContext();
    userStartedMusic = true;
    if (playingState && !pausedByFullMute && activeDeck && !activeDeck.paused) {
      userManuallyPaused = true;
      transitionToken++;
      cancelAnimationFrame(fadeRaf);
      isCrossfading = false;
      crossfadeOutgoing = null;
      crossfadeIncoming = null;
      if (deckA) deckA.pause();
      if (deckB) deckB.pause();
      updatePlayerUI(false);
    } else {
      userManuallyPaused = false;
      pausedByFullMute = false;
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
  // DETERMINISTIC VIEWPORT SFX-ZONE DETECTOR (WORKS ON EVERY PHONE HEIGHT)
  // -----------------------------------------------------------------------
  let sfxZoneElements = [];
  let zoneCheckRaf = null;

  function evaluateSfxZonesByScroll() {
    zoneCheckRaf = null;
    if (!sfxZoneElements.length) {
      sfxZoneElements = Array.from(document.querySelectorAll('[data-sfx-zone]'));
    }
    const vh = window.innerHeight || document.documentElement.clientHeight || 740;
    const bandTop = vh * 0.22;
    const bandBot = vh * 0.78;

    const matched = [];
    for (let i = 0; i < sfxZoneElements.length; i++) {
      const el = sfxZoneElements[i];
      const rect = el.getBoundingClientRect();
      if (rect.height < 20) continue;
      // Element overlaps the central 22%..78% band of the viewport
      if (rect.top < bandBot && rect.bottom > bandTop) {
        matched.push(el);
      }
    }

    const names = matched.map(function (el) { return el.dataset.sfxZone || ''; });
    const needsFullMute = matched.some(function (el) { return el.dataset.sfxMute === 'full'; });
    const nowInZone = matched.length > 0;
    const targetVol = !nowInZone ? 1.0 : (needsFullMute ? 0.0 : 0.10);

    const namesChanged = names.join(',') !== activeZoneNames.join(',');
    activeZoneNames = names;
    inSfxZone = nowInZone;
    inFullMuteZone = needsFullMute;

    if (Math.abs(targetVol - lastZoneTargetVol) > 0.005) {
      lastZoneTargetVol = targetVol;
      clearTimeout(fullMutePauseTimer);

      if (needsFullMute) {
        // Cancel any active crossfade + smooth fade to 0 + GUARANTEED hard mute & pause (100% silent on iOS & Android!)
        transitionToken++;
        cancelAnimationFrame(fadeRaf);
        isCrossfading = false;
        crossfadeOutgoing = null;
        crossfadeIncoming = null;
        animateZoneVolume(0.0, 420);
        if (playingState && !userManuallyPaused) {
          fullMutePauseTimer = setTimeout(function () {
            if (!inFullMuteZone) return;
            pausedByFullMute = true;
            if (deckA) { deckA.muted = true; if (!deckA.paused) deckA.pause(); }
            if (deckB) { deckB.muted = true; if (!deckB.paused) deckB.pause(); }
            updatePlayerUI(true);
          }, 440);
        }
      } else {
        // Leaving ZAGS (or leaving any SFX zone): unmute & resume paused music smoothly!
        if (deckA) deckA.muted = false;
        if (deckB) deckB.muted = false;
        if (pausedByFullMute && userStartedMusic && !userManuallyPaused && activeDeck) {
          pausedByFullMute = false;
          zoneVolume = 0.001;
          applyMasterVolume();
          if (!activeDeck.src && DATA.TRACKS[currentTrackIndex]) {
            activeDeck.src = encodeURI(DATA.TRACKS[currentTrackIndex].src);
          }
          const p = activeDeck.play();
          if (p && typeof p.then === 'function') {
            p.then(function () {
              pendingResumeAfterMute = false;
              updatePlayerUI(true);
            }).catch(function () {
              pendingResumeAfterMute = true;
            });
          } else {
            updatePlayerUI(true);
          }
        }
        animateZoneVolume(targetVol, targetVol > 0.5 ? 900 : 550);
      }
      updateMiniSub();
    }

    if (namesChanged) {
      try {
        window.dispatchEvent(new CustomEvent('sfxzonechange', {
          detail: { zones: names, fullMute: needsFullMute }
        }));
      } catch (_) {}
    }
  }

  function scheduleZoneCheck() {
    if (zoneCheckRaf === null) {
      zoneCheckRaf = requestAnimationFrame(evaluateSfxZonesByScroll);
    }
  }

  window.addEventListener('scroll', scheduleZoneCheck, { passive: true });
  window.addEventListener('resize', scheduleZoneCheck, { passive: true });

  // -----------------------------------------------------------------------
  // BIND AUDIO DECKS & PLAYER CONTROLS (SEAMLESS LOOP ON EVERY PAGE)
  // -----------------------------------------------------------------------
  [deckA, deckB].forEach(function (deck) {
    if (!deck) return;
    deck.loop = true;
    deck.setAttribute('playsinline', '');
    deck.addEventListener('ended', function () {
      if (deck === activeDeck && playingState && !pausedByFullMute && !userManuallyPaused) {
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
      try { activeDeck.currentTime = ratio * activeDeck.duration; } catch (_) {}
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
      unlockAudioOnGesture();
      autoChapterSync = true;
      crossfadeToIndex(0, true); // КИНО — Камчатка
      const ch1 = document.getElementById('chapter-1');
      if (ch1) ch1.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (DATA.TRACKS[0]) {
    if (vinylCore) vinylCore.style.background = DATA.TRACKS[0].color;
    if (miniVinyl) miniVinyl.style.setProperty('--vinyl-color', DATA.TRACKS[0].color);
  }

  // Initial check after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', evaluateSfxZonesByScroll);
  } else {
    evaluateSfxZonesByScroll();
  }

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
