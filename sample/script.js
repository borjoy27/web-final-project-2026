const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;

/* 다크모드 */
const themeBtn = $('#themeBtn');
const applyTheme = t => { root.dataset.theme = t; };
let saved = null;
try { saved = localStorage.getItem('tgrade-theme'); } catch (e) {}
applyTheme(saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
themeBtn.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('tgrade-theme', next); } catch (e) {}
});

/* 모바일 메뉴 */
const menuBtn = $('#menuBtn'), nav = $('#nav');
menuBtn.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
nav.addEventListener('click', e => { if (e.target.closest('a')) nav.classList.remove('open'); });

/* 모달 공통: 닫기 버튼, 배경 클릭, ESC */
let lastFocus = null;
const openModal = m => { lastFocus = document.activeElement; m.hidden = false; $('button', m).focus(); };
const reset3D = m => {
  const box = $('.modal-box', m), th = $('#cmThumb', m), hint = $('#cmHint', m);
  if (box) box.classList.remove('zoom');
  if (th && th.vanillaTilt) th.vanillaTilt.destroy();
  if (hint) hint.textContent = '카드를 누르면 크게 보고 움직여 볼 수 있어요';
};
const closeModal = m => { reset3D(m); m.hidden = true; if (lastFocus) lastFocus.focus(); };
document.querySelectorAll('.modal').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(m); });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.modal:not([hidden])').forEach(closeModal);
});

/* 도감: 세대(시리즈) → 팩 → 카드, 찜하기, 하이라이트, 이름 검색, 상세 모달(+3D 보기) */
const canTilt = matchMedia('(hover: hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const tilt = (els, o = {}) => { if (canTilt && window.VanillaTilt) VanillaTilt.init(els, Object.assign({ max: 10, scale: 1.04, speed: 400, glare: true, 'max-glare': 0.3 }, o)); };
const dexGrid = $('#dexGrid');
if (dexGrid && window.PACKS) {
  const sTabs = $('#seriesTabs'), pTabs = $('#packTabs'), search = $('#searchInput'), hl = $('#hlWrap'), count = $('#resultCount');
  const HI = ['RR', 'SR', 'SAR', 'UR'];
  const ORDER = ['DP', 'BW', 'XY', 'SM', 'S', 'SV'];          // 세대 메뉴 순서
  const HEART = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
  const hlSwiper = window.Swiper && new Swiper('#hlSwiper', {
    slidesPerView: 2, spaceBetween: 14, watchOverflow: true,
    navigation: { nextEl: '.swiper-button-next', prevEl: '.swiper-button-prev' },
    breakpoints: { 600: { slidesPerView: 3 }, 900: { slidesPerView: 5 } }
  });

  /* 데이터 준비: 카드마다 소속 팩과 고유 키를 붙이고, 팩을 세대별로 묶습니다 */
  const seriesOf = p => p.series || (/^bs\d/i.test(p.code) ? 'DP' : (p.code.match(/^[A-Za-z]+/) || ['기타'])[0].toUpperCase());
  const groups = {};
  window.PACKS.forEach((p, i) => {
    p.cards.forEach(c => { c._p = p; c._k = `${p.code}:${c.no}`; });
    (groups[seriesOf(p)] = groups[seriesOf(p)] || []).push(i);
  });
  const rank = n => (ORDER.indexOf(n) < 0 ? 99 : ORDER.indexOf(n));
  const seriesList = Object.keys(groups).sort((a, b) => rank(a) - rank(b));
  const allCards = window.PACKS.flatMap(p => p.cards);

  /* 찜 목록 (브라우저에 저장) */
  let wish = new Set();
  try { wish = new Set(JSON.parse(localStorage.getItem('tgrade-wish') || '[]')); } catch (e) {}
  const saveWish = () => { try { localStorage.setItem('tgrade-wish', JSON.stringify([...wish])); } catch (e) {} };
  const wishCards = () => allCards.filter(c => wish.has(c._k));

  let mode = 'pack', cur = 0, source = [], fuse = null;
  const setBlocks = isPack => ['gaugeBlock', 'hlBlock', 'packTabs'].forEach(id => { $('#' + id).hidden = !isPack; });

  const thumb = (c, extra = '') =>
    `<div class="thumb ${extra} ${c.owned ? '' : 'missing'}" style="background:${c.color}">` +
    `<img src="${c.img}" alt="${c.name}" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=ph>${c.no}</span>'">` +
    `<span class="tag-missing">미보유</span></div>`;

  const showCard = c => {
    const pack = c._p;
    reset3D($('#cardModal'));
    $('#cmThumb').outerHTML = thumb(c, 'modal-thumb').replace('class="thumb', 'id="cmThumb" role="button" tabindex="0" aria-label="카드를 크게 보고 입체로 보기" class="thumb');
    $('#cmTitle').textContent = c.name;
    const mh = $('#cmHeart');                                   // 모달 하트: 그리드 하트와 같은 키로 동기화됩니다
    mh.innerHTML = HEART; mh.dataset.key = c._k;
    mh.classList.toggle('on', wish.has(c._k));
    mh.setAttribute('aria-pressed', wish.has(c._k)); mh.setAttribute('aria-label', `${c.name} 찜하기`);
    mh.onclick = () => toggleWish(c._k);
    const rows = [
      ['보유 여부', c.owned ? '보유' : '미보유'],
      ['도감번호', `${c.no} / ${pack.cards.length}`], ['분류', c.sub], ['타입', c.type], ['HP', c.hp],
      ['기술', c.atk], ['희귀도', c.rarity], ['레귤레이션', c.reg], ['일러스트', c.artist],
      ['수록 팩', `${pack.name} (${pack.code})`],
      ['예상 등급', c.owned ? c.grade : '분석 기록 없음'],
      ['진위 판단', c.owned ? c.auth : '분석 기록 없음']
    ];
    $('#cmBody').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('');
    openModal($('#cardModal'));
  };

  /* 모달 안에서 카드를 한 번 더 누르면 크게 + 3D */
  const toggle3D = () => {
    const m = $('#cardModal'), box = $('.modal-box', m), th = $('#cmThumb'), hint = $('#cmHint');
    if (box.classList.toggle('zoom')) {
      if (window.VanillaTilt && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        VanillaTilt.init(th, { max: 18, scale: 1.04, speed: 300, perspective: 900, glare: true, 'max-glare': 0.45 });
      hint.textContent = matchMedia('(hover: hover)').matches ? '마우스를 카드 위에서 움직여 보세요 · 다시 누르면 돌아갑니다' : '기기를 기울여 보세요 · 다시 누르면 돌아갑니다';
    } else reset3D(m);
  };
  $('#cardModal').addEventListener('click', e => { if (e.target.closest('#cmThumb')) toggle3D(); });
  $('#cardModal').addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'cmThumb') { e.preventDefault(); toggle3D(); }
  });

  /* 카드 한 장: 카드 버튼 + 좌상단 하트 버튼 (버튼 안에 버튼을 넣지 않도록 형제로 배치) */
  const mkCard = c => {
    const w = document.createElement('div'); w.className = 'card-wrap';
    const b = document.createElement('button'); b.className = 'dex-card' + (c.owned ? '' : ' missing');
    b.innerHTML = `${thumb(c)}<b>${c.name}</b><small>${c.rarity} · No.${c.no}</small>`;
    b.addEventListener('click', () => showCard(c));
    const h = document.createElement('button'); h.type = 'button'; h.dataset.key = c._k;
    h.className = 'heart' + (wish.has(c._k) ? ' on' : '');
    h.setAttribute('aria-pressed', wish.has(c._k)); h.setAttribute('aria-label', `${c.name} 찜하기`);
    h.innerHTML = HEART;
    h.addEventListener('click', () => toggleWish(c._k));
    w.append(b, h);
    return w;
  };
  const updateWishTab = () => { const el = $('#wishCount'); if (el) el.textContent = wishCards().length; };
  const toggleWish = k => {
    const on = !wish.has(k);
    on ? wish.add(k) : wish.delete(k);
    saveWish();
    document.querySelectorAll(`.heart[data-key="${k}"]`).forEach(h => { h.classList.toggle('on', on); h.setAttribute('aria-pressed', on); });
    updateWishTab();
    if (mode === 'wish') showWish();
  };

  const drawGrid = list => {
    dexGrid.innerHTML = '';
    list.forEach(c => dexGrid.appendChild(mkCard(c)));
    count.textContent = list.length === source.length ? `${list.length}장` : `검색 결과 ${list.length}장`;
    if (!list.length) dexGrid.innerHTML = `<p class="empty">${mode === 'wish' && !source.length ? '아직 찜한 카드가 없습니다. 카드 왼쪽 위의 하트를 눌러 보세요.' : '일치하는 카드가 없습니다.'}</p>`;
  };
  const setSource = (list, title) => {
    source = list;
    fuse = window.Fuse ? new Fuse(list, { keys: ['name'], threshold: 0.3 }) : null;
    search.value = '';
    $('#listTitle').textContent = title;
    drawGrid(list);
  };

  const showWish = () => {
    mode = 'wish';
    setBlocks(false);
    setSource(wishCards(), '찜한 카드');
  };
  const render = idx => {
    mode = 'pack'; cur = idx;
    const pack = window.PACKS[idx];
    setBlocks(true);
    pTabs.querySelectorAll('.pack-tab').forEach(t => t.setAttribute('aria-selected', t.dataset.idx == idx));
    const owned = pack.cards.filter(c => c.owned).length;
    const pct = Math.round(owned / pack.cards.length * 100);
    $('#packName').textContent = `${pack.name} 수집률`;
    $('#gaugeNum').textContent = `${owned} / ${pack.cards.length} (${pct}%)`;
    $('#gauge').setAttribute('aria-valuenow', pct);
    $('#gaugeBar').style.width = pct + '%';
    hl.innerHTML = '';
    pack.cards.filter(c => HI.includes(c.rarity)).forEach(c => {
      const s = document.createElement('div'); s.className = 'swiper-slide';
      s.appendChild(mkCard(c)); hl.appendChild(s);
    });
    if (hlSwiper) { hlSwiper.update(); hlSwiper.slideTo(0, 0); }
    setSource(pack.cards, `${seriesOf(pack)} · ${pack.name}`);
  };
  const selectSeries = name => {
    sTabs.querySelectorAll('.series-tab').forEach(t => t.setAttribute('aria-selected', t.dataset.s === name));
    if (name === 'wish') return showWish();
    pTabs.innerHTML = '';
    groups[name].forEach(i => {
      const p = window.PACKS[i];
      const t = document.createElement('button');
      t.className = 'pack-tab'; t.setAttribute('role', 'tab'); t.dataset.idx = i;
      t.innerHTML = `${p.name}<small>${p.code}</small>`;
      t.addEventListener('click', () => render(i));
      pTabs.appendChild(t);
    });
    render(groups[name][0]);
  };

  search.addEventListener('input', () => {
    const q = search.value.trim();
    if (!q) return drawGrid(source);
    const exact = source.filter(c => c.name.includes(q));        // 이름에 검색어가 그대로 들어 있는 카드를 먼저 찾고
    drawGrid(exact.length ? exact : fuse ? fuse.search(q).map(r => r.item) : []);   // 하나도 없을 때만 오타 허용 검색
  });

  seriesList.forEach(n => {
    const t = document.createElement('button');
    t.className = 'series-tab'; t.setAttribute('role', 'tab'); t.dataset.s = n;
    t.innerHTML = `${n}<small>${groups[n].length}팩</small>`;
    t.addEventListener('click', () => selectSeries(n));
    sTabs.appendChild(t);
  });
  const wt = document.createElement('button');
  wt.className = 'series-tab wish-tab'; wt.setAttribute('role', 'tab'); wt.dataset.s = 'wish';
  wt.innerHTML = `${HEART}찜한 카드<small id="wishCount">0</small>`;
  wt.addEventListener('click', () => selectSeries('wish'));
  sTabs.appendChild(wt);
  updateWishTab();
  selectSeries(seriesList[0]);
}

/* 거래 신뢰 슬라이드(Swiper), 히어로 슬랩 기울기(Tilt) */
if ($('#trustSwiper') && window.Swiper) {
  new Swiper('#trustSwiper', { slidesPerView: 1, spaceBetween: 16, watchOverflow: true,
    pagination: { el: '.trust-pg', clickable: true }, breakpoints: { 760: { slidesPerView: 3 } } });
}
if ($('.slab')) tilt($('.slab'), { max: 14, scale: 1.05 });

/* 문의 폼 유효성 검사 */
const form = $('#contactForm');
if (form) {
  const rules = {
    name: v => v.trim().length >= 2 || '이름을 2자 이상 입력해 주세요.',
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || '이메일 형식이 올바르지 않습니다. 예: name@example.com',
    type: v => v !== '' || '문의 유형을 선택해 주세요.',
    title: v => v.trim().length >= 2 || '제목을 2자 이상 입력해 주세요.',
    msg: v => v.trim().length >= 10 || '내용을 10자 이상 입력해 주세요.'
  };
  const check = el => {
    const r = rules[el.name](el.value);
    const ok = r === true;
    el.classList.toggle('invalid', !ok);
    el.setAttribute('aria-invalid', !ok);
    el.parentElement.querySelector('.err').textContent = ok ? '' : r;
    return ok;
  };
  const fields = [...form.elements].filter(el => rules[el.name]);
  fields.forEach(el => el.addEventListener('blur', () => check(el)));
  fields.forEach(el => el.addEventListener('input', () => el.classList.contains('invalid') && check(el)));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const results = fields.map(check);
    const firstBad = fields[results.indexOf(false)];
    if (firstBad) return firstBad.focus();
    form.reset();
    openModal($('#doneModal'));
  });
}

/* 등장 효과(AOS), 아이콘(Lucide) */
if (window.AOS) AOS.init({ duration: 700, once: true, offset: 60, disable: matchMedia('(prefers-reduced-motion: reduce)').matches });
if (window.lucide) lucide.createIcons();
