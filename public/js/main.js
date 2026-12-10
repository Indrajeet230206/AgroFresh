/* ================================================================
   AgroFresh — main.js
   Material You interaction layer
   ================================================================ */
(function () {
  'use strict';

  /* ── Nav burger ─────────────────────────────────────────── */
  const burger   = document.getElementById('navBurger');
  const navLinks = document.getElementById('navLinks');

  if (burger && navLinks) {
    burger.addEventListener('click', () => {
      const open = navLinks.classList.toggle('is-open');
      burger.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', e => {
      if (!burger.contains(e.target) && !navLinks.contains(e.target)) {
        navLinks.classList.remove('is-open');
        burger.classList.remove('open');
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        navLinks.classList.remove('is-open');
        burger.classList.remove('open');
      }
    });
  }

  /* ── Navbar & Layered Parallax Scroll ───────────────────── */
  const navbar      = document.querySelector('.navbar');
  const heroWrap    = document.querySelector('.hm-hero-wrap');
  const catbarWrap  = document.querySelector('.pl-catbar-wrap');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scrollTicking = false;

  const updateScrollLayers = () => {
    scrollTicking = false;
    const y = window.scrollY || window.pageYOffset || 0;

    if (navbar) navbar.classList.toggle('scrolled', y > 8);

    if (catbarWrap) {
      const navH = navbar ? navbar.offsetHeight : 62;
      catbarWrap.classList.toggle('is-stuck', catbarWrap.getBoundingClientRect().top <= navH + 2);
    }

    if (!reduceMotion) {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const pageProgress = Math.min(Math.max(y / maxScroll, 0), 1);
      document.documentElement.style.setProperty('--px-page', pageProgress.toFixed(4));

      if (heroWrap) {
        const heroSpan = Math.max(heroWrap.offsetHeight + 80, 320);
        const heroProgress = Math.min(Math.max(y / heroSpan, 0), 1);
        heroWrap.style.setProperty('--px-hero', heroProgress.toFixed(4));
      }
    }
  };

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollLayers);
    }
  }, { passive: true });
  updateScrollLayers();

  /* ── Active nav link ────────────────────────────────────── */
  const currentPath = window.location.pathname;
  document.querySelectorAll('.nav-links a').forEach(a => {
    if (a.getAttribute('href') === currentPath) a.classList.add('is-active');
  });

  /* ── Category pill sync from URL ────────────────────────── */
  const cat = new URLSearchParams(window.location.search).get('category');
  if (cat) {
    document.querySelectorAll('.cat-pill').forEach(p => {
      const match = (p.getAttribute('href') || '').includes(`category=${cat}`);
      p.classList.toggle('active', match);
    });
  }

  /* ── Toast system ───────────────────────────────────────── */
  const toastContainer = document.createElement('div');
  toastContainer.id = 'toast-container';
  document.body.appendChild(toastContainer);

  window.showToast = function (msg, type = 'success', ms = 3500) {
    const t = document.createElement('div');
    const iconSvg = type === 'success'
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
    t.className = `toast toast-${type === 'success' ? 's' : 'e'}`;
    t.innerHTML = iconSvg;
    const span = document.createElement('span');
    span.textContent = msg;
    t.appendChild(span);
    toastContainer.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      t.addEventListener('animationend', () => t.remove(), { once: true });
    }, ms);
  };

  /* Auto-fire flash messages as toasts (skip on browser back/forward restores) */
  const navEntry = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  const isBackForward = navEntry && navEntry.type === 'back_forward';
  document.querySelectorAll('.flash-data-item').forEach((el, idx) => {
    const msg = el.dataset.message;
    const type = el.dataset.type;
    el.remove();
    if (msg && !isBackForward) {
      setTimeout(() => showToast(msg, type), 350 + idx * 180);
    }
  });

  window.addEventListener('pagehide', () => {
    toastContainer.innerHTML = '';
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted) toastContainer.innerHTML = '';
  });

  /* Auto-dismiss flash banners */
  document.querySelectorAll('.flash').forEach(el => {
    setTimeout(() => {
      el.style.transition = 'opacity .4s ease, transform .4s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => el.remove(), 420);
    }, 4500);
  });

  /* ── M3 Confirm dialog ──────────────────────────────────── */
  window.m3Confirm = function (msg, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'm3-overlay';
    overlay.innerHTML = `
      <div class="m3-dialog" role="dialog" aria-modal="true">
        <div class="m3-dialog-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>
        <h3>Are you sure?</h3>
        <p>${msg}</p>
        <div class="m3-dialog-btns">
          <button class="btn btn-ghost" id="m3-cancel">Cancel</button>
          <button class="btn btn-danger" id="m3-ok">Delete</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.querySelector('#m3-cancel').addEventListener('click', close);
    overlay.querySelector('#m3-ok').addEventListener('click', () => { close(); onConfirm(); });
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
    });
  };

  /* Hook confirm to data-confirm forms */
  document.querySelectorAll('form[data-confirm]').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      window.m3Confirm(form.dataset.confirm || 'This cannot be undone.', () => form.submit());
    });
  });

  /* ── File input preview ─────────────────────────────────── */
  document.querySelectorAll('input[type="file"][data-preview]').forEach(input => {
    const preview = document.getElementById(input.dataset.preview);
    if (!preview) return;
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file || !file.type.startsWith('image/')) return;
      preview.src = URL.createObjectURL(file);
      preview.style.display = 'block';
    });
  });

  /* Update file zone label & drag state on selection */
  document.querySelectorAll('.file-zone input[type="file"]').forEach(input => {
    const zone = input.closest('.file-zone');
    const label = zone?.querySelector('.file-zone-label');
    input.addEventListener('change', () => {
      if (label && input.files?.[0]) {
        label.textContent = input.files[0].name;
        label.style.color = 'var(--md-pri-700)';
      }
    });
    if (zone) {
      ['dragenter', 'dragover'].forEach(evt =>
        input.addEventListener(evt, () => zone.classList.add('is-dragover'))
      );
      ['dragleave', 'drop'].forEach(evt =>
        input.addEventListener(evt, () => zone.classList.remove('is-dragover'))
      );
    }
  });

  /* ── Quantity input & stepper guard ─────────────────────── */
  document.querySelectorAll('.qty-input').forEach(input => {
    const normalizeQty = (allowEmpty) => {
      const raw = input.value.trim();
      if (allowEmpty && raw === '') return;
      const max = parseInt(input.getAttribute('max'), 10);
      let v = parseInt(raw, 10);
      if (isNaN(v) || v < 1) v = 1;
      if (!isNaN(max) && v > max) v = max;
      input.value = String(v);
    };

    input.addEventListener('input', () => normalizeQty(true));
    input.addEventListener('change', () => normalizeQty(false));
    input.addEventListener('blur', () => normalizeQty(false));

    const form = input.closest('form');
    if (form) {
      form.addEventListener('submit', () => normalizeQty(false));
    }
  });

  document.querySelectorAll('[data-qty-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const stepper = btn.closest('.qty-stepper');
      const input = stepper && stepper.querySelector('.qty-input');
      if (!input) return;
      const step = parseInt(btn.dataset.qtyStep, 10) || 0;
      const max = parseInt(input.getAttribute('max'), 10);
      let v = parseInt(input.value, 10);
      if (isNaN(v) || v < 1) v = 1;
      v += step;
      if (v < 1) v = 1;
      if (!isNaN(max) && v > max) v = max;
      input.value = String(v);
    });
  });

  /* ── Scroll reveal (staggered cards) ────────────────────── */
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.animationPlayState = 'running';
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.07, rootMargin: '0px 0px -28px 0px' });

    document.querySelectorAll('.product-card, .stat-card, .order-card').forEach((el, i) => {
      el.style.animationDelay = `${i * 0.045}s`;
      el.style.animationPlayState = 'paused';
      obs.observe(el);
    });
  }

  /* ── Table rows: clickable via data-href ────────────────── */
  document.querySelectorAll('.data-table tbody tr[data-href]').forEach(row => {
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => { window.location.href = row.dataset.href; });
  });

  /* ── Product listing: sort & click ──────────────────────── */
  const plList = document.getElementById('plList');
  if (plList) {
    plList.dataset.view = 'grid';
    const originalOrder = Array.from(plList.querySelectorAll('.pl-row'));
    const sortSelect    = document.getElementById('plSortSelect');
    const SORT_KEY      = 'agrofresh:plSort';

    function applySort(val) {
      let rows;
      if (val === 'popular') {
        rows = originalOrder.slice();
      } else {
        rows = Array.from(plList.querySelectorAll('.pl-row')).sort((a, b) => {
          if (val === 'price-asc')  return parseFloat(a.dataset.price) - parseFloat(b.dataset.price);
          if (val === 'price-desc') return parseFloat(b.dataset.price) - parseFloat(a.dataset.price);
          if (val === 'name-asc')   return a.dataset.name.localeCompare(b.dataset.name);
          if (val === 'name-desc')  return b.dataset.name.localeCompare(a.dataset.name);
          return 0;
        });
      }
      rows.forEach(row => plList.appendChild(row));
    }

    let savedSort = 'popular';
    try {
      savedSort = localStorage.getItem(SORT_KEY) || 'popular';
    } catch (e) { /* localStorage unavailable — fall back to defaults */ }

    if (sortSelect) {
      sortSelect.value = savedSort;
      if (savedSort !== 'popular') applySort(savedSort);
      sortSelect.addEventListener('change', () => {
        applySort(sortSelect.value);
        try { localStorage.setItem(SORT_KEY, sortSelect.value); } catch (e) {}
      });
    }
  }

  /* ── Clickable product rows across all listing grids ────── */
  document.querySelectorAll('.pl-list .pl-row[data-href]').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('a, button, .pl-add-form')) return;
      window.location.href = row.dataset.href;
    });
    row.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('a, button, .pl-add-form')) {
        e.preventDefault();
        window.location.href = row.dataset.href;
      }
    });
  });

  /* ── Saved delivery address quick-pick in cart ──────────── */
  const addressTextarea = document.getElementById('address');
  const addrChips = document.querySelectorAll('.saved-addr-chip[data-address]');
  if (addressTextarea && addrChips.length > 0) {
    addrChips[0].classList.add('is-selected');
    addrChips.forEach(chip => {
      chip.addEventListener('click', () => {
        addressTextarea.value = chip.dataset.address;
        addrChips.forEach(c => c.classList.remove('is-selected'));
        chip.classList.add('is-selected');
      });
    });
  }

})();
