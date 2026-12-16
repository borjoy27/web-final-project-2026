/* contact.js : 문의하기 페이지 폼 검증 (contact.html 에서만 사용) */

const form = document.querySelector('#contactForm');
const doneModal = document.querySelector('#doneModal');

/* 입력칸마다 검사 규칙을 하나씩 둡니다. 통과하면 '', 실패하면 에러 문구를 돌려줌 */
const rules = {
    name: function (v) { return v.trim().length >= 2 ? '' : '이름을 2자 이상 입력해 주세요.'; },
    email: function (v) {
        const emailForm = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;               // 글자@글자.글자 형태인지 검사
        return emailForm.test(v.trim()) ? '' : '이메일 형식이 올바르지 않습니다. 예: name@example.com';
    },
    type: function (v) { return v !== '' ? '' : '문의 유형을 선택해 주세요.'; },
    title: function (v) { return v.trim().length >= 2 ? '' : '제목을 2자 이상 입력해 주세요.'; },
    message: function (v) { return v.trim().length >= 10 ? '' : '내용을 10자 이상 입력해 주세요.'; }
};

const fields = Array.from(form.elements).filter(function (el) { return rules[el.id]; });

/* 한 칸을 검사하고, 에러 문구를 보여 주거나 지움. 통과하면 true */
function validateField(input) {
    const message = rules[input.id](input.value);
    const errorBox = document.querySelector('#error-' + input.id);
    errorBox.textContent = message;
    input.classList.toggle('invalid', message !== '');              // CSS: .invalid { border-color: var(--warn) }
    input.setAttribute('aria-invalid', message !== '');
    return message === '';
}

fields.forEach(function (input) {
    input.addEventListener('blur', function () { validateField(input); });     // 칸을 벗어날 때 검사
    input.addEventListener('input', function () {                               // 에러가 있는 칸은 고치는 즉시 다시 검사
        if (input.classList.contains('invalid')) validateField(input);
    });
});

form.addEventListener('submit', function (e) {
    e.preventDefault();                                             // 실제 전송 막기 (시연용)
    let firstInvalid = null;
    fields.forEach(function (input) {
        if (!validateField(input) && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) {                                             // 하나라도 실패하면 그 칸으로 이동
        firstInvalid.focus();
        return;
    }
    form.reset();                                                   // 모두 통과: 입력 비우고 성공 모달 표시
    openModal(doneModal);
});
