/* script.js : 두 페이지(index.html, contact.html) 공통 동작 */

/* ── 0. 스크롤 등장 효과 (AOS 라이브러리) ──────────────────
   맨 위에서 먼저 실행합니다. 아래 코드에서 오류가 나거나 AOS 파일을 불러오지 못해도
   data-aos 가 붙은 내용이 투명한 채로 남아 "하얀 화면"이 되지 않게 하기 위함입니다. */
if (window.AOS) {
    AOS.init({
        duration: 700,
        once: true,
        offset: 60,
        disable: window.matchMedia('(prefers-reduced-motion: reduce)').matches
    });
} else {
    document.querySelectorAll('[data-aos]').forEach(function (el) { el.removeAttribute('data-aos'); });
}

/* ── 1. 다크모드 토글 ──────────────────────────────────────
   흐름: 버튼 클릭(이벤트) → toggleTheme()(함수) → body 의 dark-mode 클래스 추가/제거
         → CSS 의 body.dark-mode { --bg: ... } 가 적용되어 색상 변수 값이 바뀜 */
const themeBtn = document.querySelector('#btn-theme');

function toggleTheme() {
    document.body.classList.toggle('dark-mode');                    // 있으면 제거, 없으면 추가
    const isDark = document.body.classList.contains('dark-mode');   // 지금 다크모드인지 확인
    themeBtn.textContent = isDark ? '라이트모드' : '다크모드';       // 버튼 글자도 함께 변경
}
themeBtn.addEventListener('click', toggleTheme);

/* ── 2. 모바일 햄버거 메뉴 ─────────────────────────────── */
const menuBtn = document.querySelector('#btn-open');
const nav = document.querySelector('#nav');

function toggleMenu() {
    const isOpen = nav.classList.toggle('open');                    // CSS: .main-menu.open { display: flex }
    menuBtn.setAttribute('aria-expanded', isOpen);
    menuBtn.textContent = isOpen ? '✕' : '☰';
}
menuBtn.addEventListener('click', toggleMenu);

nav.addEventListener('click', function (e) {                        // 메뉴 항목을 누르면 메뉴 닫기
    if (e.target.tagName === 'A' && nav.classList.contains('open')) toggleMenu();
});

/* ── 4. 모달 열기/닫기 (도감 카드 모달, 문의 성공 모달 공통) ── */
let lastFocus = null;                                               // 모달을 열기 전에 눌렀던 요소

function openModal(modal) {
    lastFocus = document.activeElement;
    modal.hidden = false;                                           // hidden 속성을 빼면 화면에 나타남
    modal.querySelector('button').focus();                          // 첫 번째 버튼(닫기)으로 포커스 이동
}

function closeModal(modal) {
    modal.hidden = true;
    if (typeof resetCardView === 'function') resetCardView(modal);  // dex.js 가 있을 때만 3D 보기 초기화
    if (lastFocus) lastFocus.focus();
}

document.querySelectorAll('.modal').forEach(function (modal) {
    modal.addEventListener('click', function (e) {
        // 어두운 배경을 눌렀거나, data-close 가 붙은 버튼(✕, 확인)을 눌렀을 때 닫기
        if (e.target === modal || e.target.closest('[data-close]')) closeModal(modal);
    });
});

document.addEventListener('keydown', function (e) {                 // ESC 키로 닫기
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal:not([hidden])').forEach(closeModal);
    }
});
