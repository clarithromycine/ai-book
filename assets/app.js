/* 站点交互：主题、目录高亮、移动端抽屉、图片灯箱、搜索、代码复制 */
(function () {
  'use strict';

  var doc = document;
  var root = doc.body.getAttribute('data-root') || '';
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };

  /* ------------------------- 主题 ------------------------- */
  var themeBtn = $('#themeBtn');
  function isDark() { return doc.documentElement.classList.contains('dark'); }
  function syncTheme() { if (themeBtn) themeBtn.setAttribute('aria-pressed', isDark() ? 'true' : 'false'); }
  syncTheme();
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      doc.documentElement.classList.toggle('dark');
      try { localStorage.setItem('book-theme', isDark() ? 'dark' : 'light'); } catch (e) {}
      syncTheme();
    });
  }

  /* ------------------------- 移动端目录抽屉 ------------------------- */
  var menuBtn = $('#menuBtn');
  var scrim = $('#scrim');
  function setSidebar(open) {
    doc.body.classList.toggle('sidebar-open', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      setSidebar(!doc.body.classList.contains('sidebar-open'));
    });
  }
  $$('[data-close-sidebar]').forEach(function (el) {
    el.addEventListener('click', function () { setSidebar(false); });
  });

  /* 左侧目录：让当前章节在目录中可见（页面加载时不要在顶部，切换章节也保持定位） */
  var sideBar = $('#sidebar');
  function centerActiveInSidebar(smooth) {
    if (!sideBar) return;
    var act = $('.side-link.is-active, .side-part-title.is-active, .side-top-link.is-active', sideBar);
    if (!act) return;
    var box = sideBar.getBoundingClientRect();
    var r = act.getBoundingClientRect();
    if (!box.height) return;
    var target = sideBar.scrollTop + (r.top - box.top) - (box.height * 0.36 - r.height / 2);
    var max = sideBar.scrollHeight - sideBar.clientHeight;
    target = Math.max(0, Math.min(max, target));
    if (smooth && typeof sideBar.scrollTo === 'function') {
      sideBar.scrollTo({ top: target, behavior: 'smooth' });
    } else {
      sideBar.scrollTop = target;
    }
  }
  centerActiveInSidebar(false);
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      if (!doc.body.classList.contains('sidebar-open')) centerActiveInSidebar(false);
    });
  }

  /* ------------------------- 滚动：顶部栏 / 进度 / 目录高亮 / 回顶 ------------------------- */
  var topbar = $('#topbar');
  var progressBar = $('#progressBar');
  var toTop = $('#toTop');
  var tocLinks = $$('[data-toc-id]');
  var headingIds = [];
  tocLinks.forEach(function (a) {
    if (a.closest('.toc-mobile')) return;
    var id = a.getAttribute('data-toc-id');
    if (headingIds.indexOf(id) === -1) headingIds.push(id);
  });
  var headings = headingIds
    .map(function (id) { return { id: id, el: doc.getElementById(id) }; })
    .filter(function (h) { return h.el; });
  var activeId = null;

  function spy(y) {
    if (!headings.length) return;
    var current = headings[0].id;
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].el.getBoundingClientRect().top <= 130) current = headings[i].id;
      else break;
    }
    if (window.innerHeight + y >= doc.documentElement.scrollHeight - 6) {
      current = headings[headings.length - 1].id;
    }
    if (current === activeId) return;
    activeId = current;
    tocLinks.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('data-toc-id') === activeId);
    });
    var act = tocLinks.filter(function (a) {
      return a.getAttribute('data-toc-id') === activeId && a.closest('.toc');
    })[0];
    if (act) {
      var box = act.closest('.toc');
      var r = act.getBoundingClientRect();
      var br = box.getBoundingClientRect();
      if (r.top < br.top + 48) box.scrollTop -= br.top + 48 - r.top;
      else if (r.bottom > br.bottom - 24) box.scrollTop += r.bottom - (br.bottom - 24);
    }
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY || window.pageYOffset || 0;
      if (topbar) topbar.classList.toggle('is-scrolled', y > 8);
      if (progressBar) {
        var h = doc.documentElement.scrollHeight - window.innerHeight;
        progressBar.style.width = (h > 0 ? Math.min(100, Math.max(0, (y / h) * 100)) : 0) + '%';
      }
      if (toTop) toTop.classList.toggle('is-visible', y > 720);
      spy(y);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ------------------------- 图片灯箱 ------------------------- */
  var closeLightbox = null;
  var figures = $$('.prose figure img');
  if (figures.length) {
    var lb = doc.createElement('div');
    lb.className = 'lightbox';
    lb.hidden = true;
    lb.innerHTML =
      '<button class="lightbox-close" type="button" aria-label="关闭预览">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
      '</button><div class="lightbox-body"><img alt=""><p class="lightbox-cap"></p></div>';
    doc.body.appendChild(lb);
    var lbImg = $('img', lb);
    var lbCap = $('.lightbox-cap', lb);
    var lbZoomed = false;

    var openLb = function (src, alt, cap) {
      lbImg.src = src;
      lbImg.alt = alt || '';
      lbCap.textContent = cap || '';
      lb.hidden = false;
      lbZoomed = false;
      lb.classList.remove('is-zoomed');
      doc.body.classList.add('no-scroll');
    };
    closeLightbox = function () {
      lb.hidden = true;
      lb.classList.remove('is-zoomed');
      lbImg.removeAttribute('src');
      doc.body.classList.remove('no-scroll');
    };
    figures.forEach(function (img) {
      img.classList.add('zoomable');
      img.addEventListener('click', function () {
        var fig = img.closest('figure');
        var cap = fig && fig.querySelector('figcaption');
        openLb(img.currentSrc || img.src, img.alt, cap ? cap.textContent.trim() : '');
      });
    });
    lb.addEventListener('click', function (e) {
      if (e.target.closest('.lightbox-close')) return closeLightbox();
      if (e.target === lbImg) {
        lbZoomed = !lbZoomed;
        lb.classList.toggle('is-zoomed', lbZoomed);
        if (!lbZoomed) lb.scrollTop = 0;
        return;
      }
      if (e.target === lb || e.target.classList.contains('lightbox-body')) closeLightbox();
    });
  }

  /* ------------------------- 代码块复制 ------------------------- */
  $$('.prose pre.code-block').forEach(function (pre) {
    var wrap = doc.createElement('div');
    wrap.className = 'code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = '复制';
    wrap.appendChild(btn);
    btn.addEventListener('click', function () {
      var code = pre.innerText || '';
      var done = function () {
        btn.textContent = '已复制';
        btn.classList.add('is-done');
        setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('is-done');
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done).catch(fallbackCopy);
      } else fallbackCopy();
      function fallbackCopy() {
        var ta = doc.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        doc.body.appendChild(ta);
        ta.select();
        try { doc.execCommand('copy'); done(); } catch (e) {}
        ta.remove();
      }
    });
  });

  /* ------------------------- 搜索 ------------------------- */
  var searchOverlay = $('#searchOverlay');
  var searchInput = $('#searchInput');
  var resultsEl = $('#searchResults');
  var indexReady = false;
  var indexLoading = false;
  var indexPending = [];
  var selected = -1;
  var currentResults = [];
  var currentTerms = [];
  var initialResultsHtml = resultsEl ? resultsEl.innerHTML : '';

  function loadIndex(cb) {
    if (indexReady) return cb();
    indexPending.push(cb);
    if (indexLoading) return;
    indexLoading = true;
    var s = doc.createElement('script');
    s.src = root + 'assets/search-index.js';
    s.onload = function () {
      indexReady = true;
      indexLoading = false;
      var q = indexPending.splice(0);
      q.forEach(function (fn) { fn(); });
    };
    s.onerror = function () {
      indexLoading = false;
      if (resultsEl) resultsEl.innerHTML = '<p class="sr-empty">搜索索引加载失败，请刷新页面重试。</p>';
    };
    doc.head.appendChild(s);
  }

  function escHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function hl(text, terms) {
    var out = escHtml(text);
    terms.forEach(function (t) {
      if (!t) return;
      out = out.replace(new RegExp(escRe(escHtml(t)), 'gi'), function (m) { return '<mark>' + m + '</mark>'; });
    });
    return out;
  }

  function snippet(r, terms) {
    var x = r.x || '';
    var lower = x.toLowerCase();
    var idx = -1;
    terms.forEach(function (t) {
      var i = lower.indexOf(t);
      if (i !== -1 && (idx === -1 || i < idx)) idx = i;
    });
    if (idx === -1) {
      var head = x.slice(0, 120);
      return { text: head + (x.length > 120 ? '…' : ''), term: (terms[0] || '').toLowerCase() };
    }
    var start = Math.max(0, idx - 34);
    var end = Math.min(x.length, idx + 110);
    return {
      text: (start > 0 ? '…' : '') + x.slice(start, end) + (end < x.length ? '…' : ''),
      term: '',
    };
  }

  function openSearch() {
    if (!searchOverlay) return;
    searchOverlay.hidden = false;
    doc.body.classList.add('no-scroll');
    if (searchInput) {
      searchInput.value = '';
      setTimeout(function () { searchInput.focus(); }, 20);
    }
    if (resultsEl && initialResultsHtml) resultsEl.innerHTML = initialResultsHtml;
    currentResults = [];
    selected = -1;
    loadIndex(function () {});
  }
  function closeSearch() {
    if (!searchOverlay || searchOverlay.hidden) return;
    searchOverlay.hidden = true;
    doc.body.classList.remove('no-scroll');
  }

  function renderList() {
    if (!resultsEl) return;
    if (!currentResults.length) {
      resultsEl.innerHTML = '<p class="sr-empty">没有找到与「' + escHtml(currentTerms.join(' ')) + '」相关的内容，试试更短的关键词。</p>';
      return;
    }
    resultsEl.innerHTML = currentResults
      .map(function (r, i) {
        var sn = snippet(r, currentTerms);
        var bodyHtml = r.x ? '<p class="sr-x">' + hl(sn.text, currentTerms) + '</p>' : '';
        var head =
          '<span class="sr-page">' + hl(r.t, currentTerms) + '</span>' +
          (r.h ? '<span class="sr-sep" aria-hidden="true">›</span><span class="sr-sec">' + hl(r.h, currentTerms) + '</span>' : '');
        return (
          '<a class="sr-item' + (i === selected ? ' is-selected' : '') + '" role="option" href="' +
          root + escHtml(r.u) + '" data-idx="' + i + '">' +
          '<span class="sr-top">' + head + '</span>' + bodyHtml + '</a>'
        );
      })
      .join('');
    var sel = $('.sr-item.is-selected', resultsEl);
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' });
  }

  function doSearch(q) {
    var terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    currentTerms = terms;
    if (!terms.length) {
      if (resultsEl && initialResultsHtml) resultsEl.innerHTML = initialResultsHtml;
      currentResults = [];
      selected = -1;
      return;
    }
    loadIndex(function () {
      var data = window.__BOOK_SEARCH__ || [];
      var scored = [];
      for (var i = 0; i < data.length; i++) {
        var r = data[i];
        var ht = (r.h || '').toLowerCase();
        var tt = (r.t || '').toLowerCase();
        var xt = (r.x || '').toLowerCase();
        var ok = true;
        var score = 0;
        for (var j = 0; j < terms.length; j++) {
          var t = terms[j];
          if (xt.indexOf(t) === -1 && ht.indexOf(t) === -1 && tt.indexOf(t) === -1) { ok = false; break; }
          if (ht.indexOf(t) !== -1) score += 16;
          if (tt.indexOf(t) !== -1) score += 8;
          var pos = 0, cnt = 0;
          while ((pos = xt.indexOf(t, pos)) !== -1 && cnt < 12) { cnt++; pos += t.length; }
          score += cnt;
        }
        if (ok) scored.push({ r: r, score: score });
      }
      scored.sort(function (a, b) { return b.score - a.score; });
      currentResults = scored.slice(0, 18).map(function (x) { return x.r; });
      selected = currentResults.length ? 0 : -1;
      renderList();
    });
  }

  if (searchOverlay && searchInput) {
    var searchOpenBtn = $('#searchOpen');
    if (searchOpenBtn) searchOpenBtn.addEventListener('click', openSearch);
    $$('[data-search-close]').forEach(function (b) { b.addEventListener('click', closeSearch); });
    searchOverlay.addEventListener('click', function (e) {
      if (e.target === searchOverlay) closeSearch();
    });
    var timer = null;
    searchInput.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { doSearch(searchInput.value); }, 90);
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!currentResults.length) return;
        selected = (selected + 1) % currentResults.length;
        renderList();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!currentResults.length) return;
        selected = (selected - 1 + currentResults.length) % currentResults.length;
        renderList();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var r = currentResults[selected >= 0 ? selected : 0];
        if (r) window.location.href = root + r.u;
      }
    });
    resultsEl.addEventListener('mousemove', function (e) {
      var item = e.target.closest ? e.target.closest('.sr-item') : null;
      if (!item) return;
      var idx = parseInt(item.getAttribute('data-idx'), 10);
      if (idx !== selected) {
        selected = idx;
        var prev = $('.sr-item.is-selected', resultsEl);
        if (prev) prev.classList.remove('is-selected');
        item.classList.add('is-selected');
      }
    });
  }

  /* ------------------------- 全局键盘 ------------------------- */
  doc.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);

    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (searchOverlay && !searchOverlay.hidden) closeSearch();
      else openSearch();
      return;
    }
    if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (searchOverlay) { e.preventDefault(); openSearch(); }
      return;
    }
    if (e.key === 'Escape') {
      if (searchOverlay && !searchOverlay.hidden) return closeSearch();
      if (doc.body.classList.contains('sidebar-open')) return setSidebar(false);
      if (closeLightbox) closeLightbox();
    }
  });
})();
