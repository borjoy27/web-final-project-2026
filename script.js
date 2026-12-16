/* script.js : 두 페이지(index.html, contact.html) 공통 동작 */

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

/* ── 3. 스크롤 등장 효과 (AOS 라이브러리) ─────────────────── */
if (window.AOS) {
    AOS.init({
        duration: 700,
        once: true,
        offset: 60,
        disable: window.matchMedia('(prefers-reduced-motion: reduce)').matches
    });
}
