/* dex.js : 도감 섹션 (index.html 에서만 사용)
   data.js 의 window.PACKS 를 읽어 [세대 → 팩 → 카드] 순서로 보여 줍니다. */

const ORDER = ['DP', 'BW', 'XY', 'SM', 'S', 'SV'];                 // 세대 메뉴 순서
const HI_RARITY = ['RR', 'SR', 'SAR', 'UR'];                       // 하이라이트로 보여 줄 희귀도
const HINT_DEFAULT = '카드를 누르면 크게 보고 움직여 볼 수 있어요';
const HEART_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';

/* 모달을 닫거나 다른 카드를 열 때 "크게 보기(3D)" 상태를 되돌립니다 (script.js 의 closeModal 이 호출) */
function resetCardView(modal) {
    const box = modal.querySelector('.modal-box');
    const thumb = modal.querySelector('#cmThumb');
    const hint = modal.querySelector('#cmHint');
    if (!thumb) return;                                             // 문의 성공 모달에는 해당 없음
    box.classList.remove('zoom');
    if (thumb.vanillaTilt) thumb.vanillaTilt.destroy();             // Vanilla-Tilt 효과 해제
    hint.textContent = HINT_DEFAULT;
}

function initDex() {
    const seriesTabs = document.querySelector('#seriesTabs');
    const packWrap = document.querySelector('#packWrap');
    const hlWrap = document.querySelector('#hlWrap');
    const dexGrid = document.querySelector('#dexGrid');
    const searchInput = document.querySelector('#searchInput');
    const resultCount = document.querySelector('#resultCount');
    const listTitle = document.querySelector('#listTitle');
    const cardModal = document.querySelector('#cardModal');
    const cmThumb = document.querySelector('#cmThumb');
    const cmHeart = document.querySelector('#cmHeart');
    const cmHint = document.querySelector('#cmHint');

    /* Swiper : 팩 메뉴(가로 슬라이드), RR 이상 하이라이트 */
    const packSwiper = window.Swiper ? new Swiper('#packTabs', {
        slidesPerView: 'auto', spaceBetween: 8, freeMode: true, watchOverflow: true,
        navigation: { nextEl: '.pk-next', prevEl: '.pk-prev' }
    }) : null;
    const hlSwiper = window.Swiper ? new Swiper('#hlSwiper', {
        slidesPerView: 2, spaceBetween: 14, watchOverflow: true,
        navigation: { nextEl: '#hlSwiper .swiper-button-next', prevEl: '#hlSwiper .swiper-button-prev' },
        breakpoints: { 600: { slidesPerView: 3 }, 900: { slidesPerView: 5 } }
    }) : null;

    /* ── 데이터 준비: 팩을 세대별로 묶고, 카드마다 소속 팩과 고유 키를 붙임 ── */
    function seriesOf(pack) {
        if (pack.series) return pack.series;
        if (/^bs\d/i.test(pack.code)) return 'DP';
        return (pack.code.match(/^[A-Za-z]+/) || ['기타'])[0].toUpperCase();
    }
    const groups = {};                                              // { DP: [팩번호...], SV: [...] }
    const allCards = [];
    window.PACKS.forEach(function (pack, i) {
        const s = seriesOf(pack);
        if (!groups[s]) groups[s] = [];
        groups[s].push(i);
        pack.cards.forEach(function (c) {
            c._pack = pack;
            c._key = pack.code + ':' + c.no;
            allCards.push(c);
        });
    });
    const seriesList = Object.keys(groups).sort(function (a, b) {
        const ra = ORDER.indexOf(a) < 0 ? 99 : ORDER.indexOf(a);
        const rb = ORDER.indexOf(b) < 0 ? 99 : ORDER.indexOf(b);
        return ra - rb;
    });

    const wish = new Set();                                         // 찜한 카드의 키 모음 (새로고침하면 초기화)
    let mode = 'pack';                                              // 'pack' = 팩 보기, 'wish' = 찜한 카드 보기
    let currentSource = [];                                         // 지금 그리드에 보여 줄 전체 카드
    let fuse = null;

    function wishCards() {
        return allCards.filter(function (c) { return wish.has(c._key); });
    }

    /* ── 카드 한 장 만들기 ── */
    function thumbHTML(c) {
        return '<img src="' + c.img + '" alt="' + c.name + ' 카드 이미지" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' +
               '<span class="ph">' + c.no + '</span>' +
               '<span class="tag-missing">미보유</span>';
    }

    function makeCard(c) {
        const wrap = document.createElement('div');
        wrap.className = 'card-wrap';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dex-card';
        btn.innerHTML = '<div class="thumb' + (c.owned ? '' : ' missing') + '" style="background:' + c.color + '">' + thumbHTML(c) + '</div>' +
                        '<b>' + c.name + '</b><small>' + c.rarity + ' · No.' + c.no + '</small>';
        btn.addEventListener('click', function () { showCard(c); });

        const heart = document.createElement('button');            // 좌상단 하트 (카드 버튼과 형제로 배치)
        heart.type = 'button';
        heart.className = 'heart' + (wish.has(c._key) ? ' on' : '');
        heart.dataset.key = c._key;
        heart.setAttribute('aria-pressed', wish.has(c._key));
        heart.setAttribute('aria-label', c.name + ' 찜하기');
        heart.innerHTML = HEART_SVG;
        heart.addEventListener('click', function () { toggleWish(c._key); });

        wrap.append(btn, heart);
        return wrap;
    }

    /* ── 찜하기: 같은 카드의 하트(그리드, 하이라이트, 모달)를 한꺼번에 갱신 ── */
    function toggleWish(key) {
        const on = !wish.has(key);
        if (on) wish.add(key); else wish.delete(key);
        document.querySelectorAll('.heart[data-key="' + key + '"]').forEach(function (h) {
            h.classList.toggle('on', on);
            h.setAttribute('aria-pressed', on);
        });
        document.querySelector('#wishCount').textContent = wishCards().length;
        if (mode === 'wish') showWish();                            // 찜 목록 화면이면 목록도 다시 그림
    }

    /* ── 카드 상세 모달 ── */
    function showCard(c) {
        resetCardView(cardModal);
        cmThumb.className = 'thumb modal-thumb' + (c.owned ? '' : ' missing');
        cmThumb.style.background = c.color;
        cmThumb.innerHTML = thumbHTML(c);
        document.querySelector('#cmTitle').textContent = c.name;

        cmHeart.innerHTML = HEART_SVG;
        cmHeart.dataset.key = c._key;
        cmHeart.classList.toggle('on', wish.has(c._key));
        cmHeart.setAttribute('aria-pressed', wish.has(c._key));
        cmHeart.onclick = function () { toggleWish(c._key); };

        const rows = [
            ['보유 여부', c.owned ? '보유' : '미보유'],
            ['도감번호', c.no + ' / ' + c._pack.cards.length],
            ['분류', c.sub], ['타입', c.type], ['HP', c.hp], ['기술', c.atk],
            ['희귀도', c.rarity], ['레귤레이션', c.reg], ['일러스트', c.artist],
            ['수록 팩', c._pack.name + ' (' + c._pack.code + ')'],
            ['예상 등급', c.owned ? c.grade : '분석 기록 없음'],
            ['진위 판단', c.owned ? c.auth : '분석 기록 없음']
        ];
        document.querySelector('#cmBody').innerHTML = rows.map(function (r) {
            return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>';
        }).join('');
        openModal(cardModal);
    }

    /* 모달 안에서 카드를 한 번 더 누르면 크게 + 3D 효과 (Vanilla-Tilt) */
    function toggleZoom() {
        const box = cardModal.querySelector('.modal-box');
        if (box.classList.toggle('zoom')) {
            if (window.VanillaTilt && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                VanillaTilt.init(cmThumb, { max: 18, scale: 1.04, speed: 300, perspective: 900, glare: true, 'max-glare': 0.45 });
            }
            cmHint.textContent = '마우스를 카드 위에서 움직여 보세요 · 다시 누르면 돌아갑니다';
        } else {
            resetCardView(cardModal);
        }
    }
    cmThumb.addEventListener('click', toggleZoom);
    cmThumb.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleZoom(); }
    });

    /* ── 그리드 그리기 + 검색 ── */
    function drawGrid(list) {
        dexGrid.innerHTML = '';
        list.forEach(function (c) { dexGrid.appendChild(makeCard(c)); });
        resultCount.textContent = list.length === currentSource.length ? list.length + '장' : '검색 결과 ' + list.length + '장';
        if (list.length === 0) {
            const msg = document.createElement('p');
            msg.className = 'empty';
            msg.textContent = (mode === 'wish' && currentSource.length === 0)
                ? '아직 찜한 카드가 없습니다. 카드 왼쪽 위의 하트를 눌러 보세요.'
                : '일치하는 카드가 없습니다.';
            dexGrid.appendChild(msg);
        }
    }

    function setSource(list, title) {
        currentSource = list;
        fuse = window.Fuse ? new Fuse(list, { keys: ['name'], threshold: 0.3 }) : null;
        searchInput.value = '';
        listTitle.textContent = title;
        drawGrid(list);
    }

    searchInput.addEventListener('input', function () {
        const q = searchInput.value.trim();
        if (!q) { drawGrid(currentSource); return; }
        // 1순위: 이름에 검색어가 그대로 들어 있는 카드 / 하나도 없을 때만 오타를 허용하는 Fuse.js 검색
        const exact = currentSource.filter(function (c) { return c.name.includes(q); });
        if (exact.length > 0) drawGrid(exact);
        else drawGrid(fuse ? fuse.search(q).map(function (r) { return r.item; }) : []);
    });

    /* ── 팩 보기 / 찜한 카드 보기 ── */
    function setPackBlocks(visible) {                               // 팩 전용 영역(메뉴·게이지·하이라이트) 표시 여부
        ['packTabs', 'gaugeBlock', 'hlBlock'].forEach(function (id) {
            document.querySelector('#' + id).hidden = !visible;
        });
    }

    function showWish() {
        mode = 'wish';
        setPackBlocks(false);
        setSource(wishCards(), '찜한 카드');
    }

    function renderPack(idx) {
        mode = 'pack';
        const pack = window.PACKS[idx];
        setPackBlocks(true);

        packWrap.querySelectorAll('.pack-tab').forEach(function (t) {
            t.setAttribute('aria-pressed', t.dataset.idx === String(idx));
        });
        if (packSwiper) {
            packSwiper.update();
            const pos = Array.from(packWrap.children).findIndex(function (s) { return s.firstChild.dataset.idx === String(idx); });
            packSwiper.slideTo(Math.max(0, pos - 1));               // 선택한 팩이 메뉴 안에 보이도록 이동
        }

        const owned = pack.cards.filter(function (c) { return c.owned; }).length;
        const pct = Math.round(owned / pack.cards.length * 100);
        document.querySelector('#packName').textContent = pack.name + ' 수집률';
        document.querySelector('#gaugeNum').textContent = owned + ' / ' + pack.cards.length + ' (' + pct + '%)';
        document.querySelector('#gauge').setAttribute('aria-valuenow', pct);
        document.querySelector('#gaugeBar').style.width = pct + '%';

        hlWrap.innerHTML = '';                                      // RR 이상 하이라이트 슬라이드
        pack.cards.filter(function (c) { return HI_RARITY.includes(c.rarity); }).forEach(function (c) {
            const slide = document.createElement('div');
            slide.className = 'swiper-slide';
            slide.appendChild(makeCard(c));
            hlWrap.appendChild(slide);
        });
        document.querySelector('#hlBlock').hidden = hlWrap.children.length === 0;   // RR 이상 카드가 없는 팩(DP 등)은 하이라이트 영역을 숨김
        if (hlSwiper) { hlSwiper.update(); hlSwiper.slideTo(0, 0); }

        setSource(pack.cards, seriesOf(pack) + ' · ' + pack.name);
    }

    function selectSeries(name) {
        seriesTabs.querySelectorAll('.series-tab').forEach(function (t) {
            t.setAttribute('aria-pressed', t.dataset.series === name);
        });
        if (name === 'wish') { showWish(); return; }

        packWrap.innerHTML = '';                                    // 선택한 세대의 팩 버튼 만들기
        groups[name].forEach(function (i) {
            const pack = window.PACKS[i];
            const slide = document.createElement('div');
            slide.className = 'swiper-slide';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pack-tab';
            btn.dataset.idx = i;
            btn.setAttribute('aria-pressed', 'false');
            btn.innerHTML = pack.name + '<small>' + pack.code + '</small>';
            btn.addEventListener('click', function () { renderPack(i); });
            slide.appendChild(btn);
            packWrap.appendChild(slide);
        });
        renderPack(groups[name][0]);                                // 세대를 바꾸면 첫 번째 팩부터 보여 줌
    }

    /* ── 세대 메뉴 + 찜한 카드 버튼 만들기 ── */
    seriesList.forEach(function (name) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'series-tab';
        btn.dataset.series = name;
        btn.setAttribute('aria-pressed', 'false');
        btn.innerHTML = name + '<small>' + groups[name].length + '팩</small>';
        btn.addEventListener('click', function () { selectSeries(name); });
        seriesTabs.appendChild(btn);
    });
    const wishBtn = document.createElement('button');
    wishBtn.type = 'button';
    wishBtn.className = 'series-tab';
    wishBtn.dataset.series = 'wish';
    wishBtn.setAttribute('aria-pressed', 'false');
    wishBtn.innerHTML = '♥ 찜한 카드<small id="wishCount">0</small>';
    wishBtn.addEventListener('click', function () { selectSeries('wish'); });
    seriesTabs.appendChild(wishBtn);

    selectSeries(seriesList[0]);
}

if (document.querySelector('#dexGrid') && window.PACKS) initDex();

/* 히어로 카드: 마우스를 올리면 기울어지는 효과 (Vanilla-Tilt) */
const heroCard = document.querySelector('.hero-card');
if (heroCard && window.VanillaTilt && window.matchMedia('(hover: hover)').matches) {
    VanillaTilt.init(heroCard, { max: 14, scale: 1.05, speed: 400, glare: true, 'max-glare': 0.3 });
}
