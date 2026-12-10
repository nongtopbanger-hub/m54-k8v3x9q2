/**
 * =========================================================================
 *  INTERACTIVES & STORYTELLING ASSEMBLY — 54 ГОДА МИХАИЛА
 *  — Smart photo loader (.jpg / .JPG / .png / .PNG fallback)
 *  — Scoped Lightbox (strictly isolated per chapter / album page)
 *  — Mounts all 5 Pinned Reels via window.CINEMA_MOTION.registerPinReel
 *  — Real studio MP3 SFX (FluidR3_GM + CC0 foley + Yaroslavl ZAGS voice/march)
 *  — Zero external HTTP requests · Zero Unicode emojis
 * =========================================================================
 */

(function () {
  'use strict';

  function init() {
    const DATA = window.MUSEUM_DATA;
    if (!DATA) return;

    const AUDIO = window.CINEMA_AUDIO || {
      crossfadeToIndex: function () {},
      crossfadeById: function () {},
      setAutoChapterSync: function () {},
      playSfx: function () {},
      playFanfare: function () {},
      syncJukeboxUI: function () {}
    };

    const MOTION = window.CINEMA_MOTION || {};

    function launchConfetti(count) {
      if (MOTION && typeof MOTION.launchConfetti === 'function') {
        MOTION.launchConfetti(count);
      }
    }

    function playSfx(name, volume, opts) {
      if (AUDIO && typeof AUDIO.playSfx === 'function') {
        AUDIO.playSfx(name, volume, opts);
      }
    }

    const ICONS = {
      play: '<svg class="svg-ico" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
      note: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
      down: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
      craft: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
      chef: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z"/><line x1="6" y1="17" x2="18" y2="17"/></svg>',
      sneaker: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3l2.4 5.2L20 9.1l-4 4 .9 5.6L12 16l-4.9 2.7.9-5.6-4-4 5.6-.9L12 3z"/></svg>',
      sunrise: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2v4M4.93 10.93l2.83 2.83M2 18h20M16.24 13.76l2.83-2.83M8 18a4 4 0 0 1 8 0"/></svg>',
      chat: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
    };

    // ---------------------------------------------------------------------
    // 1. SMART PHOTO LOADER
    // ---------------------------------------------------------------------
    function attachSmartPhoto(imgEl, photoId) {
      if (!imgEl) return;
      if (imgEl.getAttribute('src') && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.dataset.photoId === String(photoId)) {
        return;
      }
      imgEl.dataset.photoId = String(photoId);
      const candidates = DATA.getPhotoCandidates(photoId);
      let idx = 0;
      function tryNext() {
        if (idx >= candidates.length) {
          imgEl.onerror = null;
          return;
        }
        imgEl.src = candidates[idx++];
      }
      imgEl.onerror = tryNext;
      tryNext();
    }

    // ---------------------------------------------------------------------
    // 2. SCOPED LIGHTBOX (STRICTLY ISOLATED PER CHAPTER / GROUP)
    // ---------------------------------------------------------------------
    const SCOPED = Object.create(null);
    const lb = document.getElementById('lightbox');
    const lbImg = document.getElementById('lb-img');
    const lbTitle = document.getElementById('lb-title');
    const lbDesc = document.getElementById('lb-desc');
    const lbCounter = document.getElementById('lb-counter');
    const lbClose = document.getElementById('lb-close');
    const lbPrev = document.getElementById('lb-prev');
    const lbNext = document.getElementById('lb-next');

    let activeScope = [];
    let activeLbIdx = 0;

    function registerScope(scopeKey, photoList) {
      if (!scopeKey || !Array.isArray(photoList)) return;
      SCOPED[scopeKey] = photoList;
    }

    function renderLightbox() {
      const p = activeScope[activeLbIdx];
      if (!p) return;
      if (p.customSrc) {
        lbImg.onerror = null;
        lbImg.src = p.customSrc;
      } else {
        lbImg.dataset.photoId = '';
        attachSmartPhoto(lbImg, p.id);
      }
      if (lbImg) lbImg.alt = p.title || p.caption || 'Фотография';
      if (lbCounter) {
        const cur = String(activeLbIdx + 1).padStart(2, '0');
        const tot = String(activeScope.length).padStart(2, '0');
        lbCounter.textContent = `${cur} / ${tot}`;
      }
      if (lbTitle) lbTitle.textContent = p.title || '';
      if (lbDesc) lbDesc.textContent = p.caption || '';
    }

    function openScopedLightbox(scopeKey, photoId) {
      const list = SCOPED[scopeKey];
      if (!list || !list.length || !lb) return;
      activeScope = list;
      const foundIdx = list.findIndex(function (item) { return item.id === photoId; });
      activeLbIdx = foundIdx >= 0 ? foundIdx : 0;
      renderLightbox();
      lb.classList.add('open');
      document.body.style.overflow = 'hidden';
    }

    function shiftLightbox(delta) {
      if (!activeScope.length || activeScope.length <= 1) return;
      activeLbIdx = (activeLbIdx + delta + activeScope.length) % activeScope.length;
      renderLightbox();
    }

    function closeLightbox() {
      if (!lb) return;
      lb.classList.remove('open');
      document.body.style.overflow = '';
    }

    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lbPrev) lbPrev.addEventListener('click', function () { shiftLightbox(-1); });
    if (lbNext) lbNext.addEventListener('click', function () { shiftLightbox(1); });
    if (lb) {
      lb.addEventListener('click', function (e) {
        if (e.target === lb) closeLightbox();
      });

      let touchStartX = 0;
      let touchStartY = 0;
      lb.addEventListener('touchstart', function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
      }, { passive: true });

      lb.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
          shiftLightbox(dx > 0 ? -1 : 1);
        }
      }, { passive: true });
    }

    document.addEventListener('keydown', function (e) {
      if (!lb || !lb.classList.contains('open')) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        shiftLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        shiftLightbox(1);
      }
    });

    // ---------------------------------------------------------------------
    // 3. PINNED REEL SLIDE BUILDERS & MOUNTING ALL 5 REELS
    // ---------------------------------------------------------------------
    function makeTitleSlide(opts) {
      const trIdx = DATA.TRACKS.findIndex(function (t) { return t.id === opts.trackId; });
      const tr = trIdx >= 0 ? DATA.TRACKS[trIdx] : null;
      const div = document.createElement('div');
      div.className = 'pin-slide';
      div.innerHTML = `
        <div class="slide-title-card">
          <div class="slide-title-card__num">${opts.roman}</div>
          <span class="scene-kicker">${opts.kicker}</span>
          <h2 class="slide-title-card__h">${opts.title}</h2>
          <p class="slide-title-card__lead">${opts.lead}</p>
          ${tr ? `
            <div class="slide-song-inline">
              <button type="button" class="slide-song-inline__btn" aria-label="Включить ${tr.artist} — ${tr.title}">${ICONS.play}</button>
              <div style="min-width:0;">
                <div style="font-size:0.84rem; font-weight:600; letter-spacing:0.03em; color:var(--ink-light);">${tr.artist} — ${tr.title}</div>
                ${tr.lizaNote ? `<blockquote class="liza-quote">«${tr.lizaNote}»<span class="liza-quote__author">— Лиза</span></blockquote>` : ''}
              </div>
            </div>
          ` : ''}
          <div class="scroll-cue">${ICONS.down}<span>Листай вниз или касайся краёв кадра</span></div>
        </div>
      `;

      if (tr) {
        const playBtn = div.querySelector('.slide-song-inline__btn');
        if (playBtn) {
          playBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            AUDIO.setAutoChapterSync(true);
            AUDIO.crossfadeToIndex(trIdx, true);
          });
        }
      }
      return div;
    }

    function makeSinglePhotoSlide(photo, scopeKey) {
      const div = document.createElement('div');
      div.className = 'pin-slide';

      const wrap = document.createElement('div');
      wrap.className = 'slide-photo-wrap';

      const frame = document.createElement('div');
      frame.className = 'slide-photo-frame';

      const img = document.createElement('img');
      img.className = 'slide-photo-img';
      img.loading = 'lazy';
      img.alt = photo.title || photo.caption || 'Фотография';
      attachSmartPhoto(img, photo.id);
      img.addEventListener('click', function (e) {
        e.stopPropagation();
        openScopedLightbox(scopeKey, photo.id);
      });
      frame.appendChild(img);

      const cap = document.createElement('div');
      cap.className = 'slide-caption-block';
      cap.innerHTML = `
        ${photo.title ? `<h3 class="slide-caption-title">${photo.title}</h3>` : ''}
        ${photo.caption ? `<p class="slide-caption-text">${photo.caption}</p>` : ''}
      `;

      if (photo.memoryHook) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hook-inline-btn';
        btn.innerHTML = `${ICONS.chat}<span>Вопрос к папе — нажми</span>`;

        const ans = document.createElement('div');
        ans.className = 'hook-inline-ans';
        ans.textContent = photo.memoryHook;

        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          ans.classList.toggle('open');
        });
        cap.append(btn, ans);
      }

      wrap.append(frame, cap);
      div.appendChild(wrap);
      return div;
    }

    function makePairSlide(photos, title, caption, scopeKey) {
      const div = document.createElement('div');
      div.className = 'pin-slide';

      const wrap = document.createElement('div');
      wrap.className = 'slide-photo-wrap';

      const pair = document.createElement('div');
      pair.className = 'slide-photo-pair';

      photos.forEach(function (p) {
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = p.caption || title || 'Фотография';
        attachSmartPhoto(img, p.id);
        img.addEventListener('click', function (e) {
          e.stopPropagation();
          openScopedLightbox(scopeKey, p.id);
        });
        pair.appendChild(img);
      });

      const cap = document.createElement('div');
      cap.className = 'slide-caption-block';
      cap.innerHTML = `
        ${title ? `<h3 class="slide-caption-title">${title}</h3>` : ''}
        ${caption ? `<p class="slide-caption-text">${caption}</p>` : ''}
      `;

      wrap.append(pair, cap);
      div.appendChild(wrap);
      return div;
    }

    function makeMosaicSlide(photos, title, caption, scopeKey, extraClass) {
      const div = document.createElement('div');
      div.className = 'pin-slide';

      const wrap = document.createElement('div');
      wrap.className = 'slide-photo-wrap';

      const grid = document.createElement('div');
      grid.className = 'slide-mosaic-grid' + (extraClass ? ` ${extraClass}` : '');

      photos.forEach(function (p) {
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = p.caption || title || 'Фотография';
        attachSmartPhoto(img, p.id);
        img.addEventListener('click', function (e) {
          e.stopPropagation();
          openScopedLightbox(scopeKey, p.id);
        });
        grid.appendChild(img);
      });

      const cap = document.createElement('div');
      cap.className = 'slide-caption-block';
      cap.innerHTML = `
        ${title ? `<h3 class="slide-caption-title">${title}</h3>` : ''}
        ${caption ? `<p class="slide-caption-text">${caption}</p>` : ''}
      `;

      wrap.append(grid, cap);
      div.appendChild(wrap);
      return div;
    }

    function mountReel(trackId, slidesId, counterId, dotsId, slides) {
      if (MOTION && typeof MOTION.registerPinReel === 'function') {
        MOTION.registerPinReel({
          trackId: trackId,
          slidesId: slidesId,
          counterId: counterId,
          dotsId: dotsId,
          slides: slides
        });
      } else {
        const slidesWrap = document.getElementById(slidesId);
        if (slidesWrap) {
          slides.forEach(function (el) { slidesWrap.appendChild(el); });
        }
      }
    }

    // Hero portrait (photo 2.PNG — opens in ch2 scope)
    const heroPortrait = document.getElementById('hero-portrait');
    if (heroPortrait) {
      heroPortrait.dataset.photoId = '2';
      attachSmartPhoto(heroPortrait, 2);
      heroPortrait.addEventListener('click', function () {
        openScopedLightbox('ch2', 2);
      });
    }

    // REEL 1 — Детское время (Title + 8 photos)
    registerScope('ch1', DATA.CHAPTER_1_PHOTOS);
    mountReel('pin-ch1', 'slides-ch1', 'counter-ch1', 'dots-ch1', [
      makeTitleSlide({
        roman: 'I',
        kicker: 'Глава первая',
        title: 'Детское время',
        lead: 'В Ярославле рос смышлёный отличник и душа двора. Даже про непростой быт в коммуналке с тараканами он рассказывает так легко и с юмором, что невольно улыбаешься',
        trackId: 'kamchatka'
      }),
      ...DATA.CHAPTER_1_PHOTOS.map(function (p) {
        return makeSinglePhotoSlide(p, 'ch1');
      })
    ]);

    // REEL 2 — Дороги юности (Title + 6 photos; 57 & 58 ONLY in Train interactive)
    registerScope('ch2', DATA.CHAPTER_2_PHOTOS);
    mountReel('pin-ch2', 'slides-ch2', 'counter-ch2', 'dots-ch2', [
      makeTitleSlide({
        roman: 'II',
        kicker: 'Глава вторая',
        title: 'Дороги юности',
        lead: 'Время, когда в кармане билет, за окном мелькают новые города и южное море, а впереди — целая жизнь, полная открытий и мужской закалки',
        trackId: 'nazare'
      }),
      ...DATA.CHAPTER_2_PHOTOS.map(function (p) {
        return makeSinglePhotoSlide(p, 'ch2');
      })
    ]);

    // REEL 3 — Новое начало — большая семья (Title + 11 slides including new photo 81 = 12 total)
    const ch3Scope = [
      DATA.CHAPTER_3_MAIN[0], // 18
      DATA.CHAPTER_3_MAIN[1], // 4
      ...DATA.CHAPTER_3_NEWYEAR, // 16, 21
      DATA.CHAPTER_3_MAIN[2], // 17
      DATA.CHAPTER_3_MAIN[3], // 19
      DATA.CHAPTER_3_MAIN[4], // 20
      ...DATA.CHAPTER_3_ROMA, // 25, 23
      ...DATA.CHAPTER_3_LIZA // 24, 22, 81
    ];
    registerScope('ch3', ch3Scope);
    mountReel('pin-ch3', 'slides-ch3', 'counter-ch3', 'dots-ch3', [
      makeTitleSlide({
        roman: 'III',
        kicker: 'Глава третья',
        title: 'Новое начало — большая семья',
        lead: 'От первых общих праздников до рождения Ромы 31 декабря 1994 года и Лизы 17 августа 2005 года',
        trackId: 'angel'
      }),
      makeSinglePhotoSlide(DATA.CHAPTER_3_MAIN[0], 'ch3'), // 18
      makeSinglePhotoSlide(DATA.CHAPTER_3_MAIN[1], 'ch3'), // 4
      makePairSlide(
        DATA.CHAPTER_3_NEWYEAR,
        'Новый год 95/96 у Ольги Гарцевой',
        'Тёплая новогодняя ночь в кругу близких — пап, вспомни, какой шикарный парик был в тот вечер у мамы!',
        'ch3'
      ),
      makeSinglePhotoSlide(DATA.CHAPTER_3_MAIN[2], 'ch3'), // 17
      makeSinglePhotoSlide(DATA.CHAPTER_3_MAIN[3], 'ch3'), // 19
      makeSinglePhotoSlide(DATA.CHAPTER_3_MAIN[4], 'ch3'), // 20 (updated caption!)
      makeSinglePhotoSlide(DATA.CHAPTER_3_ROMA[0], 'ch3'), // 25 (Сынишка Рома + с мамой!)
      makeSinglePhotoSlide(DATA.CHAPTER_3_ROMA[1], 'ch3'), // 23
      makeSinglePhotoSlide(DATA.CHAPTER_3_LIZA[0], 'ch3'), // 24
      makeSinglePhotoSlide(DATA.CHAPTER_3_LIZA[1], 'ch3'), // 22
      makeSinglePhotoSlide(DATA.CHAPTER_3_LIZA[2], 'ch3')  // 81 (Новый год в кругу семьи!)
    ]);

    // REEL 4 — Дело рук (Title + 2 IP mosaics + 1 combined 10-photo repair mosaic + 4 crafts = 8 slides)
    registerScope('ch4-ip', DATA.CHAPTER_4_IP_GROUP);
    registerScope('ch4-repair', DATA.CHAPTER_4_REPAIR_GROUP);
    registerScope('ch4-crafts', DATA.CHAPTER_4_CRAFTS);
    mountReel('pin-ch4', 'slides-ch4', 'counter-ch4', 'dots-ch4', [
      makeTitleSlide({
        roman: 'IV',
        kicker: 'Глава четвёртая',
        title: 'Дело рук',
        lead: 'Человек, в чьих руках дерево становится мебелью, стены превращаются в уютный дом, а из обычных вещей рождается маленький шедевр',
        trackId: 'backinblack'
      }),
      makeMosaicSlide(
        DATA.CHAPTER_4_IP_GROUP.slice(0, 4), // 62, 63, 64, 66
        'Свой мебельный цех в Ярославле',
        'Годы собственного производства мебели: диваны, чертежи и маленькая Лиза в цеху, которая с важным видом пилит доску',
        'ch4-ip'
      ),
      makeMosaicSlide(
        DATA.CHAPTER_4_IP_GROUP.slice(4), // 67, 68, 69, 70
        'Команда цеха и Рома',
        'Дружная рабочая бригада вместе со старшим сыном Ромой — дело, которое он по-настоящему любил',
        'ch4-ip'
      ),
      makeMosaicSlide(
        DATA.CHAPTER_4_REPAIR_GROUP, // Все 10 фото ремонта (объединённые 4 и 5 слайды!)
        'Запечатлённые моменты как золотые руки в деле',
        'Домашний ремонт от комнаты Лизы и перепланировки комнаты Ромы до большой гостиной',
        'ch4-repair',
        'slide-mosaic-grid--ten'
      ),
      ...DATA.CHAPTER_4_CRAFTS.map(function (p) {
        return makeSinglePhotoSlide(p, 'ch4-crafts');
      })
    ]);

    // REEL 6 — Мишка в наши дни (12 slides!)
    registerScope('ch6-bears', DATA.CHAPTER_6_BEARS);
    registerScope('ch6-hobbies', DATA.CHAPTER_6_HOBBIES);
    registerScope('ch6-pets', DATA.CHAPTER_6_PETS);
    registerScope('ch6-vasilisa', DATA.CHAPTER_6_VASILISA);
    registerScope('ch6-family', DATA.CHAPTER_6_FAMILY);
    mountReel('pin-ch6', 'slides-ch6', 'counter-ch6', 'dots-ch6', [
      makeTitleSlide({
        roman: 'VI',
        kicker: 'Глава шестая',
        title: 'Мишка в наши дни',
        lead: 'Хоккей «Локомотива», рыбалка на рассвете, верные хвостатые, внучка Василиса и тёплые встречи всей нашей большой семьи',
        trackId: 'kiss'
      }),
      makeSinglePhotoSlide(DATA.CHAPTER_6_BEARS[0], 'ch6-bears'), // Slide 2: 52 «Найди здесь главного Мишку»
      makeSinglePhotoSlide(DATA.CHAPTER_6_BEARS[1], 'ch6-bears'), // Slide 3: 51
      makeMosaicSlide(
        DATA.CHAPTER_6_HOBBIES.slice(0, 4), // Slide 4: 38, 40, 47 + НОВАЯ 82! Без обрезки!
        'Рыбалка, велосипед и лес',
        'Тихое утро с удочкой, первый улов с Лизой, ветер на велосипеде и грибной привал',
        'ch6-hobbies',
        'slide-mosaic-grid--contain'
      ),
      makeMosaicSlide(
        DATA.CHAPTER_6_HOBBIES.slice(4), // Slide 5: 42, 43, 44 — БЕЗ заголовка!
        '',
        'Верный друг с молодости — Олечка',
        'ch6-hobbies'
      ),
      makeSinglePhotoSlide(DATA.CHAPTER_6_PETS[0], 'ch6-pets'), // Slide 6: 41 Мия — БЕЗ заголовка!
      makePairSlide(
        DATA.CHAPTER_6_PETS.slice(1), // Slide 7 (объединённые 7+8): Тяпа 65 & 61 — БЕЗ заголовка!
        '',
        'Любимая Тяпа — прогулки по утрам, храп из коридора и необычная шерсть на ушках и хвостике. Ты её очень любил',
        'ch6-pets'
      ),
      makeMosaicSlide(
        DATA.CHAPTER_6_VASILISA.slice(1), // Слайд 8: «Семейные праздники» — крупные фото 2x3!
        'Семейные праздники',
        'С 2020 года в доме стало ещё больше улыбок и тихого дедушкиного счастья',
        'ch6-vasilisa',
        'slide-mosaic-grid--six-large'
      ),
      makeSinglePhotoSlide(DATA.CHAPTER_6_VASILISA[0], 'ch6-vasilisa'), // Затем 34: «Всегда рад провести время с неугомонной внучкой»
      makeSinglePhotoSlide(DATA.CHAPTER_6_FAMILY[0], 'ch6-family'), // 29
      makeMosaicSlide(
        DATA.CHAPTER_6_FAMILY.slice(1, 8), // 28, 30, 39, 33, 37, 54, 55 — БЕЗ заголовка, 55 растянуто до правого края!
        '',
        'Столько лет плечом к плечу и тёплых встреч в кругу семьи',
        'ch6-family',
        'slide-mosaic-grid--stretch-last'
      ),
      makePairSlide(
        DATA.CHAPTER_6_FAMILY.slice(8), // 53, 56
        'Лиза и папа',
        'Одна музыкальная волна, наши вечера с песнями и общая любовь к выдумкам',
        'ch6-family'
      )
    ]);

    // ---------------------------------------------------------------------
    // 4. HIGH-CRAFT TACTILE INTERACTIVES WITH REAL STUDIO MP3 SFX
    // ---------------------------------------------------------------------

    // 4.1 ТРУБА «ТЕМБР»
    const trumpetCanvas = document.getElementById('trumpet-canvas');
    const trumpetGlow = document.getElementById('trumpet-glow');
    const trumpetStatus = document.getElementById('trumpet-status');
    const fanfareBtn = document.getElementById('fanfare-btn');
    const trumpetMelodyDots = document.querySelectorAll('#trumpet-melody-dots .melody-dot');
    const TRUMPET_VALVE_SFX = ['trumpet-1', 'trumpet-2', 'trumpet-3'];
    const TRUMPET_VALVE_NAMES = ['До', 'Ми', 'Соль'];
    const TRUMPET_GUIDE = [0, 1, 2, 1, 2, 2];
    let trumpetStep = 0;
    let trumpetGlowTimer = null;

    function updateTrumpetGuideUI() {
      const targetValve = TRUMPET_GUIDE[trumpetStep % TRUMPET_GUIDE.length];
      document.querySelectorAll('.valve-pad, .trumpet-hotspot').forEach(function (el) {
        el.classList.toggle('is-guided', Number(el.dataset.valve) === targetValve);
      });
      trumpetMelodyDots.forEach(function (dot, i) {
        dot.classList.toggle('done', i < trumpetStep);
        dot.classList.toggle('active', i === trumpetStep);
      });
    }

    function pulseTrumpetGlow(durationMs) {
      if (trumpetCanvas) {
        trumpetCanvas.classList.remove('sounding');
        void trumpetCanvas.offsetWidth;
        trumpetCanvas.classList.add('sounding');
      }
      if (trumpetGlow) {
        trumpetGlow.classList.remove('lit');
        void trumpetGlow.offsetWidth;
        trumpetGlow.classList.add('lit');
      }
      clearTimeout(trumpetGlowTimer);
      trumpetGlowTimer = setTimeout(function () {
        if (trumpetCanvas) trumpetCanvas.classList.remove('sounding');
        if (trumpetGlow) trumpetGlow.classList.remove('lit');
      }, durationMs);
    }

    function pressTrumpetValve(valveIdx) {
      const idx = Math.max(0, Math.min(2, Number(valveIdx) || 0));
      const pad = document.querySelector(`.valve-pad[data-valve="${idx}"]`);
      const spot = document.querySelector(`.trumpet-hotspot[data-valve="${idx}"]`);
      [pad, spot].forEach(function (el) {
        if (!el) return;
        el.classList.add('pressed');
        setTimeout(function () { el.classList.remove('pressed'); }, 170);
      });

      const isFinalNote = trumpetStep === TRUMPET_GUIDE.length - 1 && idx === TRUMPET_GUIDE[trumpetStep];
      const sfxToPlay = isFinalNote ? 'trumpet-4' : TRUMPET_VALVE_SFX[idx];
      pulseTrumpetGlow(isFinalNote ? 1200 : 720);
      playSfx(sfxToPlay, 0.94);

      if (idx === TRUMPET_GUIDE[trumpetStep]) {
        trumpetStep++;
        if (trumpetStep >= TRUMPET_GUIDE.length) {
          if (trumpetStatus) trumpetStatus.textContent = 'Браво! Праздничная фанфара прозвучала как на концерте!';
          launchConfetti(52);
          trumpetMelodyDots.forEach(function (d) { d.classList.add('done'); d.classList.remove('active'); });
          setTimeout(function () {
            trumpetStep = 0;
            updateTrumpetGuideUI();
          }, 1800);
          return;
        } else if (trumpetStatus) {
          const nextNum = TRUMPET_GUIDE[trumpetStep] + 1;
          trumpetStatus.textContent = `Звучит ${TRUMPET_VALVE_NAMES[idx]} — теперь нажми клавишу ${nextNum}`;
        }
      } else if (trumpetStatus) {
        trumpetStatus.textContent = `Звучит живая латунь: нота ${TRUMPET_VALVE_NAMES[idx]}`;
      }
      updateTrumpetGuideUI();
    }

    if (trumpetCanvas) {
      trumpetCanvas.querySelectorAll('.valve-pad, .trumpet-hotspot').forEach(function (btn) {
        btn.addEventListener('click', function () {
          pressTrumpetValve(btn.dataset.valve);
        });
      });
      updateTrumpetGuideUI();
    }

    if (fanfareBtn) {
      fanfareBtn.addEventListener('click', function () {
        pulseTrumpetGlow(2000);
        if (trumpetStatus) trumpetStatus.textContent = 'Фанфара в честь 54-летия!';
        AUDIO.playFanfare();
        launchConfetti(54);
      });
    }

    // 4.2 ПОЕЗД «КУДА ПОВТОРИМ ПУТЬ МИШИ?» (без затухания музыки + счётчик посещённых остановок!)
    const VILNIUS_PHOTOS = [
      { id: 58, title: 'Вильнюс — вся группа', caption: 'Студенческая поездка с одногруппниками у костёла Святой Анны' },
      { id: 57, title: 'Вот он, Миша!', caption: 'В первом ряду на фоне старинного костёла в Вильнюсе' }
    ];
    registerScope('ch2-vilnius', VILNIUS_PHOTOS);

    const trainViewport = document.getElementById('train-viewport');
    const trainBg = document.getElementById('train-bg');
    const journeyNote = document.getElementById('journey-note');
    const trainVisitedText = document.getElementById('train-visited-text');
    const panelVilnius = document.getElementById('panel-vilnius');
    const panelAnapa = document.getElementById('panel-anapa');
    const panelArmy = document.getElementById('panel-army');
    const vilniusStage = document.getElementById('vilnius-stage');
    const vilniusImgGroup = document.getElementById('vilnius-img-group');
    const vilniusImgZoom = document.getElementById('vilnius-img-zoom');
    const vilniusClip = document.getElementById('vilnius-clip');
    const vilniusDivider = document.getElementById('vilnius-divider');
    const vilniusOpenLb = document.getElementById('vilnius-open-lb');
    const waveBtn = document.getElementById('wave-btn');
    const anapaSplashCanvas = document.getElementById('anapa-splash-canvas');

    if (vilniusImgGroup) attachSmartPhoto(vilniusImgGroup, 58);
    if (vilniusImgZoom) attachSmartPhoto(vilniusImgZoom, 57);

    let vilniusPct = 42;
    function setVilniusSplit(pct) {
      vilniusPct = Math.max(4, Math.min(96, pct));
      if (vilniusClip) vilniusClip.style.clipPath = `inset(0 ${(100 - vilniusPct).toFixed(1)}% 0 0)`;
      if (vilniusDivider) vilniusDivider.style.left = `${vilniusPct.toFixed(1)}%`;
    }
    setVilniusSplit(42);

    if (vilniusStage) {
      let draggingCompare = false;
      function updateCompareFromClientX(clientX) {
        const rect = vilniusStage.getBoundingClientRect();
        if (!rect.width) return;
        setVilniusSplit(((clientX - rect.left) / rect.width) * 100);
      }
      vilniusStage.addEventListener('pointerdown', function (e) {
        draggingCompare = true;
        if (vilniusStage.setPointerCapture) {
          try { vilniusStage.setPointerCapture(e.pointerId); } catch (_) {}
        }
        updateCompareFromClientX(e.clientX);
      });
      vilniusStage.addEventListener('pointermove', function (e) {
        if (!draggingCompare) return;
        updateCompareFromClientX(e.clientX);
      });
      vilniusStage.addEventListener('pointerup', function () { draggingCompare = false; });
      vilniusStage.addEventListener('pointercancel', function () { draggingCompare = false; });
    }

    if (vilniusOpenLb) {
      vilniusOpenLb.addEventListener('click', function () {
        openScopedLightbox('ch2-vilnius', vilniusPct > 52 ? 57 : 58);
      });
    }

    // Анапа: Canvas-брызги волн + прыжок бомбочкой
    let splashParticles = [];
    let splashRaf = null;
    function triggerAnapaSplashBurst() {
      if (!anapaSplashCanvas) return;
      const rect = anapaSplashCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.round(rect.width || 360));
      const h = Math.max(150, Math.round(rect.height || 220));
      anapaSplashCanvas.width = w * dpr;
      anapaSplashCanvas.height = h * dpr;
      const ctx = anapaSplashCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = w * 0.5;
      const cy = h * 0.68;
      for (let i = 0; i < 64; i++) {
        const ang = -Math.PI * (0.12 + Math.random() * 0.76);
        const spd = 2.8 + Math.random() * 6.8;
        splashParticles.push({
          x: cx + (Math.random() - 0.5) * 46,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.5,
          r: 2 + Math.random() * 4.5,
          life: 1,
          color: Math.random() > 0.35 ? 'rgba(242, 249, 252, 0.92)' : 'rgba(130, 214, 224, 0.85)'
        });
      }

      if (splashRaf) return;
      function stepSplash() {
        ctx.clearRect(0, 0, w, h);
        const next = [];
        for (let i = 0; i < splashParticles.length; i++) {
          const p = splashParticles[i];
          p.vy += 0.24;
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 0.022;
          if (p.life <= 0) continue;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          next.push(p);
        }
        ctx.globalAlpha = 1;
        splashParticles = next;
        if (splashParticles.length > 0) {
          splashRaf = requestAnimationFrame(stepSplash);
        } else {
          splashRaf = null;
          ctx.clearRect(0, 0, w, h);
        }
      }
      splashRaf = requestAnimationFrame(stepSplash);
    }

    let activeStopKey = 'vilnius';
    let anapaJumpTimer = null;
    function launchAnapaCannonball() {
      if (!trainViewport) return;
      trainViewport.classList.remove('jumping');
      void trainViewport.offsetWidth;
      trainViewport.classList.add('jumping');
      playSfx('anapa-splash', 0.94);
      triggerAnapaSplashBurst();
      clearTimeout(anapaJumpTimer);
      anapaJumpTimer = setTimeout(function () {
        trainViewport.classList.remove('jumping');
      }, 3300);
    }

    if (waveBtn) waveBtn.addEventListener('click', launchAnapaCannonball);
    if (trainViewport) {
      trainViewport.addEventListener('click', function () {
        if (activeStopKey === 'anapa') launchAnapaCannonball();
      });
    }

    // Армия: тактильная чистка картошки пальцем
    const potatoCanvas = document.getElementById('potato-peel-canvas');
    const potatoRank = document.getElementById('potato-rank');
    const potatoProgressFill = document.getElementById('potato-progress-fill');
    const potatoQuickBtn = document.getElementById('potato-quick-btn');
    const potatoReset = document.getElementById('potato-reset');
    const POTATO_GRID_COLS = 12;
    const POTATO_GRID_ROWS = 8;
    let potatoSkinLayer = null;
    let potatoCells = [];
    let potatoDone = false;
    let potatoLastSfx = 0;
    let peelShavings = [];

    function buildPotatoSkinLayer() {
      const off = document.createElement('canvas');
      off.width = 320;
      off.height = 210;
      const g = off.getContext('2d');
      g.save();
      g.translate(160, 108);
      g.rotate(-0.12);
      const grad = g.createRadialGradient(-28, -22, 12, 0, 0, 118);
      grad.addColorStop(0, '#A57444');
      grad.addColorStop(0.55, '#7A512A');
      grad.addColorStop(1, '#4C3016');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(0, 0, 106, 68, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(42, 24, 10, 0.55)';
      [[-52, -16], [-18, -32], [28, -22], [62, 6], [-36, 26], [12, 30], [48, -28], [-66, 8]].forEach(function (pt) {
        g.beginPath();
        g.ellipse(pt[0], pt[1], 5, 2.5, 0.2, 0, Math.PI * 2);
        g.fill();
      });
      g.restore();
      return off;
    }

    function drawPotatoBoard() {
      if (!potatoCanvas) return;
      const ctx = potatoCanvas.getContext('2d');
      const w = potatoCanvas.width;
      const h = potatoCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, 190);
      bg.addColorStop(0, '#32241A');
      bg.addColorStop(1, '#17100C');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.beginPath();
      ctx.ellipse(164, 120, 108, 66, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(160, 108);
      ctx.rotate(-0.12);
      const flesh = ctx.createRadialGradient(-30, -24, 10, 0, 0, 114);
      flesh.addColorStop(0, '#FFF2C6');
      flesh.addColorStop(0.58, '#EBC878');
      flesh.addColorStop(1, '#C49A48');
      ctx.fillStyle = flesh;
      ctx.beginPath();
      ctx.ellipse(0, 0, 104, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 248, 224, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      if (potatoSkinLayer) ctx.drawImage(potatoSkinLayer, 0, 0);

      const aliveShavings = [];
      for (let i = 0; i < peelShavings.length; i++) {
        const s = peelShavings[i];
        s.vy += 0.35;
        s.x += s.vx;
        s.y += s.vy;
        s.rot += s.vr;
        s.life -= 0.04;
        if (s.life <= 0) continue;
        ctx.save();
        ctx.globalAlpha = s.life;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = '#7A512A';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        aliveShavings.push(s);
      }
      peelShavings = aliveShavings;
      if (peelShavings.length > 0) requestAnimationFrame(drawPotatoBoard);
    }

    function updatePotatoRankUI(pct) {
      const clamped = Math.min(100, Math.max(0, Math.round(pct)));
      if (potatoProgressFill) potatoProgressFill.style.width = `${clamped}%`;
      let rankText = `Рядовой — ${clamped}%`;
      if (clamped >= 82) rankText = 'Зам. командира взвода — ведро готово!';
      else if (clamped >= 56) rankText = `Сержант — ${clamped}%`;
      else if (clamped >= 28) rankText = `Младший сержант — ${clamped}%`;

      if (potatoRank && potatoRank.textContent !== rankText) {
        potatoRank.textContent = rankText;
        potatoRank.classList.remove('promoted');
        void potatoRank.offsetWidth;
        potatoRank.classList.add('promoted');
      }

      if (clamped >= 82 && !potatoDone) {
        potatoDone = true;
        if (potatoSkinLayer) {
          potatoSkinLayer.getContext('2d').clearRect(0, 0, 320, 210);
          drawPotatoBoard();
        }
        if (potatoProgressFill) potatoProgressFill.style.width = '100%';
        if (potatoQuickBtn) potatoQuickBtn.style.display = 'none';
        if (potatoReset) potatoReset.style.display = 'inline-flex';
        launchConfetti(46);
      }
    }

    function computePotatoPeeledPct() {
      let totalInEllipse = 0;
      let peeledInEllipse = 0;
      for (let r = 0; r < POTATO_GRID_ROWS; r++) {
        for (let c = 0; c < POTATO_GRID_COLS; c++) {
          const idx = r * POTATO_GRID_COLS + c;
          if (potatoCells[idx] === -1) continue;
          totalInEllipse++;
          if (potatoCells[idx] === 1) peeledInEllipse++;
        }
      }
      return totalInEllipse ? (peeledInEllipse / totalInEllipse) * 100 : 0;
    }

    function scrapePotatoAt(x, y, radius) {
      if (!potatoSkinLayer || potatoDone) return;
      const g = potatoSkinLayer.getContext('2d');
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath();
      g.arc(x, y, radius || 24, 0, Math.PI * 2);
      g.fill();
      g.restore();

      const rad = radius || 24;
      for (let r = 0; r < POTATO_GRID_ROWS; r++) {
        for (let c = 0; c < POTATO_GRID_COLS; c++) {
          const idx = r * POTATO_GRID_COLS + c;
          if (potatoCells[idx] !== 0) continue;
          const cx = 62 + (c / (POTATO_GRID_COLS - 1)) * 196;
          const cy = 48 + (r / (POTATO_GRID_ROWS - 1)) * 120;
          if (Math.hypot(cx - x, cy - y) <= rad + 8) potatoCells[idx] = 1;
        }
      }

      for (let k = 0; k < 2; k++) {
        peelShavings.push({
          x: x, y: y,
          vx: (Math.random() - 0.5) * 4.5,
          vy: -2.2 - Math.random() * 2.5,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.28,
          life: 1
        });
      }

      const now = performance.now();
      if (now - potatoLastSfx > 240) {
        potatoLastSfx = now;
        playSfx('potato-peel', 0.85, { startAt: (Math.random() * 1.4), maxMs: 360 });
      }

      drawPotatoBoard();
      updatePotatoRankUI(computePotatoPeeledPct());
    }

    function initPotatoPeel() {
      potatoDone = false;
      peelShavings = [];
      potatoSkinLayer = buildPotatoSkinLayer();
      potatoCells = new Array(POTATO_GRID_COLS * POTATO_GRID_ROWS);
      for (let r = 0; r < POTATO_GRID_ROWS; r++) {
        for (let c = 0; c < POTATO_GRID_COLS; c++) {
          const cx = 62 + (c / (POTATO_GRID_COLS - 1)) * 196;
          const cy = 48 + (r / (POTATO_GRID_ROWS - 1)) * 120;
          const dx = (cx - 160) / 96;
          const dy = (cy - 108) / 58;
          potatoCells[r * POTATO_GRID_COLS + c] = (dx * dx + dy * dy <= 1) ? 0 : -1;
        }
      }
      if (potatoQuickBtn) potatoQuickBtn.style.display = 'inline-flex';
      if (potatoReset) potatoReset.style.display = 'none';
      if (potatoRank) potatoRank.textContent = 'Рядовой — 0%';
      if (potatoProgressFill) potatoProgressFill.style.width = '0%';
      drawPotatoBoard();
    }

    if (potatoCanvas) {
      let peeling = false;
      function canvasPos(e) {
        const rect = potatoCanvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / (rect.width || 1)) * potatoCanvas.width,
          y: ((e.clientY - rect.top) / (rect.height || 1)) * potatoCanvas.height
        };
      }
      potatoCanvas.addEventListener('pointerdown', function (e) {
        peeling = true;
        if (potatoCanvas.setPointerCapture) {
          try { potatoCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
        const p = canvasPos(e);
        scrapePotatoAt(p.x, p.y, 26);
      });
      potatoCanvas.addEventListener('pointermove', function (e) {
        if (!peeling) return;
        const p = canvasPos(e);
        scrapePotatoAt(p.x, p.y, 24);
      });
      potatoCanvas.addEventListener('pointerup', function () { peeling = false; });
      potatoCanvas.addEventListener('pointercancel', function () { peeling = false; });
    }

    if (potatoQuickBtn) {
      potatoQuickBtn.addEventListener('click', function () {
        if (potatoDone) return;
        for (let r = 0; r < POTATO_GRID_ROWS; r++) {
          for (let c = 0; c < POTATO_GRID_COLS; c++) {
            const idx = r * POTATO_GRID_COLS + c;
            if (potatoCells[idx] === 0) {
              const cx = 62 + (c / (POTATO_GRID_COLS - 1)) * 196;
              const cy = 48 + (r / (POTATO_GRID_ROWS - 1)) * 120;
              scrapePotatoAt(cx, cy, 42);
              return;
            }
          }
        }
      });
    }

    if (potatoReset) potatoReset.addEventListener('click', initPotatoPeel);
    initPotatoPeel();

    const TRAIN_STOPS = {
      vilnius: {
        img: 'assets/art-train-vilnius.jpg',
        name: 'Вильнюс',
        note: 'За окном вагона плывёт старый Вильнюс и красный готический костёл Святой Анны — именно там группа сделала то самое памятное фото'
      },
      anapa: {
        img: 'assets/art-train-anapa.jpg',
        name: 'Анапу',
        note: 'Солёный ветер Чёрного моря, тёплая галька и бирюзовые волны — самое время разбежаться и прыгнуть в воду бомбочкой!'
      },
      army: {
        img: 'assets/art-train-moscow.jpg',
        name: 'Армию',
        note: 'Поезд подходит к Москве и Красной площади. Перед службой желают простого: держать спину прямо, беречь друзей, не терять чувство юмора — и справляться с любым нарядом по кухне!'
      }
    };

    const visitedStops = new Set(['vilnius']);
    const routeTabButtons = document.querySelectorAll('#route-tabs [data-stop]');

    function updateTrainDiscoveryBanner() {
      if (!trainVisitedText) return;
      const missing = [];
      if (!visitedStops.has('vilnius')) missing.push('Вильнюс');
      if (!visitedStops.has('anapa')) missing.push('Анапу');
      if (!visitedStops.has('army')) missing.push('Армию');

      if (missing.length === 0) {
        trainVisitedText.textContent = 'Все 3 остановки открыты — весь путь юности пройден!';
      } else {
        trainVisitedText.textContent = `Открыто ${visitedStops.size} из 3 остановок — загляни ещё в ${missing.join(' и ')}!`;
      }
    }

    function selectStop(stopKey) {
      const stop = TRAIN_STOPS[stopKey];
      if (!stop) return;
      activeStopKey = stopKey;
      visitedStops.add(stopKey);
      if (trainViewport) trainViewport.classList.remove('jumping');
      if (trainBg) trainBg.src = stop.img;
      if (journeyNote) journeyNote.textContent = stop.note;
      if (panelVilnius) panelVilnius.style.display = stopKey === 'vilnius' ? 'block' : 'none';
      if (panelAnapa) panelAnapa.style.display = stopKey === 'anapa' ? 'block' : 'none';
      if (panelArmy) panelArmy.style.display = stopKey === 'army' ? 'block' : 'none';
      if (stopKey === 'army') drawPotatoBoard();

      routeTabButtons.forEach(function (btn) {
        const isAct = btn.dataset.stop === stopKey;
        btn.classList.toggle('active', isAct);
        btn.classList.toggle('visited', visitedStops.has(btn.dataset.stop));
        btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      });
      updateTrainDiscoveryBanner();
    }

    routeTabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectStop(btn.dataset.stop);
      });
    });
    selectStop('vilnius');

    // 4.3 РОЯЛЬ ПРИ СВЕЧКЕ
    const PIANO_MELODY_IDX = [2, 4, 5, 4, 3, 2, 1, 0];
    let pianoStep = 0;
    const romanceFrame = document.getElementById('romance-frame');
    const candleHalo = document.getElementById('candle-halo');
    const pianoProgress = document.getElementById('piano-progress');
    const pianoWhiteKeys = Array.from(document.querySelectorAll('#romance-piano .gp-white'));

    function updatePianoGuide() {
      const nextIdx = PIANO_MELODY_IDX[pianoStep % PIANO_MELODY_IDX.length];
      pianoWhiteKeys.forEach(function (k) {
        k.classList.toggle('is-next', Number(k.dataset.idx) === nextIdx);
      });
    }

    function spawnPianoNote() {
      if (!romanceFrame) return;
      const n = document.createElement('span');
      n.className = 'piano-note-fx';
      n.innerHTML = ICONS.note;
      n.style.right = `${14 + Math.random() * 32}%`;
      n.style.bottom = `${18 + Math.random() * 24}%`;
      romanceFrame.appendChild(n);
      setTimeout(function () { if (n.parentNode) n.remove(); }, 1400);
    }

    function boostCandleGlow(level) {
      if (!candleHalo) return;
      const scale = 1 + Math.min(0.45, level * 0.055);
      candleHalo.style.filter = `brightness(${(1 + level * 0.06).toFixed(2)})`;
      candleHalo.style.transform = `scale(${scale.toFixed(2)})`;
    }

    function playWarmPianoTriad() {
      playSfx('piano-1', 0.9);
      setTimeout(function () { playSfx('piano-3', 0.86); }, 110);
      setTimeout(function () { playSfx('piano-4', 0.86); }, 220);
      setTimeout(function () { playSfx('piano-6', 0.82); }, 340);
    }

    pianoWhiteKeys.forEach(function (key) {
      key.addEventListener('click', function () {
        key.classList.add('hit');
        const noteSfx = key.dataset.note || 'piano-1';
        const keyIdx = Number(key.dataset.idx);
        const expectedIdx = PIANO_MELODY_IDX[pianoStep % PIANO_MELODY_IDX.length];

        playSfx(noteSfx, 0.92);
        spawnPianoNote();

        if (keyIdx === expectedIdx) {
          pianoStep++;
          boostCandleGlow(pianoStep % PIANO_MELODY_IDX.length || PIANO_MELODY_IDX.length);
          if (pianoStep % PIANO_MELODY_IDX.length === 0) {
            if (pianoProgress) {
              pianoProgress.textContent = 'Мелодия сложилась целиком — именно так Ира слушала его при свечке';
            }
            setTimeout(playWarmPianoTriad, 240);
            setTimeout(spawnPianoNote, 200);
            setTimeout(spawnPianoNote, 420);
          } else if (pianoProgress) {
            pianoProgress.textContent = `Нота ${pianoStep % PIANO_MELODY_IDX.length} из ${PIANO_MELODY_IDX.length} — следуй за точкой`;
          }
          updatePianoGuide();
        } else if (pianoProgress) {
          pianoProgress.textContent = 'Живой рояль звучит — можешь играть свободно или по точке';
        }

        setTimeout(function () { key.classList.remove('hit'); }, 150);
      });
    });
    updatePianoGuide();

    // 4.4 ТОРЖЕСТВЕННАЯ РЕГИСТРАЦИЯ 24 АВГУСТА 1994
    // — При входе в зону: музыка полностью затихает, автоматически звучит аудио «Ирина, согласны ли Вы...»
    // — Кнопка «Ваш ответ?» ставит штамп «ОБЯЗАТЕЛЬНО!» и ОДИН РАЗ запускает марш Мендельсона
    // — При уходе с секции: марш плавно затихает, Scorpions возвращается сам
    // — Маленькая кнопка обновления сбрасывает сцену и заново включает вопрос
    const zagsCertFrame = document.getElementById('zags-cert-frame');
    const stampBtn = document.getElementById('stamp-btn');
    const zagStamp = document.getElementById('zag-stamp');
    const zagsResetBtn = document.getElementById('zags-reset-btn');
    let zagsVoicePlayedThisVisit = false;
    let zagsStamped = false;
    let zagsMarchPlayed = false;
    let zagsVoiceTimer = null;

    function playZagsVoicePrompt() {
      clearTimeout(zagsVoiceTimer);
      if (AUDIO && typeof AUDIO.stopSfx === 'function') {
        AUDIO.stopSfx('zags-march', 180);
      }
      zagsVoiceTimer = setTimeout(function () {
        playSfx('zags-question', 1.0, { startAt: 0, maxMs: 8000 });
      }, 280);
    }

    function slamZagsStamp() {
      if (zagsStamped) return;
      zagsStamped = true;
      clearTimeout(zagsVoiceTimer);
      if (AUDIO && typeof AUDIO.stopSfx === 'function') {
        AUDIO.stopSfx('zags-question', 180);
      }
      if (zagsCertFrame) zagsCertFrame.classList.add('is-stamped');
      if (zagStamp) {
        zagStamp.classList.remove('stamped');
        void zagStamp.offsetWidth;
        zagStamp.classList.add('stamped');
      }
      playSfx('stamp-thump', 0.96);

      if (!zagsMarchPlayed) {
        zagsMarchPlayed = true;
        setTimeout(function () {
          playSfx('zags-march', 0.72, { startAt: 0, maxMs: 14000 });
        }, 240);
      }
      launchConfetti(58);
    }

    function resetZagsCeremony() {
      zagsStamped = false;
      zagsMarchPlayed = false;
      zagsVoicePlayedThisVisit = true;
      if (zagsCertFrame) zagsCertFrame.classList.remove('is-stamped');
      if (zagStamp) zagStamp.classList.remove('stamped');
      playZagsVoicePrompt();
    }

    window.addEventListener('sfxzonechange', function (e) {
      const zones = (e && e.detail && Array.isArray(e.detail.zones)) ? e.detail.zones : [];
      const inZags = zones.includes('zags');
      if (inZags) {
        if (!zagsVoicePlayedThisVisit && !zagsStamped) {
          zagsVoicePlayedThisVisit = true;
          playZagsVoicePrompt();
        }
      } else {
        clearTimeout(zagsVoiceTimer);
        zagsVoicePlayedThisVisit = false;
        if (AUDIO && typeof AUDIO.stopSfx === 'function') {
          AUDIO.stopSfx('zags-question', 300);
          AUDIO.stopSfx('zags-march', 650);
        }
      }
    });

    if (stampBtn) {
      stampBtn.addEventListener('click', slamZagsStamp);
    }
    if (zagsResetBtn) {
      zagsResetBtn.addEventListener('click', resetZagsCeremony);
    }
    if (zagsCertFrame) {
      zagsCertFrame.addEventListener('click', function (e) {
        if (zagsStamped) return;
        if (e.target.closest('#stamp-btn') || e.target.closest('#zags-reset-btn')) return;
        playZagsVoicePrompt();
      });
    }

    // 4.5 ШКАФ (цитата от мамы Иры, «Миша» и «не разбудить его»)
    const wardrobeBox = document.getElementById('wardrobe-box');
    const wardrobeCabinet = document.getElementById('wardrobe-cabinet');
    const wardrobeDoorL = document.getElementById('wardrobe-door-l');
    const wardrobeDoorR = document.getElementById('wardrobe-door-r');
    const wardrobeRange = document.getElementById('wardrobe-range');
    const wardrobeMsg = document.getElementById('wardrobe-msg');

    function setWardrobeDoors(closeRatio) {
      const r = Math.max(0, Math.min(1, closeRatio));
      if (wardrobeDoorL) wardrobeDoorL.style.transform = `rotateY(${(-38 * (1 - r)).toFixed(1)}deg)`;
      if (wardrobeDoorR) wardrobeDoorR.style.transform = `rotateY(${(32 * (1 - r)).toFixed(1)}deg)`;
    }

    function reboundWardrobeDoors() {
      if (wardrobeBox) wardrobeBox.classList.remove('is-dragging');
      setWardrobeDoors(0);
      if (wardrobeRange) wardrobeRange.value = '0';
      playSfx('wardrobe-creak', 0.9);
      if (wardrobeMsg) {
        wardrobeMsg.classList.add('is-revealed');
        wardrobeMsg.innerHTML = '«Не вышло — дверцы снова приоткрылись! Когда Рома был совсем малышом, Миша рано утром перед работой не закрывал шкафы, чтобы не разбудить его — так эта привычка и осталась с ним на всю жизнь»<span class="mom-quote-card__sig">— Мама Ира</span>';
      }
    }

    if (wardrobeRange) {
      wardrobeRange.addEventListener('input', function () {
        if (wardrobeBox) wardrobeBox.classList.add('is-dragging');
        setWardrobeDoors(Number(wardrobeRange.value) / 100);
      });
      wardrobeRange.addEventListener('change', reboundWardrobeDoors);
      wardrobeRange.addEventListener('pointerup', reboundWardrobeDoors);
    }

    if (wardrobeCabinet) {
      function quickTryCloseWardrobe() {
        if (wardrobeBox) wardrobeBox.classList.remove('is-dragging');
        setWardrobeDoors(1);
        if (wardrobeRange) wardrobeRange.value = '100';
        setTimeout(reboundWardrobeDoors, 320);
      }
      wardrobeCabinet.addEventListener('click', quickTryCloseWardrobe);
      wardrobeCabinet.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          quickTryCloseWardrobe();
        }
      });
    }

    // 4.6 ГЛАВА 4 — ИНТЕРАКТИВНЫЙ BENTO-ПУЛЬТ «ХАРАКТЕР В ДЕЙСТВИИ» (вместо скучных флип-карточек!)
    const bentoTraits = document.getElementById('bento-traits');
    const bentoStatus = document.getElementById('bento-traits-status');
    const chargedSet = new Set();

    if (bentoTraits && Array.isArray(DATA.MASTER_TRAITS)) {
      DATA.MASTER_TRAITS.forEach(function (tr) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'trait-tile';
        tile.innerHTML = `
          <div class="trait-tile__top">
            <span class="trait-tile__ico">${ICONS[tr.icon] || ICONS.craft}</span>
            <span class="trait-tile__pct">${tr.statLabel}</span>
          </div>
          <h4 class="trait-tile__h">${tr.title}</h4>
          <div class="trait-meter"><div class="trait-meter__fill"></div></div>
          <span class="trait-tile__cta">Нажми, чтобы зарядить</span>
          <span class="trait-tile__badge">${tr.badge} • ${tr.maxPct}%</span>
          <p class="trait-tile__story">${tr.punchline}</p>
        `;
        tile.addEventListener('click', function () {
          const isNowCharged = tile.classList.toggle('is-charged');
          playSfx('card-flick', 0.72);
          if (isNowCharged) {
            chargedSet.add(tr.id);
          } else {
            chargedSet.delete(tr.id);
          }
          if (bentoStatus) {
            if (chargedSet.size === DATA.MASTER_TRAITS.length) {
              bentoStatus.textContent = 'Все 4 черты мастера заряжены на 100%!';
              launchConfetti(36);
            } else {
              bentoStatus.textContent = `Заряжено ${chargedSet.size} из ${DATA.MASTER_TRAITS.length} характеристик`;
            }
          }
        });
        bentoTraits.appendChild(tile);
      });
    }

    // Артефакт 1: Электричка «Ласточка»
    const punchTicketBtn = document.getElementById('punch-ticket-btn');
    const ticketTearRange = document.getElementById('ticket-tear-range');
    const ticketTearFill = document.getElementById('ticket-tear-fill');
    const ticketTearHint = document.getElementById('ticket-tear-hint');
    const artTicket = document.getElementById('art-ticket');
    const storyTicket = document.getElementById('story-ticket');

    function completeTicketPunch() {
      playSfx('ticket-punch', 0.94);
      if (ticketTearRange) ticketTearRange.value = '100';
      if (ticketTearFill) ticketTearFill.style.width = '100%';
      if (ticketTearHint) ticketTearHint.textContent = 'Билет прокомпостирован — счастливого пути!';
      if (artTicket) {
        artTicket.classList.remove('punched');
        void artTicket.offsetWidth;
        artTicket.classList.add('punched');
      }
      if (storyTicket) storyTicket.classList.add('open');
    }

    if (ticketTearRange) {
      ticketTearRange.addEventListener('input', function () {
        const val = Number(ticketTearRange.value);
        if (ticketTearFill) ticketTearFill.style.width = `${val}%`;
        if (val >= 82) completeTicketPunch();
      });
    }
    if (punchTicketBtn) punchTicketBtn.addEventListener('click', completeTicketPunch);

    // Артефакт 2: Чугунная сковородка (живой Canvas-пар + искры + skillet-sizzle.mp3)
    const sizzleBtn = document.getElementById('sizzle-btn');
    const skilletFxCanvas = document.getElementById('skillet-fx-canvas');
    const storySkillet = document.getElementById('story-skillet');
    let skilletParticles = [];
    let skilletRaf = null;

    function spawnSkilletBurst(clientX, clientY) {
      if (!skilletFxCanvas) return;
      const rect = skilletFxCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.round(rect.width || 340));
      const h = Math.max(150, Math.round(rect.height || 210));
      if (skilletFxCanvas.width !== w * dpr || skilletFxCanvas.height !== h * dpr) {
        skilletFxCanvas.width = w * dpr;
        skilletFxCanvas.height = h * dpr;
      }
      const ctx = skilletFxCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const ox = clientX ? (clientX - rect.left) : w * 0.5;
      const oy = clientY ? (clientY - rect.top) : h * 0.52;

      for (let i = 0; i < 16; i++) {
        skilletParticles.push({
          kind: 'steam',
          x: ox + (Math.random() - 0.5) * 76,
          y: oy + (Math.random() - 0.5) * 32,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -0.7 - Math.random() * 1.1,
          r: 12 + Math.random() * 18,
          life: 0.72 + Math.random() * 0.28
        });
      }
      for (let j = 0; j < 22; j++) {
        const ang = -Math.PI * (0.1 + Math.random() * 0.8);
        const spd = 1.6 + Math.random() * 3.8;
        skilletParticles.push({
          kind: 'spark',
          x: ox + (Math.random() - 0.5) * 44,
          y: oy + (Math.random() - 0.5) * 24,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          r: 1.5 + Math.random() * 2.2,
          life: 1
        });
      }

      if (skilletRaf) return;
      function stepSkillet() {
        ctx.clearRect(0, 0, w, h);
        const next = [];
        for (let i = 0; i < skilletParticles.length; i++) {
          const p = skilletParticles[i];
          if (p.kind === 'steam') {
            p.x += p.vx + Math.sin(p.y * 0.05) * 0.25;
            p.y += p.vy;
            p.r += 0.24;
            p.life -= 0.013;
            if (p.life <= 0) continue;
            const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
            g.addColorStop(0, `rgba(250, 240, 224, ${(p.life * 0.34).toFixed(3)})`);
            g.addColorStop(1, 'rgba(250, 240, 224, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          } else {
            p.vy += 0.14;
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.032;
            if (p.life <= 0) continue;
            ctx.globalAlpha = p.life;
            ctx.fillStyle = '#FFD97D';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          next.push(p);
        }
        skilletParticles = next;
        if (skilletParticles.length > 0) {
          skilletRaf = requestAnimationFrame(stepSkillet);
        } else {
          skilletRaf = null;
          ctx.clearRect(0, 0, w, h);
        }
      }
      skilletRaf = requestAnimationFrame(stepSkillet);
    }

    function triggerSkillet(e) {
      playSfx('skillet-sizzle', 0.9, { maxMs: 3200 });
      spawnSkilletBurst(e && e.clientX, e && e.clientY);
      if (storySkillet) storySkillet.classList.add('open');
    }

    if (sizzleBtn) {
      sizzleBtn.addEventListener('click', triggerSkillet);
      sizzleBtn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerSkillet();
        }
      });
    }

    // Артефакт 3: Красная Lacetti — СИЛЬНЫЙ ЛИВЕНЬ НА ЛОБОВОМ + РЕАЛИСТИЧНЫЕ ДВОРНИКИ + ФОТО 83 (HD)
    const rainCanvas = document.getElementById('windshield-rain-canvas');
    const wiperBtn = document.getElementById('wiper-btn');
    const wiperResetBtn = document.getElementById('wiper-reset-btn');
    const wiperBladeL = document.getElementById('wiper-blade-l');
    const wiperBladeR = document.getElementById('wiper-blade-r');
    const storyWiper = document.getElementById('story-wiper');
    const rainW = 360;
    const rainH = 225;
    let rainMistLayer = null;
    let rainDrops = [];
    let rainStreaks = [];
    let rainCleared = false;
    let rainRubStrokes = 0;
    let rainLoopRaf = null;
    let wiperAnimRaf = null;

    function buildRainMistLayer() {
      const off = document.createElement('canvas');
      off.width = rainW;
      off.height = rainH;
      const g = off.getContext('2d');

      // Влажная дождевая пелена на лобовом стекле
      const grad = g.createLinearGradient(0, 0, 0, rainH);
      grad.addColorStop(0, 'rgba(24, 38, 48, 0.86)');
      grad.addColorStop(0.55, 'rgba(34, 52, 64, 0.82)');
      grad.addColorStop(1, 'rgba(20, 32, 42, 0.9)');
      g.fillStyle = grad;
      g.fillRect(0, 0, rainW, rainH);

      // Густые капли воды на влажном стекле
      for (let i = 0; i < 140; i++) {
        const x = Math.random() * rainW;
        const y = Math.random() * rainH;
        const r = 1.5 + Math.random() * 5.5;
        g.fillStyle = `rgba(186, 218, 236, ${(0.18 + Math.random() * 0.34).toFixed(2)})`;
        g.beginPath();
        g.ellipse(x, y, r * 0.85, r * 1.15, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255, 255, 255, 0.45)';
        g.beginPath();
        g.arc(x - r * 0.25, y - r * 0.3, Math.max(0.7, r * 0.28), 0, Math.PI * 2);
        g.fill();
      }

      g.fillStyle = 'rgba(235, 244, 250, 0.86)';
      g.font = '600 12.5px "Golos Text", sans-serif';
      g.textAlign = 'center';
      g.fillText('Протри стекло пальцем или включи дворники', rainW * 0.5, rainH * 0.46);
      return off;
    }

    function initRainDrops() {
      rainDrops = [];
      rainStreaks = [];
      for (let i = 0; i < 42; i++) {
        rainDrops.push({
          x: Math.random() * rainW,
          y: Math.random() * rainH,
          r: 1.6 + Math.random() * 2.8,
          vy: 0.7 + Math.random() * 2.2
        });
      }
      for (let j = 0; j < 56; j++) {
        rainStreaks.push({
          x: Math.random() * rainW,
          y: Math.random() * rainH,
          len: 14 + Math.random() * 20,
          vy: 7 + Math.random() * 5,
          vx: -1.4 - Math.random() * 1.2
        });
      }
    }

    function renderRainFrame() {
      if (!rainCanvas) return;
      const ctx = rainCanvas.getContext('2d');
      ctx.clearRect(0, 0, rainW, rainH);

      if (rainMistLayer) {
        ctx.drawImage(rainMistLayer, 0, 0);
      }

      // Косые струи сильного ливня (приглушаются, когда дворники очистили стекло)
      const streakAlpha = rainCleared ? 0.22 : 0.52;
      ctx.strokeStyle = `rgba(210, 232, 246, ${streakAlpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < rainStreaks.length; i++) {
        const s = rainStreaks[i];
        s.x += s.vx;
        s.y += s.vy;
        if (s.y > rainH + 20) {
          s.y = -20;
          s.x = Math.random() * (rainW + 40);
        }
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + s.vx * 1.6, s.y + s.len);
      }
      ctx.stroke();

      // Стекающие капли по стеклу
      const dropAlpha = rainCleared ? 0.28 : 0.65;
      for (let j = 0; j < rainDrops.length; j++) {
        const d = rainDrops[j];
        d.y += d.vy;
        if (d.y > rainH + 8) {
          d.y = -6;
          d.x = Math.random() * rainW;
        }
        ctx.fillStyle = `rgba(222, 240, 252, ${dropAlpha})`;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r * 0.72, d.r * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      rainLoopRaf = requestAnimationFrame(renderRainFrame);
    }

    function resetRainWindshield() {
      if (!rainCanvas) return;
      rainCanvas.width = rainW;
      rainCanvas.height = rainH;
      rainMistLayer = buildRainMistLayer();
      rainCleared = false;
      rainRubStrokes = 0;
      if (wiperBladeL) wiperBladeL.style.transform = 'rotate(54deg)';
      if (wiperBladeR) wiperBladeR.style.transform = 'rotate(54deg)';
      if (!rainDrops.length) initRainDrops();
      if (!rainLoopRaf) rainLoopRaf = requestAnimationFrame(renderRainFrame);
    }

    function eraseRainAt(x, y, radius) {
      if (!rainMistLayer) return;
      const g = rainMistLayer.getContext('2d');
      g.save();
      g.globalCompositeOperation = 'destination-out';
      const grad = g.createRadialGradient(x, y, radius * 0.2, x, y, radius);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, radius, 0, Math.PI * 2);
      g.fill();
      g.restore();

      rainRubStrokes++;
      if (rainRubStrokes >= 10) {
        rainCleared = true;
        if (storyWiper) storyWiper.classList.add('open');
      }
    }

    function sweepRainSector(pivotX, pivotY, angleA, angleB) {
      if (!rainMistLayer) return;
      const g = rainMistLayer.getContext('2d');
      const a1 = (Math.min(angleA, angleB) - 90) * (Math.PI / 180) - 0.04;
      const a2 = (Math.max(angleA, angleB) - 90) * (Math.PI / 180) + 0.04;
      const innerR = 32;
      const outerR = 196;

      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = 'rgba(0, 0, 0, 1)';
      g.beginPath();
      g.arc(pivotX, pivotY, outerR, a1, a2, false);
      g.arc(pivotX, pivotY, innerR, a2, a1, true);
      g.closePath();
      g.fill();
      g.restore();
    }

    function runRealWipers() {
      if (wiperAnimRaf) cancelAnimationFrame(wiperAnimRaf);
      playSfx('rain-car', 0.45, { maxMs: 2800 });
      playSfx('wipers-sweep', 0.92);
      const t0 = performance.now();
      const duration = 1280;
      let prevAngle = 54;

      function step(now) {
        const p = Math.min(1, (now - t0) / duration);
        const swing = p < 0.5 ? (p * 2) : ((1 - p) * 2);
        const eased = 0.5 - 0.5 * Math.cos(swing * Math.PI);
        const angle = 54 - eased * 114;

        if (wiperBladeL) wiperBladeL.style.transform = `rotate(${angle.toFixed(1)}deg)`;
        if (wiperBladeR) wiperBladeR.style.transform = `rotate(${angle.toFixed(1)}deg)`;
        sweepRainSector(108, 222, prevAngle, angle);
        sweepRainSector(256, 222, prevAngle, angle);
        prevAngle = angle;

        if (p < 1) {
          wiperAnimRaf = requestAnimationFrame(step);
        } else {
          wiperAnimRaf = null;
          rainCleared = true;
          if (storyWiper) storyWiper.classList.add('open');
        }
      }
      wiperAnimRaf = requestAnimationFrame(step);
    }

    if (rainCanvas) {
      resetRainWindshield();
      let rubbing = false;
      function rainPoint(e) {
        const rect = rainCanvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / (rect.width || 1)) * rainW,
          y: ((e.clientY - rect.top) / (rect.height || 1)) * rainH
        };
      }
      rainCanvas.addEventListener('pointerdown', function (e) {
        rubbing = true;
        if (rainCanvas.setPointerCapture) {
          try { rainCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
        const pt = rainPoint(e);
        eraseRainAt(pt.x, pt.y, 28);
      });
      rainCanvas.addEventListener('pointermove', function (e) {
        if (!rubbing) return;
        const pt = rainPoint(e);
        eraseRainAt(pt.x, pt.y, 28);
      });
      rainCanvas.addEventListener('pointerup', function () { rubbing = false; });
      rainCanvas.addEventListener('pointercancel', function () { rubbing = false; });
    }

    if (wiperBtn) wiperBtn.addEventListener('click', runRealWipers);
    if (wiperResetBtn) {
      wiperResetBtn.addEventListener('click', function () {
        playSfx('rain-car', 0.6, { maxMs: 2600 });
        resetRainWindshield();
      });
    }

    // 4.7 ГЛАВА 5 — АССОЦИАЦИИ С МИШЕЙ («Если бы ты был...» + 11 фото из pinterest/)
    const moodDeckWrap = document.getElementById('mood-deck-wrap');
    const moodDeckStage = document.getElementById('mood-deck-stage');
    const moodDeckCounter = document.getElementById('mood-deck-counter');
    const moodDeckLabel = document.getElementById('mood-deck-label');
    const moodNextBtn = document.getElementById('mood-next-btn');
    const moodMosaic = document.getElementById('mood-mosaic');
    const toggleMoodViewBtn = document.getElementById('toggle-mood-view-btn');

    let moodIndex = 0;
    let moodGridMode = false;
    const moodList = DATA.PINTEREST_MOODBOARD.slice();

    function renderMoodDeck() {
      if (!moodDeckStage) return;
      moodDeckStage.innerHTML = '';
      const total = moodList.length;
      const curItem = moodList[moodIndex];
      if (moodDeckCounter) {
        moodDeckCounter.textContent = `${String(moodIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      }
      if (moodDeckLabel && curItem) moodDeckLabel.textContent = curItem.prompt;

      for (let layer = 2; layer >= 0; layer--) {
        const idx = (moodIndex + layer) % total;
        const item = moodList[idx];
        const card = document.createElement('div');
        card.className = 'mood-deck-card';
        const rot = layer === 0 ? 0 : (layer === 1 ? 3.2 : -3.5);
        const scale = 1 - layer * 0.05;
        const ty = layer * 10;
        card.style.zIndex = String(10 - layer);
        card.style.transform = `translate3d(0, ${ty}px, 0) scale(${scale}) rotate(${rot}deg)`;
        card.style.opacity = layer === 2 ? '0.68' : (layer === 1 ? '0.88' : '1');
        card.innerHTML = `
          <img src="${encodeURI(item.file)}" alt="${item.prompt} — ${item.label}" />
          <div class="mood-deck-card__cap">
            <span class="mood-deck-card__prompt">${item.prompt}</span>
            <span class="mood-deck-card__val">${item.label}</span>
          </div>
        `;

        if (layer === 0) {
          let startX = 0;
          let dx = 0;
          let dragging = false;

          card.addEventListener('pointerdown', function (e) {
            dragging = true;
            startX = e.clientX;
            dx = 0;
            card.classList.add('is-dragging');
            if (card.setPointerCapture) {
              try { card.setPointerCapture(e.pointerId); } catch (_) {}
            }
          });
          card.addEventListener('pointermove', function (e) {
            if (!dragging) return;
            dx = e.clientX - startX;
            card.style.transform = `translate3d(${dx}px, ${Math.abs(dx) * 0.08}px, 0) rotate(${(dx * 0.06).toFixed(1)}deg)`;
          });
          const finishSwipe = function () {
            if (!dragging) return;
            dragging = false;
            card.classList.remove('is-dragging');
            if (Math.abs(dx) > 54) {
              const dir = dx > 0 ? 1 : -1;
              card.style.transform = `translate3d(${dir * 380}px, 24px, 0) rotate(${dir * 18}deg)`;
              card.style.opacity = '0';
              playSfx('card-flick', 0.8);
              setTimeout(function () {
                moodIndex = (moodIndex + 1) % total;
                renderMoodDeck();
              }, 220);
            } else if (Math.abs(dx) < 10) {
              advanceMoodCard();
            } else {
              card.style.transform = 'translate3d(0, 0, 0) scale(1) rotate(0deg)';
            }
          };
          card.addEventListener('pointerup', finishSwipe);
          card.addEventListener('pointercancel', finishSwipe);
        }

        moodDeckStage.appendChild(card);
      }
    }

    function advanceMoodCard() {
      const topCard = moodDeckStage ? moodDeckStage.lastElementChild : null;
      playSfx('card-flick', 0.8);
      if (topCard) {
        topCard.style.transform = 'translate3d(-340px, 22px, 0) rotate(-14deg)';
        topCard.style.opacity = '0';
        setTimeout(function () {
          moodIndex = (moodIndex + 1) % moodList.length;
          renderMoodDeck();
        }, 210);
      } else {
        moodIndex = (moodIndex + 1) % moodList.length;
        renderMoodDeck();
      }
    }

    function renderMoodMosaic() {
      if (!moodMosaic) return;
      moodMosaic.innerHTML = '';
      moodList.forEach(function (item) {
        const cell = document.createElement('div');
        cell.className = 'mood-cell';
        cell.innerHTML = `<img src="${encodeURI(item.file)}" alt="${item.prompt} — ${item.label}" loading="lazy" /><span class="mood-cell__tag">${item.prompt}: ${item.label}</span>`;
        moodMosaic.appendChild(cell);
      });
    }

    renderMoodDeck();
    renderMoodMosaic();

    if (moodNextBtn) moodNextBtn.addEventListener('click', advanceMoodCard);
    if (toggleMoodViewBtn) {
      toggleMoodViewBtn.addEventListener('click', function () {
        moodGridMode = !moodGridMode;
        if (moodDeckWrap) moodDeckWrap.style.display = moodGridMode ? 'none' : 'block';
        if (moodMosaic) moodMosaic.style.display = moodGridMode ? 'grid' : 'none';
        toggleMoodViewBtn.textContent = moodGridMode
          ? 'Вернуть стопку карточек'
          : 'Показать все 11 карточек сеткой';
      });
    }

    // 4.8 ГЛАВА 6 — КОМПАКТНЫЙ БАРХАТНЫЙ ЗАНАВЕС + ГОРИЗОНТАЛЬНАЯ ПОЛОСКА (Действие I, II, III)
    registerScope('ch6-secret', DATA.CHAPTER_6_SECRET);
    const secretGrid = document.getElementById('secret-grid');
    if (secretGrid) {
      DATA.CHAPTER_6_SECRET.forEach(function (p) {
        const frame = document.createElement('div');
        frame.className = 'secret-strip-frame';

        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = p.caption;
        attachSmartPhoto(img, p.id);
        img.addEventListener('click', function () {
          openScopedLightbox('ch6-secret', p.id);
        });

        const lbl = document.createElement('span');
        lbl.textContent = p.caption;

        frame.append(img, lbl);
        secretGrid.appendChild(frame);
      });
    }

    const openCurtainBtn = document.getElementById('open-curtain-btn');
    const curtainOverlay = document.getElementById('curtain-overlay');
    const secretTheater = document.getElementById('secret-theater');

    function openSecretCurtain() {
      if (!secretTheater || secretTheater.classList.contains('opened')) return;
      secretTheater.classList.add('opened');
      playSfx('curtain-swoosh', 0.94);
      launchConfetti(48);
    }

    if (openCurtainBtn) openCurtainBtn.addEventListener('click', openSecretCurtain);
    if (curtainOverlay) {
      let cStartX = 0;
      curtainOverlay.addEventListener('pointerdown', function (e) { cStartX = e.clientX; });
      curtainOverlay.addEventListener('pointerup', function (e) {
        if (Math.abs(e.clientX - cStartX) > 48) openSecretCurtain();
      });
    }

    // Викторина (#quiz-card)
    const quizCard = document.getElementById('quiz-card');
    let qIdx = 0;
    let qScore = 0;

    function renderQuiz() {
      if (!quizCard) return;

      if (qIdx >= DATA.QUIZ_QUESTIONS.length) {
        const heading = qScore >= 4
          ? 'Главный Мишка и хранитель семейных историй!'
          : 'Почётный герой нашей семейной комедии!';
        quizCard.innerHTML = `
          <span class="scene-kicker" style="color:#7C582B;">Результат: ${qScore} из ${DATA.QUIZ_QUESTIONS.length}</span>
          <h3 style="font-size:1.75rem; line-height:1.12; margin:6px 0 10px; color:var(--ink-dark);">${heading}</h3>
          <p style="margin:0 0 18px; font-size:0.95rem; line-height:1.56; color:var(--ink-sepia);">Столько классных историй уже в копилке — а сколько ещё придумаем вместе!</p>
          <button type="button" class="cta-cinema cta-cinema--dark" id="quiz-retry">Сыграть ещё раз</button>
        `;
        launchConfetti(54);
        const retryBtn = quizCard.querySelector('#quiz-retry');
        if (retryBtn) {
          retryBtn.addEventListener('click', function () {
            qIdx = 0;
            qScore = 0;
            renderQuiz();
          });
        }
        return;
      }

      const item = DATA.QUIZ_QUESTIONS[qIdx];
      const progressPct = Math.round((qIdx / DATA.QUIZ_QUESTIONS.length) * 100);
      quizCard.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span class="scene-kicker" style="color:#7C582B; margin:0;">Вопрос ${qIdx + 1} из ${DATA.QUIZ_QUESTIONS.length}</span>
          <span class="scene-kicker" style="color:#7C582B; margin:0;">Счёт: ${qScore}</span>
        </div>
        <div class="quiz-progress-track"><div class="quiz-progress-fill" style="width:${progressPct}%;"></div></div>
        <h3 style="font-size:1.62rem; line-height:1.14; margin:0 0 4px; color:var(--ink-dark);">${item.q}</h3>
        <div class="quiz-opts"></div>
        <div class="quiz-fb" id="quiz-fb"></div>
        <button type="button" class="cta-cinema cta-cinema--dark" id="quiz-next" style="display:none;">
          ${qIdx === DATA.QUIZ_QUESTIONS.length - 1 ? 'Узнать результат' : 'Следующий вопрос'}
        </button>
      `;

      const optsWrap = quizCard.querySelector('.quiz-opts');
      const fb = quizCard.querySelector('#quiz-fb');
      const nextBtn = quizCard.querySelector('#quiz-next');

      item.options.forEach(function (label, optionIndex) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-opt';
        btn.textContent = label;
        btn.addEventListener('click', function () {
          const isRight = optionIndex === item.correct;
          optsWrap.querySelectorAll('.quiz-opt').forEach(function (otherBtn, idx) {
            otherBtn.disabled = true;
            if (idx === item.correct) otherBtn.classList.add('correct');
            else if (idx === optionIndex) otherBtn.classList.add('wrong');
          });

          if (isRight) {
            qScore++;
            if (fb) {
              fb.textContent = item.rightMsg;
              fb.className = 'quiz-fb show is-right';
            }
          } else {
            if (fb) {
              fb.textContent = item.wrongMsg;
              fb.className = 'quiz-fb show is-wrong';
            }
          }
          if (nextBtn) nextBtn.style.display = 'inline-flex';
        });
        optsWrap.appendChild(btn);
      });

      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          qIdx++;
          renderQuiz();
        });
      }
    }
    renderQuiz();

    // ---------------------------------------------------------------------
    // 5. FINALE: ENVELOPE + «МЫ ЖДЁМ ПЕРЕМЕН» + JUKEBOX + REAL PHOTO ALBUM
    // ---------------------------------------------------------------------
    const letterSr = document.getElementById('liza-letter-sr');
    if (letterSr) letterSr.textContent = DATA.LIZA_LETTER_TEXT;

    const openEnvelopeBtn = document.getElementById('open-envelope-btn');
    const envelopeBox = document.getElementById('envelope-box');
    if (openEnvelopeBtn && envelopeBox) {
      openEnvelopeBtn.addEventListener('click', function () {
        envelopeBox.classList.add('opened');
        playSfx('envelope-open', 0.9);
        AUDIO.setAutoChapterSync(false);
        AUDIO.crossfadeById('peremen', true);
        launchConfetti(96);
      });
    }

    const celebrateBtn = document.getElementById('celebrate-btn');
    const peremenBanner = document.getElementById('peremen-banner');
    if (celebrateBtn) {
      celebrateBtn.addEventListener('click', function () {
        AUDIO.playFanfare();
        launchConfetti(140);
        celebrateBtn.textContent = 'С днём рождения';
        if (peremenBanner) {
          peremenBanner.classList.remove('show');
          void peremenBanner.offsetWidth;
          peremenBanner.classList.add('show');
        }
      });
    }

    // Полный плейлист из 10 треков (с цитатами Лизы и группой «Помнишь, как их пели?» без лишнего текста)
    const jbRoot = document.getElementById('jukebox-root');
    if (jbRoot) {
      [
        { key: 'rock', title: 'Рок-классика' },
        { key: 'pop', title: 'Помнишь, как их пели?' },
        { key: 'finale', title: 'Главная песня к письму' }
      ].forEach(function (grp) {
        const items = DATA.TRACKS
          .map(function (t, i) { return Object.assign({}, t, { idx: i }); })
          .filter(function (t) { return t.group === grp.key; });

        const heading = document.createElement('div');
        heading.className = 'jb-group';
        heading.textContent = grp.title;
        jbRoot.appendChild(heading);

        const list = document.createElement('div');
        list.className = 'jb-list';

        items.forEach(function (tr) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'jb-item' + (tr.idx === 0 ? ' active' : '');
          btn.dataset.trackIdx = String(tr.idx);
          btn.innerHTML = `
            <span class="jb-play-circle">${ICONS.play}</span>
            <div style="min-width:0; flex:1;">
              <div style="font-size:0.9rem; font-weight:600; line-height:1.3; color:var(--ink-light);">${tr.artist} — ${tr.title}</div>
              ${tr.lizaNote ? `<blockquote class="liza-quote" style="margin-top:5px; font-size:0.8rem;">«${tr.lizaNote}»</blockquote>` : ''}
            </div>
          `;
          btn.addEventListener('click', function () {
            AUDIO.setAutoChapterSync(false);
            AUDIO.crossfadeToIndex(tr.idx, true);
          });
          list.appendChild(btn);
        });

        jbRoot.appendChild(list);
      });

      if (typeof AUDIO.syncJukeboxUI === 'function') {
        AUDIO.syncJukeboxUI();
      }
    }

    // Настоящий семейный фотоальбом с переплётом, закладками и фотоуголками (все 83 фотографии!)
    const archiveDrawer = document.getElementById('archive-drawer');
    const toggleArchiveBtn = document.getElementById('toggle-archive-btn');
    const albumTabs = document.getElementById('album-tabs');
    const albumPage = document.getElementById('album-page');

    const albumChapters = [
      {
        key: 'ch1',
        tab: 'I • Детство',
        title: 'Глава I — Детское время',
        photos: DATA.CHAPTER_1_PHOTOS
      },
      {
        key: 'ch2-full',
        tab: 'II • Юность',
        title: 'Глава II — Дороги юности и Вильнюс',
        photos: [...DATA.CHAPTER_2_PHOTOS, ...VILNIUS_PHOTOS]
      },
      {
        key: 'ch3',
        tab: 'III • Семья',
        title: 'Глава III — Новое начало — большая семья',
        photos: ch3Scope
      },
      {
        key: 'ch4-all',
        tab: 'IV • Дело рук',
        title: 'Глава IV — Дело рук',
        photos: [
          ...DATA.CHAPTER_4_IP_GROUP,
          ...DATA.CHAPTER_4_REPAIR_GROUP,
          ...DATA.CHAPTER_4_CRAFTS,
          { id: 83, customSrc: 'assets/camp-83-hd.jpg', caption: 'Рыбинское водохранилище, 2014' }
        ]
      },
      {
        key: 'ch5-mood',
        tab: 'V • Ассоциации',
        title: 'Глава V — Мои ассоциации с папой',
        photos: DATA.PINTEREST_MOODBOARD.map(function (m, idx) {
          return {
            id: `mood-${idx + 1}`,
            customSrc: encodeURI(m.file),
            title: m.prompt,
            caption: m.label
          };
        })
      },
      {
        key: 'ch6-all',
        tab: 'VI • Наши дни',
        title: 'Глава VI — Мишка в наши дни',
        photos: [
          ...DATA.CHAPTER_6_BEARS,
          ...DATA.CHAPTER_6_HOBBIES,
          ...DATA.CHAPTER_6_PETS,
          ...DATA.CHAPTER_6_VASILISA,
          ...DATA.CHAPTER_6_FAMILY,
          ...DATA.CHAPTER_6_SECRET
        ]
      }
    ];

    let activeAlbumIdx = 0;

    function renderAlbumPage(idx) {
      if (!albumPage || !albumChapters[idx]) return;
      activeAlbumIdx = idx;
      const grp = albumChapters[idx];
      const scopeName = `album-${grp.key}`;
      registerScope(scopeName, grp.photos);

      if (albumTabs) {
        albumTabs.querySelectorAll('.album-tab').forEach(function (t, i) {
          t.classList.toggle('active', i === idx);
          t.setAttribute('aria-selected', i === idx ? 'true' : 'false');
        });
      }

      albumPage.innerHTML = `
        <div class="album-page__head">
          <h4 class="album-page__title">${grp.title}</h4>
          <span class="album-page__count">${grp.photos.length} фото</span>
        </div>
        <div class="album-photos-grid"></div>
      `;

      const grid = albumPage.querySelector('.album-photos-grid');
      grp.photos.forEach(function (p) {
        const mount = document.createElement('div');
        mount.className = 'album-photo-mount';

        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = p.title || p.caption || 'Фотография';
        if (p.customSrc) {
          img.src = p.customSrc;
        } else {
          attachSmartPhoto(img, p.id);
        }

        const cap = document.createElement('span');
        cap.className = 'album-photo-mount__cap';
        cap.textContent = p.title || p.caption || `Кадр № ${p.id}`;

        mount.addEventListener('click', function () {
          openScopedLightbox(scopeName, p.id);
        });
        mount.append(img, cap);
        grid.appendChild(mount);
      });
    }

    if (albumTabs) {
      albumChapters.forEach(function (grp, i) {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'album-tab' + (i === 0 ? ' active' : '');
        tab.setAttribute('role', 'tab');
        tab.textContent = grp.tab;
        tab.addEventListener('click', function () {
          playSfx('card-flick', 0.72);
          renderAlbumPage(i);
        });
        albumTabs.appendChild(tab);
      });
      renderAlbumPage(0);
    }

    if (toggleArchiveBtn && archiveDrawer) {
      toggleArchiveBtn.addEventListener('click', function () {
        const isOpen = archiveDrawer.classList.toggle('open');
        playSfx('card-flick', 0.8);
        toggleArchiveBtn.textContent = isOpen
          ? 'Закрыть фотоальбом'
          : 'Открыть семейный фотоальбом (83 фото)';
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
