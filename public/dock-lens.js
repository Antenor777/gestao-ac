// dock-lens.js — shared sliding lens + swipe gestures

function initDockLens() {
  const dock = document.querySelector('.bottom-nav');
  if (!dock) return;

  let lens = dock.querySelector('.dock-lens');
  if (!lens) {
    lens = document.createElement('div');
    lens.className = 'dock-lens';
    dock.insertBefore(lens, dock.firstChild);
  }

  const items = Array.from(dock.querySelectorAll('.nav-item'));
  if (!items.length) return;

  // --- cached geometry (avoid getBoundingClientRect during drag) ---
  let geo = null;
  function cacheGeo() {
    const dr = dock.getBoundingClientRect();
    geo = {
      dockLeft: dr.left,
      dockWidth: dr.width,
      items: items.map(el => {
        const r = el.getBoundingClientRect();
        return { left: r.left - dr.left, width: r.width, center: r.left + r.width / 2 };
      })
    };
  }

  function snapLens(target) {
    if (!target) return;
    const idx = items.indexOf(target);
    if (idx < 0 || !geo) { cacheGeo(); return snapLens(target); }
    const g = geo.items[idx];
    lens.classList.add('snap');
    lens.style.transform = 'translate3d(' + g.left + 'px,0,0)';
    lens.style.width = g.width + 'px';
  }

  function placeLens(target) {
    if (!target) return;
    cacheGeo();
    const idx = items.indexOf(target);
    if (idx < 0) return;
    const g = geo.items[idx];
    lens.classList.remove('snap');
    lens.style.transform = 'translate3d(' + g.left + 'px,0,0)';
    lens.style.width = g.width + 'px';
  }

  function getActive() {
    return items.find(i => i.classList.contains('active')) || items[0];
  }

  placeLens(getActive());
  window.addEventListener('resize', () => placeLens(getActive()));
  window._moveLens = function() { snapLens(getActive()); };

  // --- dock drag ---
  let dragging = false;
  let startX = 0;
  let activeIdx = -1;
  let rafId = 0;
  let pendingX = 0;

  function nearestIdx(cx) {
    let best = 0, bestDist = Infinity;
    for (let i = 0; i < geo.items.length; i++) {
      const d = Math.abs(cx - (geo.dockLeft + geo.items[i].left + geo.items[i].width / 2));
      if (d < bestDist) { bestDist = d; best = i; }
    }
    return best;
  }

  dock.addEventListener('touchstart', function(e) {
    startX = e.touches[0].clientX;
    dragging = false;
    activeIdx = -1;
    cacheGeo();
    lens.classList.remove('snap');
  }, { passive: true });

  dock.addEventListener('touchmove', function(e) {
    const cx = e.touches[0].clientX;
    if (!dragging && Math.abs(cx - startX) > 6) dragging = true;
    if (!dragging || !geo) return;

    pendingX = cx;
    if (!rafId) {
      rafId = requestAnimationFrame(function() {
        rafId = 0;
        if (!geo) return;
        const lensW = geo.items[0].width;
        const pad = 4;
        const maxX = geo.dockWidth - lensW - pad;
        let lx = pendingX - geo.dockLeft - lensW / 2;
        if (lx < pad) lx = pad;
        else if (lx > maxX) lx = maxX;
        lens.style.transform = 'translate3d(' + lx + 'px,0,0)';
        lens.style.width = lensW + 'px';

        const hit = nearestIdx(pendingX);
        if (hit !== activeIdx) {
          if (activeIdx >= 0) items[activeIdx].classList.remove('active');
          items[hit].classList.add('active');
          activeIdx = hit;
        }
      });
    }
  }, { passive: true });

  dock.addEventListener('touchend', function(e) {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (!dragging) return;
    dragging = false;

    const target = activeIdx >= 0 ? items[activeIdx] : getActive();
    snapLens(target);

    const id = target.id.replace('nav-', '');
    if (typeof NAV_URLS !== 'undefined' && NAV_URLS[id]) {
      window.location.href = NAV_URLS[id];
    } else if (typeof showPage === 'function') {
      showPage(id);
    }
  });

  // --- content area swipe ---
  let swX = null, swY = null, swDock = false;
  document.addEventListener('touchstart', function(e) {
    swDock = !!e.target.closest('.bottom-nav');
    swX = e.touches[0].clientX;
    swY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchend', function(e) {
    if (swX === null || swDock) { swX = null; return; }
    const dx = e.changedTouches[0].clientX - swX;
    const dy = e.changedTouches[0].clientY - swY;
    swX = null;
    if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.7) return;

    var order = (typeof NAV_ORDER !== 'undefined') ? NAV_ORDER : [];
    var cur = '';
    for (var k = 0; k < order.length; k++) {
      var el = document.getElementById('nav-' + order[k]);
      if (el && el.classList.contains('active')) { cur = order[k]; break; }
    }
    if (!cur) return;
    var idx = order.indexOf(cur);
    var next = dx < 0 ? idx + 1 : idx - 1;
    if (next < 0 || next >= order.length) return;
    var dest = order[next];
    if (typeof NAV_URLS !== 'undefined' && NAV_URLS[dest]) {
      window.location.href = NAV_URLS[dest];
    } else if (typeof showPage === 'function') {
      showPage(dest);
    }
  });
}
