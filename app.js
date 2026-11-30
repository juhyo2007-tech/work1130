(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  document.documentElement.classList.add('js');

  /* ---------- generic tab groups ---------- */
  function selectTab(group, id) {
    $$('[role="tab"]', group).forEach(t => {
      const on = t.dataset.panel === id;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
    });
    $$('.panel', group).forEach(p => { p.hidden = p.dataset.id !== id; });
  }
  $$('[data-tabs]').forEach(group => {
    const tabs = $$('[role="tab"]', group);
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => selectTab(group, tab.dataset.panel));
      tab.addEventListener('keydown', e => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = tabs[(i + step + tabs.length) % tabs.length];
        next.focus();
        next.click();
      });
    });
    selectTab(group, tabs[0].dataset.panel);
  });

  const press = (buttons, active) => buttons.forEach(b => b.setAttribute('aria-pressed', b === active));

  /* ---------- video ---------- */
  const player = $('#player');
  const chapters = $$('#chapters button');
  const showVideoError = () => { $('#video-error').hidden = false; };
  player.addEventListener('error', showVideoError, true);
  chapters.forEach(btn => btn.addEventListener('click', () => {
    const t = Number(btn.dataset.t);
    const go = () => { player.currentTime = t; player.play().catch(() => {}); };
    if (player.readyState >= 1) go();
    else { player.addEventListener('loadedmetadata', go, { once: true }); player.load(); }
  }));
  function markChapter() {
    let current = chapters[0];
    chapters.forEach(b => { if (player.currentTime + 0.05 >= Number(b.dataset.t)) current = b; });
    chapters.forEach(b => b.setAttribute('aria-current', b === current));
  }
  ['timeupdate', 'seeked'].forEach(ev => player.addEventListener(ev, markChapter));
  markChapter();
  $$('#speed button').forEach(b => b.addEventListener('click', () => {
    player.playbackRate = player.defaultPlaybackRate = Number(b.dataset.rate);
    press($$('#speed button'), b);
  }));

  /* ---------- 7 changes filter ---------- */
  const filters = $$('#grade-filter button');
  function applyFilter(g) {
    let n = 0;
    $$('.change').forEach(c => {
      const show = g === 'all' || c.dataset.grade.split(' ').includes(g);
      c.hidden = !show;
      if (show) n++;
    });
    $('#filter-count').textContent = `${n}개 항목 · 항목을 누르면 자세한 내용이 펼쳐집니다`;
    press(filters, filters.find(b => b.dataset.g === g));
  }
  filters.forEach(b => b.addEventListener('click', () => applyFilter(b.dataset.g)));
  applyFilter('all');

  /* ---------- hour chart (values from PDF page 7) ---------- */
  const HOURS = {
    12: {
      compare: true, total: '총 수업 시간 수 1,744시간 — 2015 개정과 동일',
      rows: [['국어', 448, 482], ['수학', 256, 256], ['바른 생활', 128, 144], ['슬기로운 생활', 192, 224],
             ['즐거운 생활', 384, 400], ['교과(군) 소계', 1408, 1506], ['창의적 체험활동', 336, 238]]
    },
    34: {
      total: '총 수업 시간 수 1,972시간 — 2015·2022 개정 동일',
      rows: [['국어', 408], ['사회/도덕', 272], ['수학', 272], ['과학/실과', 204], ['체육', 204],
             ['예술(음악/미술)', 272], ['영어', 136], ['교과(군) 소계', 1768], ['창의적 체험활동', 204]]
    },
    56: {
      total: '총 수업 시간 수 2,176시간 — 2015·2022 개정 동일',
      rows: [['국어', 408], ['사회/도덕', 272], ['수학', 272], ['과학/실과', 340], ['체육', 204],
             ['예술(음악/미술)', 272], ['영어', 204], ['교과(군) 소계', 1972], ['창의적 체험활동', 204]]
    }
  };
  const fmt = v => v.toLocaleString('ko-KR');
  function drawChart(key) {
    const data = HOURS[key];
    // subtotals use their own scale so that subject bars stay readable
    const isSum = r => r[0] === '교과(군) 소계' || r[0] === '창의적 체험활동';
    const maxOf = list => Math.max(...list.flatMap(r => r.slice(1)));
    const maxSubject = maxOf(data.rows.filter(r => !isSum(r)));
    const maxSum = maxOf(data.rows.filter(isSum));
    $('#legend').innerHTML = data.compare
      ? '<span class="old">2015 개정</span><span>2022 개정</span>'
      : '<span>2015·2022 개정 동일</span>';
    const bar = (v, max, cls, label) =>
      `<div class="track ${cls}"><i data-w="${(v / max * 78).toFixed(2)}%"></i><span>${label}</span></div>`;
    $('#chart').innerHTML = data.rows.map((r, i) => {
      const max = isSum(r) ? maxSum : maxSubject;
      let bars;
      if (data.compare) {
        const diff = r[2] - r[1];
        const d = diff ? ` <b>(${diff > 0 ? '+' : '−'}${Math.abs(diff)})</b>` : '';
        bars = bar(r[1], max, 'old', `<span class="sr">2015 개정 </span>${fmt(r[1])}`) +
               bar(r[2], max, '', `<span class="sr">2022 개정 </span>${fmt(r[2])}${d}`);
      } else {
        bars = bar(r[1], max, '', fmt(r[1]));
      }
      const head = isSum(r) && !isSum(data.rows[i - 1] || ['']) ? ' sum-start' : '';
      return `<div class="row${head}"><strong>${r[0]}</strong><div>${bars}</div></div>`;
    }).join('') + '<p class="muted">소계와 창의적 체험활동의 막대는 교과 막대와 다른 눈금을 씁니다.</p>';
    $('#chart-total').textContent = data.total;
    void $('#chart').offsetWidth; // restart the grow transition
    $$('#chart i').forEach(el => { el.style.width = el.dataset.w; });
  }
  const bands = $$('#band button');
  bands.forEach(b => b.addEventListener('click', () => { press(bands, b); drawChart(b.dataset.b); }));
  drawChart('12');

  /* ---------- quiz ---------- */
  const quizButtons = $$('#quiz [data-a]');
  quizButtons.forEach(b => b.addEventListener('click', () => {
    press(quizButtons, b);
    const answer = $('#answer');
    answer.hidden = false;
    answer.innerHTML = `<b>${b.dataset.a === 'x' ? '정답입니다.' : '다시 생각해 보세요. 정답은 ‘아니다’입니다.'}</b><br>` +
      '평가는 등수를 매기거나 책임을 묻는 것이 아니라, 결과에 이르기까지의 사고·학습 과정을 확인해 ' +
      '부족한 점을 파악하고 환류(피드백)하여 보충해 주는 데 목적이 있습니다.';
  }));

  /* ---------- checklist ---------- */
  const KEY = 'curriculum2022.checklist';
  const boxes = $$('.checklist input');
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* storage unavailable */ }
  function updateChecklist() {
    const done = boxes.filter(b => b.checked).length;
    $('#check-status').textContent = done === boxes.length ? '모두 완료!' : `${done} / ${boxes.length} 완료`;
    $('#check-bar').style.width = `${done / boxes.length * 100}%`;
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(boxes.map(b => [b.dataset.k, b.checked]))));
    } catch (e) { /* storage unavailable */ }
  }
  boxes.forEach(b => { b.checked = Boolean(saved[b.dataset.k]); b.addEventListener('change', updateChecklist); });
  $('#check-reset').addEventListener('click', () => { boxes.forEach(b => { b.checked = false; }); updateChecklist(); });
  updateChecklist();

  /* ---------- PDF page viewer ---------- */
  const PAGES = 11;
  const pageSrc = n => `assets/pages/p${String(n).padStart(2, '0')}.png`;
  const img = $('#page-img'), select = $('#page-select'), thumbs = $('#thumbs'), stage = $('#stage');
  let page = 1, zoom = 100;
  for (let n = 1; n <= PAGES; n++) {
    select.add(new Option(`${n} / ${PAGES} 쪽`, n));
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<img src="${pageSrc(n)}" alt="" loading="lazy" width="793" height="1123">${n}쪽`;
    b.addEventListener('click', () => showPage(n));
    thumbs.appendChild(b);
  }
  function showPage(n) {
    page = Math.min(PAGES, Math.max(1, n));
    img.src = pageSrc(page);
    img.alt = `요약본 PDF ${page}쪽`;
    select.value = page;
    $('#prev').disabled = page === 1;
    $('#next').disabled = page === PAGES;
    $('#open-pdf').href = `assets/summary.pdf#page=${page}`;
    [...thumbs.children].forEach((b, i) => b.setAttribute('aria-current', i === page - 1));
    // scroll only the thumbnail strip, never the whole page
    const t = thumbs.children[page - 1];
    thumbs.scrollTop = t.offsetTop - thumbs.offsetTop - thumbs.clientHeight / 2 + t.clientHeight / 2;
    thumbs.scrollLeft = t.offsetLeft - thumbs.offsetLeft - thumbs.clientWidth / 2 + t.clientWidth / 2;
    stage.scrollTo(0, 0);
  }
  function setZoom(z) {
    zoom = Math.min(250, Math.max(50, z));
    img.style.width = `${zoom}%`;
    $('#zoom-value').textContent = `${zoom}%`;
  }
  $('#prev').addEventListener('click', () => showPage(page - 1));
  $('#next').addEventListener('click', () => showPage(page + 1));
  select.addEventListener('change', () => showPage(Number(select.value)));
  $('#zoom-in').addEventListener('click', () => setZoom(zoom + 25));
  $('#zoom-out').addEventListener('click', () => setZoom(zoom - 25));
  stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); showPage(page + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); showPage(page - 1); }
  });
  showPage(1);
  $$('.src').forEach(b => b.addEventListener('click', () => {
    showPage(Number(b.dataset.page));
    $('#pdf').scrollIntoView({ behavior: smooth() });
    stage.focus({ preventScroll: true });
  }));

  /* ---------- search ---------- */
  const NAMES = { home: '표지', video: '영상', overview: '한눈에', part1: '개정 개요', part2: '방향·목표',
                  part3: '편성·운영', part4: '수업·평가', part5: '현장 적용' };
  const index = $$('main section:not(#pdf):not(#video)').flatMap(sec =>
    $$('p, li, summary, article h3, [role="tab"], .checklist label', sec)
      .filter(el => !el.closest('#chart') && !el.matches('.muted'))
      .map(el => ({ el, sec: sec.id, text: el.textContent.replace(/\s+/g, ' ').trim() })));
  const q = $('#q'), results = $('#results');
  // open whatever hides the target: accordion, tab panel or grade filter
  function reveal(el) {
    if (el.closest('.change[hidden]')) applyFilter('all');
    for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    const panel = el.closest('.panel');
    if (panel) selectTab(panel.closest('[data-tabs]'), panel.dataset.id);
    if (el.matches('[role="tab"]')) el.click();
    const target = el.closest('.acc, .sum, .card, .conclusion, button, label') || el;
    target.scrollIntoView({ behavior: smooth(), block: 'center' });
    target.classList.remove('flash');
    void target.offsetWidth;
    target.classList.add('flash');
  }
  q.addEventListener('input', () => {
    const term = q.value.trim().toLowerCase();
    results.replaceChildren();
    results.hidden = term.length < 2;
    if (results.hidden) return;
    const found = index.filter(i => i.text.toLowerCase().includes(term));
    if (!found.length) {
      results.innerHTML = '<p>검색 결과가 없습니다. PDF 원문도 확인해 보세요.</p>';
      return;
    }
    found.slice(0, 20).forEach(item => {
      const at = item.text.toLowerCase().indexOf(term);
      const b = document.createElement('button');
      b.type = 'button';
      const where = document.createElement('strong');
      where.textContent = NAMES[item.sec];
      b.append(where, `${at > 20 ? '…' : ''}${item.text.slice(Math.max(0, at - 20), at + 60)}`);
      b.addEventListener('click', () => { results.hidden = true; reveal(item.el); });
      results.appendChild(b);
    });
    const info = document.createElement('p');
    info.textContent = `총 ${found.length}건${found.length > 20 ? ' 중 20건 표시' : ''}`;
    results.appendChild(info);
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) results.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') results.hidden = true; });

  /* ---------- scroll state ---------- */
  const links = $$('.tabs a');
  const targets = links.map(a => $(a.getAttribute('href')));
  const toTop = $('#to-top');
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    $('#scrollbar').style.width = `${max > 0 ? scrollY / max * 100 : 0}%`;
    let active = -1;
    targets.forEach((s, i) => { if (s.getBoundingClientRect().top <= 180) active = i; });
    if (max > 0 && scrollY >= max - 4) active = targets.length - 1;
    links.forEach((a, i) => {
      const on = i === active;
      if (on && a.getAttribute('aria-current') !== 'true') {
        const nav = a.parentElement;
        nav.scrollLeft = a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.clientWidth) / 2;
      }
      a.setAttribute('aria-current', on);
    });
    toTop.hidden = scrollY < 600;
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: smooth() }));
  onScroll();
})();
