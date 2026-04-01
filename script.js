'use strict';

/* ═══════════════════════════════════════════════
   SCROLL-DRIVEN VIDEO  (canvas + seek-lock)
═══════════════════════════════════════════════ */
(function () {
  const wrapper   = document.getElementById('heroWrapper');
  const video     = document.getElementById('heroVideo');
  const fill      = document.getElementById('videoProgressFill');
  const indicator = document.getElementById('scrollIndicator');

  if (!wrapper || !video) return;

  const SCROLL_MULTIPLIER = 1.5;

  // ── Replace <video> display with a <canvas> ──────────────────────────────
  // Canvas keeps the last decoded frame visible while the next one loads,
  // eliminating the blank/flash that makes scrubbing look shattered.
  const canvas = document.createElement('canvas');
  canvas.className      = video.className;
  canvas.style.cssText  = video.style.cssText;
  canvas.setAttribute('aria-hidden', 'true');
  video.parentNode.insertBefore(canvas, video);

  // Keep video in DOM (needed for seeking) but invisible
  video.style.opacity       = '0';
  video.style.pointerEvents = 'none';
  video.style.position      = 'absolute';

  const ctx = canvas.getContext('2d', { alpha: false });

  function sizeCanvas() {
    const r       = canvas.getBoundingClientRect();
    canvas.width  = Math.round(r.width  * devicePixelRatio);
    canvas.height = Math.round(r.height * devicePixelRatio);
  }

  // ── Setup ────────────────────────────────────────────────────────────────
  let duration = 0;

  function setup() {
    duration = video.duration || 0;
    wrapper.style.height = `${window.innerHeight * (1 + SCROLL_MULTIPLIER)}px`;
    sizeCanvas();
    drawFrame();
  }

  video.addEventListener('loadedmetadata', setup);
  window.addEventListener('resize', () => { setup(); });
  if (video.readyState >= 1) setup();

  function drawFrame() {
    if (canvas.width && canvas.height && video.readyState >= 2) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
  }

  // ── Seek-lock ────────────────────────────────────────────────────────────
  // Only one seek in-flight at a time. While busy we store the *latest*
  // requested time and process it the moment the current seek finishes.
  // This stops the decoder queue from piling up and stalling.
  let seeking  = false;
  let nextTime = null;

  function seekTo(time) {
    time = Math.max(0, Math.min(duration, time));
    if (Math.abs(video.currentTime - time) < 0.001) return;

    if (seeking) {
      nextTime = time;   // overwrite — only the latest matters
      return;
    }

    seeking = true;
    video.currentTime = time;
  }

  video.addEventListener('seeked', () => {
    drawFrame();         // paint freshly decoded frame onto canvas
    seeking = false;

    if (nextTime !== null) {
      const t  = nextTime;
      nextTime = null;
      seekTo(t);         // drain the queue (one level deep is enough)
    }
  });

  // ── Scroll → seek ────────────────────────────────────────────────────────
  function onScroll() {
    if (!duration) return;

    const wrapperTop = wrapper.getBoundingClientRect().top + window.scrollY;
    const scrollEnd  = wrapperTop + wrapper.offsetHeight - window.innerHeight;
    const progress   = Math.min(1, Math.max(0,
      (window.scrollY - wrapperTop) / (scrollEnd - wrapperTop)
    ));

    seekTo(progress * duration);

    if (fill) fill.style.width = `${progress * 100}%`;

    if (indicator) {
      indicator.style.opacity       = progress > 0.02 ? '0' : '1';
      indicator.style.pointerEvents = progress > 0.02 ? 'none' : 'auto';
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();


/* ═══════════════════════════════════════════════
   NAV — scroll state
═══════════════════════════════════════════════ */
(function () {
  const nav = document.getElementById('nav');
  if (!nav) return;

  let lastY = 0;
  let ticking = false;

  function update() {
    ticking = false;
    const y = window.scrollY;
    nav.classList.toggle('scrolled', y > 20);
    lastY = y;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(update);
      ticking = true;
    }
  }, { passive: true });

  update();
})();


/* ═══════════════════════════════════════════════
   MOBILE NAV BURGER
═══════════════════════════════════════════════ */
(function () {
  const burger = document.getElementById('navBurger');
  const nav    = document.getElementById('nav');
  if (!burger || !nav) return;

  // Build mobile menu on first open
  let menu = null;

  burger.addEventListener('click', () => {
    if (!menu) {
      menu = document.createElement('div');
      menu.className = 'mobile-menu';
      menu.innerHTML = `
        <a href="#features">Features</a>
        <a href="#docs">Docs</a>
        <a href="#cases">Cases</a>
        <a href="#book" class="btn btn-primary" style="align-self:center;margin-top:8px;">Book a Call</a>
      `;
      // Inject styles
      const style = document.createElement('style');
      style.textContent = `
        .mobile-menu {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 16px 24px 24px;
          background: rgba(4,4,10,.97);
          backdrop-filter: blur(20px);
          border-bottom: 1px solid rgba(255,255,255,.08);
          animation: slideDown .22s cubic-bezier(0.16,1,0.3,1);
        }
        .mobile-menu a {
          padding: 12px 16px;
          font-size: 15px;
          font-weight: 500;
          color: #8892aa;
          border-radius: 10px;
          transition: color .15s, background .15s;
        }
        .mobile-menu a:hover { color: #f0f4ff; background: rgba(255,255,255,.05); }
        @keyframes slideDown { from { opacity:0; transform:translateY(-12px); } to { opacity:1; transform:none; } }
      `;
      document.head.appendChild(style);
      nav.appendChild(menu);
    } else {
      menu.remove();
      menu = null;
    }
  });

  // Close on link click
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a') && menu) {
      menu.remove();
      menu = null;
    }
  });
})();


/* ═══════════════════════════════════════════════
   DOCS TABS
═══════════════════════════════════════════════ */
(function () {
  const tabs   = document.querySelectorAll('.docs-tab');
  const panels = document.querySelectorAll('.docs-panel');
  if (!tabs.length) return;

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const id = tab.dataset.tab;

      tabs.forEach(t => t.classList.remove('docs-tab--active'));
      panels.forEach(p => p.classList.remove('docs-panel--active'));

      tab.classList.add('docs-tab--active');
      const panel = document.getElementById(`tab-${id}`);
      if (panel) panel.classList.add('docs-panel--active');
    });
  });
})();


/* ═══════════════════════════════════════════════
   COPY BUTTONS
═══════════════════════════════════════════════ */
(function () {
  const snippets = {
    rest: `POST https://api.lumenos.io/v1/nodes/{nodeId}/command\nAuthorization: Bearer <API_KEY>\nContent-Type: application/json\n\n{\n  "command": "SET_BRIGHTNESS",\n  "payload": {\n    "level": 75,\n    "transition_ms": 2000\n  }\n}`,
    mqtt: `SUBSCRIBE lumenos/nodes/+/telemetry\n\n// Incoming message payload\n{\n  "node_id": "lmp_042f8a1c",\n  "ts": 1743515353412,\n  "voltage_v": 231.4,\n  "current_a": 0.87,\n  "power_w": 201.3,\n  "lux": 4200,\n  "temp_c": 42.1,\n  "status": "NOMINAL"\n}`,
    sdk:  `import { LumenOS } from '@lumenos/sdk';\n\nconst client = new LumenOS({\n  apiKey: process.env.LUMENOS_API_KEY\n});\n\nclient.nodes.on('telemetry', (data) => {\n  console.log(\`Node \${data.nodeId}: \${data.power_w}W\`);\n});\n\nawait client.zones.command('zone_downtown', {\n  command: 'SET_BRIGHTNESS',\n  payload: { level: 60, transition_ms: 3000 }\n});`
  };

  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key  = btn.dataset.copy;
      const text = snippets[key] || '';
      navigator.clipboard.writeText(text).then(() => {
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = 'Copy';
          btn.classList.remove('copied');
        }, 1800);
      });
    });
  });
})();


/* ═══════════════════════════════════════════════
   REVEAL ON SCROLL (Intersection Observer)
═══════════════════════════════════════════════ */
(function () {
  const els = document.querySelectorAll('[data-reveal]');
  if (!els.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        // Stagger siblings within the same parent
        const siblings = entry.target.parentElement
          ? [...entry.target.parentElement.querySelectorAll('[data-reveal]')]
          : [];
        const idx = siblings.indexOf(entry.target);
        const delay = idx * 80;

        setTimeout(() => {
          entry.target.classList.add('revealed');
        }, delay);

        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.12,
    rootMargin: '0px 0px -40px 0px'
  });

  els.forEach(el => observer.observe(el));
})();


/* ═══════════════════════════════════════════════
   SMOOTH ANCHOR SCROLL (offset for fixed nav)
═══════════════════════════════════════════════ */
(function () {
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href').slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();

      const navH = document.getElementById('nav')?.offsetHeight || 68;
      const top  = target.getBoundingClientRect().top + window.scrollY - navH;

      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
})();
