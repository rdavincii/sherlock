(() => {
  'use strict';

  const root = document.documentElement;
  const nav = document.getElementById('nav');
  const hero = document.getElementById('hero');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* Guarantee the hero text is visible even if the entrance animation is throttled */
  setTimeout(() => root.classList.add('settled'), 3200);

  /* ---------- Smooth scrolling (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis && !calm) {
    try {
      lenis = new window.Lenis({ duration: 1.15, smoothWheel: true });
      const tick = time => { lenis.raf(time); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      window.siteScroll = lenis;                  /* handy in the browser console */
    } catch (err) { lenis = null; }
  }
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const target = document.querySelector(link.getAttribute('href'));
      if (!target || !lenis) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      /* Keyboard focus goes with the jump, so the next Tab carries on from the new place */
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      lenis.scrollTo(target, { offset: target.id === 'top' ? 0 : -64, duration: 1.4 });
      history.replaceState(null, '', link.getAttribute('href'));
    });
  });

  /* ---------- Headline word split ---------- */
  document.querySelectorAll('[data-split]').forEach(el => {
    let i = 0;
    const wrap = node => {
      const outer = document.createElement('span');
      const inner = document.createElement('span');
      outer.className = 'w';
      inner.className = 'wi';
      inner.style.setProperty('--i', i++);
      inner.append(node);
      outer.append(inner);
      return outer;
    };
    const out = document.createDocumentFragment();
    Array.from(el.childNodes).forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) {
        node.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          out.append(/^\s+$/.test(part) ? document.createTextNode(' ') : wrap(document.createTextNode(part)));
        });
      } else {
        out.append(wrap(node));
      }
    });
    el.textContent = '';
    el.append(out);
  });

  /* Stagger indexes for grouped items and highlights */
  document.querySelectorAll('[data-stagger]').forEach(group => {
    Array.from(group.children).forEach((child, i) => child.style.setProperty('--i', i));
  });
  document.querySelectorAll('p, h1, h2').forEach(block => {
    block.querySelectorAll('.hl').forEach((hl, i) => hl.style.setProperty('--hi', i));
  });
  /* Highlights are drawn again each time they scroll back on screen, and rest (no animation) while they are off it */
  if (!calm && 'IntersectionObserver' in window) {
    const hlWatch = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('away', !entry.isIntersecting));
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.hl').forEach(hl => hlWatch.observe(hl));
  }

  /* ---------- Reveal on scroll ---------- */
  const watched = document.querySelectorAll('.reveal, .draw, .sheet [data-split], .model [data-split], .contact [data-split], .gallery .shot');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
    watched.forEach(el => io.observe(el));
  } else {
    watched.forEach(el => el.classList.add('in'));
  }
  /* Hero plays on load */
  requestAnimationFrame(() => {
    document.querySelectorAll('.hero [data-split], #heroCopy').forEach(el => el.classList.add('in'));
  });

  /* ---------- Nav state, parallax and ruler: one scroll handler ---------- */
  const heroImg = document.getElementById('heroImg');
  const contact = document.getElementById('contact');
  const contactBg = document.getElementById('contactBg');
  const modelSec = document.getElementById('model');
  const modelStage = document.getElementById('modelStage');
  const ruler = document.getElementById('ruler');
  const rulerRead = document.getElementById('rulerRead');
  const sections = Array.from(document.querySelectorAll('section[data-sheet]'));
  const navLinks = Array.from(document.querySelectorAll('#navLinks a'));
  let ticks = [];
  let lastY = window.scrollY;
  let queued = false;
  /* Layout numbers are measured once, and again when the page changes size; never while scrolling */
  let heroH = 0, rulerH = 0, pageMax = 1, tops = [], contactTop = 0, contactH = 0, modelTop = 0;
  const themeMeta = document.getElementById('themeColor');
  let navPaper = null;

  const measure = () => {
    heroH = hero.offsetHeight;
    rulerH = ruler ? ruler.offsetHeight : 0;
    pageMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    tops = sections.map(section => section.offsetTop);
    if (contact) { contactTop = contact.offsetTop; contactH = contact.offsetHeight; }
    if (modelSec) modelTop = modelSec.offsetTop;
  };

  const buildRuler = () => {
    measure();
    if (!ruler) return;
    ruler.querySelectorAll('.ruler-tick').forEach(t => t.remove());
    ticks = sections.map((section, i) => {
      const tick = document.createElement('span');
      const at = clamp(tops[i] / pageMax, 0, 1);
      tick.className = 'ruler-tick';
      tick.style.top = `${at * 100}%`;
      tick.innerHTML = `<b>${String.fromCharCode(65 + i)}</b>`;
      ruler.append(tick);
      return { tick, at, section };
    });
  };

  const onFrame = () => {
    queued = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const p = clamp(y / pageMax, 0, 1);

    /* Nav: paper style after the hero, hides on the way down, returns on the way up */
    const scrolled = y > heroH - 80;
    nav.classList.toggle('scrolled', scrolled);
    nav.classList.toggle('stuck', y > 24);
    if (scrolled !== navPaper) {
      navPaper = scrolled;
      if (themeMeta) themeMeta.content = scrolled ? '#f2f0ea' : '#0a0c11';   /* browser bar follows the nav */
    }
    if (!nav.classList.contains('open')) {
      if (y > lastY + 6 && y > heroH) nav.classList.add('away');
      else if (y < lastY - 6 || y <= heroH) nav.classList.remove('away');
    }
    lastY = y;

    /* Current section: nav underline + ruler tick */
    const probe = y + vh * 0.4;
    let current = null;
    sections.forEach((section, i) => { if (tops[i] <= probe) current = section; });
    navLinks.forEach(link => link.classList.toggle('current', !!current && link.getAttribute('href') === `#${current.id}` && !link.classList.contains('nav-cta')));
    ticks.forEach(t => t.tick.classList.toggle('on', t.section === current));

    /* Ruler */
    if (ruler) {
      ruler.style.setProperty('--p', p.toFixed(4));
      ruler.style.setProperty('--y', `${(p * rulerH).toFixed(1)}px`);
      rulerRead.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
    }

    /* Parallax */
    if (!calm) {
      if (heroImg && y < heroH) heroImg.style.setProperty('--py', `${(-y * 0.07).toFixed(1)}px`);
      if (contactBg) {
        const top = contactTop - y;
        if (top < vh && top + contactH > 0) contactBg.style.setProperty('--py', `${(-(top / vh) * 60).toFixed(1)}px`);
      }
    }
    /* 3D section: the dark stage opens up out of the paper */
    if (modelStage && !calm) {
      modelStage.style.setProperty('--mp', clamp((vh - (modelTop - y)) / (vh * 0.75), 0, 1).toFixed(3));
    }
    updateCross();
  };
  const requestFrame = () => { if (!queued) { queued = true; requestAnimationFrame(onFrame); } };
  const remeasure = () => { buildRuler(); requestFrame(); };
  window.addEventListener('scroll', requestFrame, { passive: true });
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);

  /* ---------- Mobile menu ---------- */
  const menuBtn = document.getElementById('menuBtn');
  const closeMenu = () => {
    nav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.textContent = 'Menu';
  };
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Close' : 'Menu';
  });
  navLinks.forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  /* ---------- Pause button for the moving software strip ---------- */
  const marquee = document.getElementById('marquee');
  const marqueeBtn = document.getElementById('marqueeBtn');
  if (marquee && marqueeBtn) {
    marqueeBtn.addEventListener('click', () => {
      marqueeBtn.setAttribute('aria-pressed', String(marquee.classList.toggle('paused')));
    });
  }

  /* ---------- CAD crosshair across the whole page (mouse only) ---------- */
  const cross = document.getElementById('cursor');
  const lineX = cross.querySelector('.ch-x');
  const lineY = cross.querySelector('.ch-y');
  const readout = document.getElementById('chReadout');
  let cx = -1, cy = -1;
  /* Is there text inside the box x0..x1, y0..y1 (viewport pixels)? Used to hide the coordinates so they never sit on words. */
  const TEXT_BLOCK = 'p, h1, h2, h3, h4, li, dt, dd, figcaption, a, button, label, summary';
  const probe = document.createRange();
  function textIn(x0, y0, x1, y1) {
    const blocks = new Set();
    /* Look at a 5 x 3 grid of points across the box and collect the text blocks found there */
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        const el = document.elementFromPoint(x0 + 2 + (x1 - x0 - 4) * col / 4, y0 + 2 + (y1 - y0 - 4) * row / 2);
        if (!el || el === document.body || el === document.documentElement) continue;
        const block = el.closest(TEXT_BLOCK) || (Array.from(el.childNodes).some(n => n.nodeType === 3 && n.nodeValue.trim()) ? el : null);
        if (block) blocks.add(block);
      }
    }
    for (const block of blocks) {
      if (block.matches('.shot') && !block.matches(':hover')) continue;   /* its label is invisible until the tile is hovered */
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      let node, seen = 0;
      while ((node = walker.nextNode()) && seen < 120) {
        if (!node.nodeValue.trim()) continue;
        seen++;
        probe.selectNodeContents(node);
        for (const r of probe.getClientRects()) {
          if (r.width > 2 && r.height > 2 && r.left < x1 && r.right > x0 && r.top < y1 && r.bottom > y0) return true;
        }
      }
    }
    return false;
  }
  function updateCross() {
    if (!fine || calm || cx < 0) return;
    lineX.style.transform = `translate3d(0, ${cy}px, 0)`;
    lineY.style.transform = `translate3d(${cx}px, 0, 0)`;
    const under = document.elementFromPoint(cx, cy);
    const overNav = !!(under && under.closest('.nav'));
    const dark = overNav ? !nav.classList.contains('scrolled') : !!(under && under.closest('[data-tone="dark"]'));
    const sheet = under && under.closest('[data-sheet]');
    cross.classList.toggle('dark', dark);
    cross.classList.toggle('active', !!(under && under.closest('a, button, .tool')));
    const pageH = pageMax + window.innerHeight;
    const px = (cx * 10).toFixed(1);
    const py = ((pageH - (window.scrollY + cy)) * 10).toFixed(1);
    const flipX = cx > window.innerWidth - 250;
    const flipY = cy < 44;
    const label = `X ${px}  Y ${py}${sheet ? `  ·  ${sheet.dataset.sheet}` : ''}`;
    readout.textContent = label;
    readout.style.transform = `translate3d(${flipX ? `calc(${cx - 12}px - 100%)` : `${cx + 12}px`}, ${flipY ? cy + 10 : cy - 24}px, 0)`;
    /* The box the coordinates take up (about 7.1px a character), stretched to reach the pointer, plus a margin */
    const w = label.length * 7.1, gap = 12;
    const rx0 = flipX ? cx - 12 - w : cx + 12, ry0 = flipY ? cy + 10 : cy - 24;
    cross.classList.toggle('quiet', textIn(Math.min(rx0, cx) - gap, Math.min(ry0, cy) - gap, Math.max(rx0 + w, cx) + gap, Math.max(ry0 + 16, cy) + gap));
  }
  if (fine && !calm) {
    let crossQueued = false;
    window.addEventListener('pointermove', e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      cx = e.clientX; cy = e.clientY;
      cross.classList.add('on');
      if (!crossQueued) { crossQueued = true; requestAnimationFrame(() => { crossQueued = false; updateCross(); }); }
    }, { passive: true });
    document.addEventListener('pointerleave', () => cross.classList.remove('on'));
    document.documentElement.addEventListener('mouseleave', () => cross.classList.remove('on'));
  }

  /* ---------- Magnetic buttons ---------- */
  if (fine && !calm) {
    document.querySelectorAll('[data-magnet]').forEach(btn => {
      let r = null;
      btn.addEventListener('pointerenter', () => { r = btn.getBoundingClientRect(); });
      btn.addEventListener('pointermove', e => {
        if (!r) r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        btn.style.transform = `translate3d(${(dx * 14).toFixed(1)}px, ${(dy * 10).toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => { r = null; btn.style.transform = ''; });
    });
  }

  /* ---------- Lightbox ---------- */
  const box = document.getElementById('lightbox');
  const boxImg = document.getElementById('lbImg');
  const boxCap = document.getElementById('lbCap');
  const shots = Array.from(document.querySelectorAll('.shot'));
  let current = 0;
  const show = i => {
    current = (i + shots.length) % shots.length;
    const shot = shots[current];
    boxImg.classList.remove('swap');
    void boxImg.offsetWidth;                       /* restart the swap animation */
    boxImg.src = shot.dataset.full;
    boxImg.alt = shot.querySelector('.shot-real').alt;
    boxImg.classList.add('swap');
    boxCap.textContent = `${shot.dataset.caption}  ·  ${current + 1} / ${shots.length}`;
  };
  if (box && typeof box.showModal === 'function') {
    shots.forEach((shot, i) => shot.addEventListener('click', () => {
      show(i);
      box.showModal();
      if (lenis) lenis.stop();
    }));
    document.getElementById('lbClose').addEventListener('click', () => box.close());
    document.getElementById('lbPrev').addEventListener('click', () => show(current - 1));
    document.getElementById('lbNext').addEventListener('click', () => show(current + 1));
    box.addEventListener('click', e => { if (e.target === box) box.close(); });
    box.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') show(current - 1);
      if (e.key === 'ArrowRight') show(current + 1);
    });
    box.addEventListener('close', () => {
      boxImg.removeAttribute('src');
      if (lenis) lenis.start();
    });
  } else {
    shots.forEach(shot => shot.addEventListener('click', () => window.open(shot.dataset.full, '_blank')));
  }

  /* ---------- 3D model viewer ---------- */
  const mv = document.getElementById('mv');
  const mvFrame = document.getElementById('mvFrame');
  if (mv && mvFrame) {
    const mvStatus = document.getElementById('mvStatus');
    const mvReadout = document.getElementById('mvReadout');
    const mvLayers = document.getElementById('mvLayers');
    const spinBtn = document.getElementById('mvSpin');
    const fullBtn = document.getElementById('mvFull');
    const replayBtn = document.getElementById('mvReplay');
    const posterImg = document.getElementById('mvPosterImg');
    const posterSmall = document.getElementById('mvPosterSmall');
    const factsBox = document.getElementById('mvFacts');
    const cubeBox = document.getElementById('mvCubeBox');
    const cubeWrap = cubeBox ? cubeBox.closest('.vc-wrap') : null;
    const DEG = 180 / Math.PI;
    let topWord = null, zones = [];   /* filled in when the cube is built, further down */
    let cubeTilt = -28, cubeTurn = -38; /* how the cube is turned on screen, in degrees (matches styles.css until the model loads) */
    const zoomIn = document.getElementById('mvZoom');
    const prevBtn = document.getElementById('mvPrev');
    const nextBtn = document.getElementById('mvNext');
    const tabBtns = Array.from(document.querySelectorAll('#houses [data-house]'));
    const homeBtn = mvFrame.querySelector('[data-view="iso"]');

    /* One entry per house. "front" is the camera angle that faces the street side; "plan" turns the
       top view so the long side of the plot runs across the screen ("planTall" does the same for phones). Files: assets/models/<file>.glb,
       assets/img/<file>-plan.webp (wide screens) and <file>-plan-m.webp (phones). */
    const HOUSES = {
      kami: {
        name: 'Kami House', file: 'kami-house', front: -90, plan: 0,
        alt: '3D model of Kami House, a two-storey residence',
        facts: [['450', 'Revit elements you are looking at'], ['3 levels', 'Ground floor, first floor and roof'],
          ['24 × 14 m', 'Plot modelled with the house'], ['0.6 MB', 'Web model, from a 70 MB Revit file']]
      },
      plf: {
        name: '1½-storey house', file: 'plf-house', front: 0, plan: 0,
        alt: '3D model of a one-and-a-half-storey house on a split level',
        facts: [['396', 'Revit elements you are looking at'], ['Split level', 'Floors at 1.2 m and 2.4 m above the ground'],
          ['28 × 24 m', 'Plot modelled with the house'], ['0.8 MB', 'Web model, from a 207 MB Revit file']]
      },
      pool: {
        name: '2-storey house with pool', file: 'pool-house', front: 0, plan: 90, planTall: 0, zoom: 76,
        alt: '3D model of a two-storey house with a swimming pool',
        facts: [['246', 'Revit elements you are looking at'], ['3 levels', 'Ground floor, first floor and roof'],
          ['10 × 14 m', 'Swimming pool, modelled with the site'], ['0.3 MB', 'Web model, from a 129 MB Revit file']]
      }
};
    /* Material names in the models start with one of these keys, e.g. "roof__Tile" */
    const LAYERS = [{ key: 'roof', label: 'Roof' }, { key: 'upper', label: 'First floor' }, { key: 'furn', label: 'Furniture' }];
    const FOV = '14deg';
    const FOV_WIDE = 30, FOV_TIGHT = 4; /* the two ends of the zoom slider, in degrees of lens angle */
    const ORDER = Object.keys(HOUSES);
    const FLAT = 0.004;                 /* height of the model while it is shown as a floor plan */
    const FLAT_SAFE = 0.2;              /* used instead if the camera range below cannot be set */

    let house = null, layers = null;
    let started = false, ready = false, armed = false, inView = false, introOn = false;
    let spinning = false, libReady = null;
    let introTimers = [], scaleRaf = 0, turnRaf = 0, revealTimer = 0, spinRaf = 0, loadT0 = 0, scaleY = 1;
    const spinWanted = !calm;

    /* Compass readout and view cube. Spinning turns the model, not the camera, so both angles count.
       The cube is turned the opposite way to the camera, so the face you see is the side you are looking at. */
    const readout = () => {
      if (!ready) return;
      const o = mv.getCameraOrbit();
      const turn = (o.theta - (mv.turntableRotation || 0)) * 180 / Math.PI;
      const tilt = 90 - o.phi * 180 / Math.PI;
      const az = ((Math.round(turn) % 360) + 360) % 360;
      mvReadout.textContent = `AZ ${String(az).padStart(3, '0')}°  EL ${String(Math.round(tilt)).padStart(2, '0')}°  D ${o.radius.toFixed(1)} m`;
      cubeTilt = -tilt;
      cubeTurn = house.front - turn;
      if (cubeBox) cubeBox.style.transform = `rotateX(${cubeTilt.toFixed(1)}deg) rotateY(${cubeTurn.toFixed(1)}deg)`;
      if (cubeWrap) {
        /* square on to a face: show the quarter-turn arrows round the cube */
        const off = (((turn - house.front) % 90) + 90) % 90;
        const top = tilt > 86;
        cubeWrap.classList.toggle('flat', top || (tilt < 8 && (off < 2 || off > 88)));
        cubeWrap.classList.toggle('flat-top', top);
      }
      /* the word on the top face is turned so it reads upright in this house's plan view */
      if (topWord) {
        const tall = mv.clientWidth < mv.clientHeight;
        topWord.style.transform = `rotate(${house.front - (tall && house.planTall != null ? house.planTall : house.plan)}deg)`;
      }
    };
    const setSpin = on => {
      spinning = on;
      spinBtn.setAttribute('aria-pressed', String(on));
      if (on) mv.setAttribute('auto-rotate', ''); else mv.removeAttribute('auto-rotate');
      cancelAnimationFrame(spinRaf);
      if (on) {
        /* the cube and the compass follow the turning model frame by frame */
        const follow = () => { readout(); spinRaf = requestAnimationFrame(follow); };
        spinRaf = requestAnimationFrame(follow);
      }
    };
    /* Turn the model back to square before a preset view, so Front really is the front */
    const squareUp = instant => {
      cancelAnimationFrame(turnRaf);
      if (!mv.resetTurntableRotation) return;
      const full = Math.PI * 2;
      let from = (mv.turntableRotation || 0) % full;
      if (from > Math.PI) from -= full;
      if (from < -Math.PI) from += full;
      if (instant || calm || Math.abs(from) < 0.002) { mv.resetTurntableRotation(0); readout(); return; }
      const t0 = performance.now();
      const step = now => {
        const t = clamp((now - t0) / 900, 0, 1);
        mv.resetTurntableRotation(from * Math.pow(1 - t, 3));
        readout();
        if (t < 1) turnRaf = requestAnimationFrame(step);
      };
      turnRaf = requestAnimationFrame(step);
    };
    /* The same direction can be written as many angles. Pick the one closest to where the camera is now, so it turns the short way round. */
    const nearest = deg => {
      if (!ready) return deg;
      const now = mv.getCameraOrbit().theta * 180 / Math.PI;
      return deg + Math.round((now - deg) / 360) * 360;
    };
    /* Camera angle for each preset. The plan sits closer on a wide screen than on a tall one. */
    /* A view is named by where the camera sits, as "x,y,z": x is right (+) or left (-), y is up, z is front (+) or back (-).
       "0,0,1" is the front, "1,1,0" the edge above the right side, "1,1,1" the corner above the front right.
       'iso' is the opening view and 'top' the plan. */
    const TOP = '0,1,0';
    const framing = (top, at) => {
      const tall = mv.clientWidth < mv.clientHeight;
      /* a plan turned a quarter away from the way it is normally shown ("at", in degrees) needs more room */
      const usual = tall && house.planTall != null ? house.planTall : house.plan;
      const off = at == null ? 0 : (((at - usual) % 180) + 180) % 180;
      if (top) return tall || (off > 1 && off < 179) ? 105 : 80;
      return tall ? 100 : (house.zoom || 100);    /* a house on a big plot is framed closer on wide screens */
    };
    const view = key => {
      const tall = mv.clientWidth < mv.clientHeight;
      if (key === 'top' || key === TOP) return `${nearest(tall && house.planTall != null ? house.planTall : house.plan)}deg 0deg ${framing(true)}%`;
      if (key === 'iso') return `${nearest(house.front + 52)}deg 62deg ${framing(false)}%`;
      const [x, y, z] = key.split(',').map(Number);
      const round = Math.atan2(x, z) * DEG;
      const down = !y ? 84 : (x && z ? 54.7 : 45);   /* angle from straight above: a side, a corner (true isometric), an edge */
      return `${nearest(house.front + round)}deg ${down}deg ${framing(false)}%`;
    };
    const setView = key => {
      if (key === 'top') key = TOP;
      if (homeBtn) homeBtn.setAttribute('aria-pressed', String(key === 'iso'));
      zones.forEach(zone => {
        const on = zone.dataset.dir === key;
        zone.classList.toggle('on', on);
        if (zone.tagName === 'BUTTON') zone.setAttribute('aria-pressed', String(on));
      });
    };
    const liveLabel = () => `${house.name}, live 3D model`;

    /* The library keeps the camera's near plane very close to the lens, so thin layers flicker when
       seen from far away, and a squashed model is all thin layers. Move it to just in front of the
       model. This reaches into the library's own scene object (model-viewer 4.4.0, kept in assets/vendor). */
    let scene3 = null;
    const findScene = () => {
      for (const key of Object.getOwnPropertySymbols(mv)) {
        const v = mv[key];
        if (v && v.isScene && v.camera && v.boundingSphere) return v;
      }
      return null;
    };
    const tightenDepth = () => {
      if (!scene3) return;
      const cam = scene3.camera;
      const near = Math.max(cam.far / 1000, mv.getCameraOrbit().radius - 1.5 * scene3.boundingSphere.radius);
      if (Math.abs(cam.near - near) < near * 0.01) return;
      cam.near = near;
      cam.updateProjectionMatrix();
      if (scene3.queueRender) scene3.queueRender();
    };

    /* Floor plan to 3D: the model is squashed flat, then grows back to full height */
    const setScaleY = v => { scaleY = v; mv.scale = `1 ${v.toFixed(4)} 1`; };
    const growTo = (to, dur) => {
      cancelAnimationFrame(scaleRaf);
      const from = scaleY, t0 = performance.now();
      const step = now => {
        const t = clamp((now - t0) / dur, 0, 1);
        setScaleY(from + (to - from) * (1 - Math.pow(1 - t, 3)));
        if (t < 1) scaleRaf = requestAnimationFrame(step);
      };
      scaleRaf = requestAnimationFrame(step);
    };
    const clearIntro = () => {
      introTimers.forEach(clearTimeout);
      introTimers = [];
      introOn = false;
      cancelAnimationFrame(scaleRaf);
    };
    const later = (ms, fn) => introTimers.push(setTimeout(fn, ms));

    /* The model as a flat, coloured floor plan seen from straight above */
    const showPlan = () => {
      clearIntro();
      setSpin(false);
      squareUp(true);
      layers.set(['roof', 'upper'], true);
      setScaleY(scene3 ? FLAT : FLAT_SAFE);
      mv.cameraTarget = 'auto auto auto';
      mv.fieldOfView = FOV;
      mv.cameraOrbit = view('top');
      if (mv.jumpCameraToGoal) mv.jumpCameraToGoal();
      setView('top');
      tightenDepth();
      mvStatus.textContent = `${house.name}, floor plan`;
    };
    /* Straight to the finished building */
    const show3D = () => {
      clearIntro();
      layers.set([], true);
      setScaleY(1);
      mvStatus.textContent = liveLabel();
    };
    const playIntro = () => {
      if (!ready) return;
      if (calm) {
        show3D();
        mv.cameraOrbit = view('iso');
        if (mv.jumpCameraToGoal) mv.jumpCameraToGoal();
        setView('iso');
        return;
      }
      showPlan();
      introOn = true;
      later(2000, () => { mvStatus.textContent = 'Walls going up'; mv.cameraOrbit = view('iso'); setView('iso'); growTo(1, 1800); });
      later(3500, () => { if (layers.has('upper')) { mvStatus.textContent = 'First floor on'; layers.set(['roof']); } });
      later(4300, () => { mvStatus.textContent = 'Roof on'; layers.set([]); });
      later(5300, () => { introOn = false; mvStatus.textContent = liveLabel(); setSpin(spinWanted); });
    };
    /* Touching any control ends the intro at the finished building */
    const endIntro = () => { if (introOn) show3D(); };

    const fail = () => {
      clearIntro();
      mvFrame.classList.remove('loading');
      mvStatus.textContent = 'The 3D model could not load. Reload the page, or see the renders above.';
      mvFrame.querySelectorAll('.mv-btn, button.vc-z, .vc-arrow, #mvZoom').forEach(b => { b.disabled = true; });
    };

    /* Show or hide parts of the building by fading their materials.
       A material name starts with its layer keys, e.g. "upper+furn__Oak". */
    function buildLayers() {
      let hidden = new Set();
      const mats = ((mv.model && mv.model.materials) || []).map(m => ({
        m,
        keys: (m.name || '').split('__')[0].split('+'),
        rgba: m.pbrMetallicRoughness.baseColorFactor.slice(),
        mode: m.getAlphaMode ? m.getAlphaMode() : 'OPAQUE',
        k: 1, from: 1, to: 1
      }));
      const paint = x => x.m.pbrMetallicRoughness.setBaseColorFactor([x.rgba[0], x.rgba[1], x.rgba[2], x.rgba[3] * x.k]);
      const settle = x => {
        if (x.to === 1) x.m.setAlphaMode(x.mode);
        else { x.m.setAlphaMode('MASK'); x.m.setAlphaCutoff(0.5); }
      };
      let raf = 0;
      const apply = instant => {
        cancelAnimationFrame(raf);
        const moving = mats.filter(x => {
          x.from = x.k;
          x.to = x.keys.some(key => hidden.has(key)) ? 0 : 1;
          return x.from !== x.to;
        });
        if (instant || calm) { moving.forEach(x => { x.k = x.to; paint(x); settle(x); }); return; }
        moving.forEach(x => x.m.setAlphaMode('BLEND'));
        const t0 = performance.now(), dur = 560;
        const step = now => {
          const t = clamp((now - t0) / dur, 0, 1), e = t * t * (3 - 2 * t);
          moving.forEach(x => { x.k = x.from + (x.to - x.from) * e; paint(x); });
          if (t < 1) { raf = requestAnimationFrame(step); return; }
          moving.forEach(settle);
        };
        raf = requestAnimationFrame(step);
      };
      const syncButtons = () => mvLayers.querySelectorAll('.mv-btn').forEach(b => b.setAttribute('aria-pressed', String(!hidden.has(b.dataset.layer))));
      const has = key => mats.some(x => x.keys.includes(key));

      mvLayers.textContent = '';
      LAYERS.forEach(layer => {
        if (!has(layer.key)) return;
        const btn = document.createElement('button');
        btn.className = 'mv-btn';
        btn.textContent = layer.label;
        btn.dataset.layer = layer.key;
        btn.setAttribute('aria-pressed', 'true');
        btn.addEventListener('click', () => {
          endIntro();
          const show = hidden.has(layer.key);
          if (show) hidden.delete(layer.key); else hidden.add(layer.key);
          /* The first floor cannot float without the roof coming off too */
          if (layer.key === 'upper' && !show) hidden.add('roof');
          if (layer.key === 'roof' && show) hidden.delete('upper');
          syncButtons();
          setSpin(false);
          apply(false);
        });
        mvLayers.append(btn);
      });
      return {
        has,
        set(keys, instant) { hidden = new Set(keys.filter(has)); syncButtons(); apply(!!instant); }
      };
    }

    /* Text, poster and facts for one house */
    const describe = h => {
      mv.setAttribute('alt', h.alt);
      if (posterSmall) posterSmall.srcset = `assets/img/${h.file}-plan-m.webp`;
      if (posterImg) posterImg.src = `assets/img/${h.file}-plan.webp`;
      if (factsBox) {
        Array.from(factsBox.children).forEach((row, i) => {
          const fact = h.facts[i];
          row.hidden = !fact;
          if (!fact) return;
          row.querySelector('dt').textContent = fact[0];
          row.querySelector('dd').textContent = fact[1];
        });
      }
      tabBtns.forEach(b => b.setAttribute('aria-pressed', String(HOUSES[b.dataset.house] === h)));
      /* the arrows on the view say which house they lead to */
      const at = ORDER.findIndex(key => HOUSES[key] === h);
      [[prevBtn, 'mvPrevName', -1, 'Previous house'], [nextBtn, 'mvNextName', 1, 'Next house']].forEach(([btn, nameId, step, words]) => {
        if (!btn) return;
        const other = HOUSES[ORDER[(at + step + ORDER.length) % ORDER.length]];
        btn.setAttribute('aria-label', `${words}: ${other.name}`);
        btn.title = other.name;
        document.getElementById(nameId).textContent = other.name;
      });
    };
    const reveal = () => {
      if (!armed || !inView) return;
      armed = false;
      clearTimeout(revealTimer);
      /* keep the line drawing on screen for a moment, even when the file arrives at once */
      revealTimer = setTimeout(() => {
        mvFrame.classList.remove('loading');
        mvFrame.classList.add('ready');
        playIntro();
      }, Math.max(0, 800 - (performance.now() - loadT0)));
    };
    const begin = () => {
      clearIntro();
      clearTimeout(revealTimer);
      setSpin(false);
      ready = false;
      armed = false;
      mvFrame.classList.remove('ready');
      mvFrame.classList.add('loading');
      mvFrame.querySelectorAll('.mv-btn, button.vc-z, .vc-arrow, #mvZoom').forEach(b => { b.disabled = false; });   /* in case the last model failed */
      mvReadout.textContent = '';
      mvStatus.textContent = 'Loading model… 0%';
      loadT0 = performance.now();
      if (mv.loaded) setScaleY(1);            /* each model is framed at its real height */
      const wanted = house;
      libReady.then(() => { if (wanted === house) mv.src = `assets/models/${house.file}.glb`; }).catch(fail);
    };
    const startViewer = () => {
      if (started) return;
      started = true;
      libReady = import('./assets/vendor/model-viewer.min.js').then(() => {
        /* the models are Draco-compressed; use the decoder that ships with the site */
        customElements.get('model-viewer').dracoDecoderLocation = new URL('assets/vendor/draco/', document.baseURI).href;
      });
      begin();
    };
    const pickHouse = key => {
      const h = HOUSES[key];
      if (!h || h === house) return;
      house = h;
      describe(h);
      if (started) begin();
    };

    mv.addEventListener('progress', e => {
      if (!ready) mvStatus.textContent = `Loading model… ${Math.round((e.detail.totalProgress || 0) * 100)}%`;
    });
    mv.addEventListener('error', fail);
    mv.addEventListener('load', () => {
      if (!house || String(mv.src).indexOf(house.file) < 0) return;
      ready = true;
      if (!scene3) { try { scene3 = findScene(); } catch (e) { scene3 = null; } }
      layers = buildLayers();
      mv.setAttribute('rotation-per-second', '9deg');
      mv.setAttribute('auto-rotate-delay', '1500');
      if (!calm) showPlan();
      armed = true;
      reveal();
    });
    mv.addEventListener('camera-change', () => { tightenDepth(); readout(); syncZoom(); });
    mv.addEventListener('pointerdown', () => { endIntro(); setView(''); });

    /* Camera presets: the viewer glides between them. Plan also lifts the roof and first floor off. */
    const goView = key => {
      if (!ready) return;
      endIntro();
      setView(key);
      setSpin(false);
      squareUp(false);
      if (key === TOP) layers.set(['roof', 'upper']);
      mv.cameraTarget = 'auto auto auto';
      mv.fieldOfView = FOV;
      mv.cameraOrbit = view(key);
      if (calm && mv.jumpCameraToGoal) mv.jumpCameraToGoal();
    };
    if (homeBtn) homeBtn.addEventListener('click', () => goView('iso'));

    /* View cube. Each face is cut into zones: its middle (a button), the strips along its edges and the squares in its
       corners. A zone on one face and its neighbour on the next face share a name, so they light up and work as one. */
    if (cubeBox) {
      const addFace = (cls, word, label, cells) => {
        const face = document.createElement('div');
        face.className = `vc-face vc-${cls}`;
        cells.forEach((dir, i) => {
          const middle = i === 4;
          const zone = document.createElement(middle ? 'button' : 'i');
          zone.className = middle ? 'vc-z vc-c' : 'vc-z';
          zone.dataset.dir = dir.join(',');
          if (middle) {
            zone.type = 'button';
            zone.setAttribute('aria-label', label);
            zone.setAttribute('aria-pressed', 'false');
          } else {
            zone.setAttribute('aria-hidden', 'true');
          }
          face.append(zone);
        });
        const holder = document.createElement('span');
        holder.className = 'vc-word';
        holder.setAttribute('aria-hidden', 'true');
        holder.setAttribute('translate', 'no');
        const text = document.createElement('span');
        text.textContent = word;
        holder.append(text);
        face.append(holder);
        cubeBox.append(face);
        return text;
      };
      /* n: which way the face points (x, z). r: which way its columns run, left to right. */
      [
        { cls: 'front', word: 'Front', n: [0, 1], r: [1, 0] },
        { cls: 'right', word: 'Right', n: [1, 0], r: [0, -1] },
        { cls: 'back', word: 'Back', n: [0, -1], r: [-1, 0] },
        { cls: 'left', word: 'Left', n: [-1, 0], r: [0, 1] }
      ].forEach(f => {
        const cells = [];
        [1, 0].forEach(y => [-1, 0, 1].forEach(col => cells.push([f.n[0] + col * f.r[0], y, f.n[1] + col * f.r[1]])));
        addFace(f.cls, f.word, `${f.word} view`, cells);
      });
      const topCells = [];
      [-1, 0, 1].forEach(row => [-1, 0, 1].forEach(col => topCells.push([col, 1, row])));
      topWord = addFace('top', 'Top', 'Floor plan, seen from above', topCells);
      const under = document.createElement('span');
      under.className = 'vc-face vc-bottom';
      cubeBox.append(under);
      zones = Array.from(cubeBox.querySelectorAll('.vc-z'));

      /* Which zone is under a point on the screen? Worked out by geometry: a line from the eye through that
         point is turned into the cube's own space and met with the cube. (The browser's own answer has dead
         spots on a small, turned cube.) Returns a view name, or null off the cube. */
      const cube = cubeBox.parentElement;
      const EYE = 420;                    /* the perspective distance set on .vc in styles.css */
      const CUT = 0.48;                   /* an edge strip is the outer 26% of a face */
      const pick = (px, py) => {
        const box = cube.getBoundingClientRect();
        const half = box.width / 2;
        const a = cubeTilt / DEG, b = cubeTurn / DEG;
        const local = (x, y, z) => {
          const y1 = y * Math.cos(a) + z * Math.sin(a), z1 = -y * Math.sin(a) + z * Math.cos(a);
          return [x * Math.cos(b) - z1 * Math.sin(b), y1, x * Math.sin(b) + z1 * Math.cos(b)];
        };
        const from = local(0, 0, EYE), way = local(px - box.left - half, py - box.top - half, -EYE);
        let near = -Infinity, far = Infinity;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(way[i]) < 1e-9) {
            if (Math.abs(from[i]) > half) return null;
            continue;
          }
          const t1 = (-half - from[i]) / way[i], t2 = (half - from[i]) / way[i];
          near = Math.max(near, Math.min(t1, t2));
          far = Math.min(far, Math.max(t1, t2));
        }
        if (near > far) return null;
        const x = (from[0] + near * way[0]) / half, up = -(from[1] + near * way[1]) / half, z = (from[2] + near * way[2]) / half;
        if (up < -0.9999 && Math.abs(x) < 0.9999 && Math.abs(z) < 0.9999) return null;   /* the underside */
        const zone = v => (Math.abs(v) > CUT ? Math.sign(v) : 0);
        return `${zone(x)},${Math.max(0, zone(up))},${zone(z)}`;
      };
      const light = key => {
        zones.forEach(zone => zone.classList.toggle('hot', key != null && zone.dataset.dir === key));
        cubeWrap.classList.toggle('aim', key != null);
      };
      const onArrow = e => !!e.target.closest('.vc-arrow');
      let drag = null, dragged = false;
      cubeWrap.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse' || drag) return;
        light(onArrow(e) ? null : pick(e.clientX, e.clientY));
      });
      cubeWrap.addEventListener('pointerleave', () => light(null));

      /* Drag the cube to turn the model. A press that does not move is a click on the zone under it. */
      const onMove = e => {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved) {
          if (Math.hypot(dx, dy) < 4) return;
          drag.moved = true;
          endIntro();
          setSpin(false);
          setView('');
          light(null);
          cubeWrap.classList.add('drag');
        }
        mv.cameraOrbit = `${(drag.theta - dx * 1.4).toFixed(1)}deg ${clamp(drag.phi - dy * 1.4, 0, 88).toFixed(1)}deg ${drag.radius.toFixed(3)}m`;
        if (mv.jumpCameraToGoal) mv.jumpCameraToGoal();
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        cubeWrap.classList.remove('drag');
        dragged = drag.moved;
        drag = null;
        setTimeout(() => { dragged = false; }, 0);   /* the click that follows a drag is not a click on a zone */
      };
      cubeWrap.addEventListener('pointerdown', e => {
        if (!ready || e.button > 0 || drag || onArrow(e)) return;
        const o = mv.getCameraOrbit();
        drag = { x: e.clientX, y: e.clientY, theta: o.theta * DEG, phi: o.phi * DEG, radius: o.radius, moved: false };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
      cubeWrap.addEventListener('click', e => {
        if (dragged || onArrow(e)) return;
        /* a click from the keyboard has no position: it is on the face button that has the focus */
        const zone = e.detail === 0 ? e.target.closest('.vc-z') : null;
        const key = zone ? zone.dataset.dir : (e.detail === 0 ? null : pick(e.clientX, e.clientY));
        if (key) goView(key);
      });

      /* Arrows round the cube, shown when the view is square on to a face: a quarter turn to the next side,
         up to the plan, or down from the plan to the side at the bottom of the screen. */
      const SIDE_KEYS = ['0,0,1', '1,0,0', '0,0,-1', '-1,0,0'];
      const step = (quarter, tilt) => {
        if (!ready) return;
        endIntro();
        setSpin(false);
        const o = mv.getCameraOrbit();
        const from = (o.theta - (mv.turntableRotation || 0)) * DEG - house.front;   /* degrees round from the front */
        const wasTop = o.phi * DEG < 8;
        const toTop = tilt < 0 || (wasTop && !tilt);
        let round = toTop ? from : Math.round(from / 90) * 90;
        round += quarter * 90;
        squareUp(false);
        if (toTop) {
          setView(TOP);
          if (tilt < 0) layers.set(['roof', 'upper']);
        } else {
          setView(SIDE_KEYS[((Math.round(round / 90) % 4) + 4) % 4]);
        }
        mv.cameraTarget = 'auto auto auto';
        mv.fieldOfView = FOV;
        mv.cameraOrbit = `${nearest(house.front + round)}deg ${toTop ? 0 : 84}deg ${framing(toTop, house.front + round)}%`;
        if (calm && mv.jumpCameraToGoal) mv.jumpCameraToGoal();
      };
      [['mvTurnLeft', -1, 0], ['mvTurnRight', 1, 0], ['mvTiltUp', 0, -1], ['mvTiltDown', 0, 1]].forEach(([id, quarter, tilt]) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', () => step(quarter, tilt));
      });
    }

    /* Zoom by narrowing the lens, so the page can still scroll over the viewer.
       The slider runs from the widest lens (0) to the tightest (100) in even steps of magnification. */
    const fovOf = v => FOV_WIDE * Math.pow(FOV_TIGHT / FOV_WIDE, v / 100);
    const sliderOf = fov => 100 * Math.log(fov / FOV_WIDE) / Math.log(FOV_TIGHT / FOV_WIDE);
    let zoomHold = 0;                   /* while the visitor drags the slider, the camera must not move it back */
    const syncZoom = () => {
      if (!zoomIn) return;
      if (ready && performance.now() > zoomHold) zoomIn.value = String(Math.round(clamp(sliderOf(mv.getFieldOfView()), 0, 100)));
      zoomIn.style.setProperty('--v', `${zoomIn.value}%`);
    };
    if (zoomIn) {
      zoomIn.addEventListener('input', () => {
        if (!ready) return;
        endIntro();
        zoomHold = performance.now() + 900;
        mv.fieldOfView = `${fovOf(Number(zoomIn.value)).toFixed(2)}deg`;
        zoomIn.style.setProperty('--v', `${zoomIn.value}%`);
      });
      syncZoom();
    }
    spinBtn.addEventListener('click', () => { endIntro(); setSpin(!spinning); });
    if (replayBtn) replayBtn.addEventListener('click', playIntro);

    tabBtns.forEach(btn => btn.addEventListener('click', () => { pickHouse(btn.dataset.house); startViewer(); }));
    /* Arrows on the view: step to the house before or after this one, going round at the ends */
    const stepHouse = step => {
      const at = ORDER.findIndex(key => HOUSES[key] === house);
      pickHouse(ORDER[(at + step + ORDER.length) % ORDER.length]);
      startViewer();
    };
    if (prevBtn) prevBtn.addEventListener('click', () => stepHouse(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => stepHouse(1));
    /* Controls rest dim. Using one lights its group up for a few seconds. */
    mvFrame.querySelectorAll('.mv-fade').forEach(group => {
      let timer = 0;
      const wake = () => {
        group.classList.add('awake');
        clearTimeout(timer);
        timer = setTimeout(() => group.classList.remove('awake'), 2600);
      };
      ['pointerdown', 'input', 'keydown'].forEach(type => group.addEventListener(type, wake));
    });
    /* Links in the project list and the menu: open the viewer, on that project's house if it names one */
    document.querySelectorAll('a[href="#model"], a[href="#houses"]').forEach(a => a.addEventListener('click', () => {
      if (a.dataset.house) pickHouse(a.dataset.house);
      startViewer();
    }));

    if (mvFrame.requestFullscreen) {
      fullBtn.addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen(); else mvFrame.requestFullscreen().catch(() => {});
      });
      document.addEventListener('fullscreenchange', () => {
        const full = document.fullscreenElement === mvFrame;
        const words = full ? 'Exit full screen' : 'Full screen';
        fullBtn.classList.toggle('on', full);
        fullBtn.setAttribute('aria-label', words);
        fullBtn.title = words;
        mvFrame.toggleAttribute('data-lenis-prevent', full);
        if (full) mv.removeAttribute('disable-zoom'); else mv.setAttribute('disable-zoom', '');
      });
    } else {
      fullBtn.hidden = true;
    }

    pickHouse(tabBtns.length ? tabBtns[0].dataset.house : Object.keys(HOUSES)[0]);

    /* Load the viewer when the visitor is close; play the plan-to-3D intro once it is on screen */
    if ('IntersectionObserver' in window) {
      const nearIO = new IntersectionObserver(entries => {
        if (entries.some(en => en.isIntersecting)) { startViewer(); nearIO.disconnect(); }
      }, { rootMargin: '700px 0px' });
      nearIO.observe(modelSec);
      new IntersectionObserver(entries => {
        inView = entries.some(en => en.isIntersecting);
        if (inView) reveal();
      }, { threshold: 0.5 }).observe(mvFrame);
    } else {
      inView = true;
      startViewer();
    }
    window.siteViewer = { pickHouse, showPlan, playIntro };   /* handy in the browser console */
  }

  /* ---------- Copy email ---------- */
  const copyBtn = document.getElementById('copyBtn');
  const copyStatus = document.getElementById('copyStatus');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const label = copyBtn.textContent;
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.email);
        copyBtn.textContent = 'Copied';
        if (copyStatus) copyStatus.textContent = 'Email address copied';
      } catch (err) {
        /* Older browsers, or the clipboard is blocked: copy through a hidden text box instead */
        const box = document.createElement('textarea');
        box.value = copyBtn.dataset.email;
        box.setAttribute('readonly', '');
        box.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
        document.body.append(box);
        box.select();
        let done = false;
        try { done = document.execCommand('copy'); } catch (e) { /* no clipboard at all */ }
        box.remove();
        copyBtn.focus();
        copyBtn.textContent = done ? 'Copied' : 'Could not copy. Use the email button';
        if (done && copyStatus) copyStatus.textContent = 'Email address copied';
      }
      setTimeout(() => { copyBtn.textContent = label; if (copyStatus) copyStatus.textContent = ''; }, 1800);
    });
  }

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  buildRuler();
  onFrame();
})();
