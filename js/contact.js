'use strict';
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('feedbackForm');
  const statusBox = document.getElementById('feedbackStatus');
  const attachMgr = (form && typeof initFeedbackAttachments === 'function') ? initFeedbackAttachments(form) : null;
  const tr = (text) => (window.UniI18n && typeof window.UniI18n.t === 'function') ? window.UniI18n.t(text) : text;
  document.querySelectorAll('[data-scroll-feedback]').forEach(btn => {
    btn.addEventListener('click', event => {
      if (!form) return;
      event.preventDefault();
      const section = document.getElementById('feedbackSection') || form;
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const firstInput = form.querySelector('input[name="from_name"], input[name="name"]');
      if (firstInput) setTimeout(() => firstInput.focus({ preventScroll: true }), 260);
    });
  });
  if (form) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const raw = Object.fromEntries(new FormData(form));
      const roleVal = typeof getRole === 'function' ? getRole() : 'worker';
      const data = {
        name: String(raw.name || raw.from_name || '').trim(),
        phone: String(raw.phone || '').trim(),
        email: String(raw.email || raw.reply_to || '').trim(),
        subject: String(raw.subject || '').trim(),
        title: String(raw.title || '').trim(),
        message: String(raw.message || '').trim(),
        user_role: roleVal === 'student' ? 'Sinh viên' : 'Người đi làm',
        attachments: attachMgr ? attachMgr.getAttachments() : []
      };
      if (!data.name || !data.email || !data.title || !data.message) {
        if (typeof renderEmailStatus === 'function') {
          renderEmailStatus(statusBox, 'error', tr('Thiếu thông tin bắt buộc'), tr('Vui lòng điền đầy đủ họ tên, email, tiêu đề và nội dung.'));
        }
        toast(tr('Vui lòng điền đầy đủ thông tin trước khi gửi.'), 'error');
        return;
      }
      if (data.phone && typeof isValidPhoneNumber === 'function' && !isValidPhoneNumber(data.phone)) {
        if (typeof renderEmailStatus === 'function') {
          renderEmailStatus(statusBox, 'error', tr('Số điện thoại chưa hợp lệ'), tr('Vui lòng nhập số điện thoại hợp lệ (8–15 chữ số).'));
        }
        toast(tr('Số điện thoại chưa hợp lệ.'), 'error');
        return;
      }
      if (typeof isValidEmailAddress === 'function' && !isValidEmailAddress(data.email)) {
        if (typeof renderEmailStatus === 'function') {
          renderEmailStatus(statusBox, 'error', tr('Email chưa đúng định dạng'), tr('Vui lòng nhập đúng địa chỉ email để nhận phản hồi.'));
        }
        toast(tr('Địa chỉ email chưa đúng định dạng.'), 'error');
        return;
      }
      const button = form.querySelector('button[type="submit"]');
      const labelSpan = button ? button.querySelector('span') : null;
      const originalText = labelSpan ? labelSpan.textContent : (button ? button.textContent : '');
      if (button) button.disabled = true;
      if (labelSpan) labelSpan.textContent = tr('Đang gửi...');
      try {
        if (typeof sendUniSpaceEmail !== 'function') {
          throw new Error(tr('Chưa tải được cấu hình EmailJS.'));
        }
        const receiver = (typeof EMAIL_CONFIG !== 'undefined' && EMAIL_CONFIG.receiver) ? EMAIL_CONFIG.receiver : '20126875tkl@gmail.com';
        const result = await sendUniSpaceEmail(data, step => {
          if (typeof renderEmailStatus !== 'function') return;
          if (step === 'contact') {
            renderEmailStatus(statusBox, 'sending', tr('Đang gửi góp ý (1/2)...'), tr('Đang gửi thông báo đến') + ' ' + receiver + '.');
          } else if (step === 'auto_reply') {
            renderEmailStatus(statusBox, 'sending', tr('Đang gửi email xác nhận tự động (2/2)...'), tr('Đang gửi thư phản hồi tự động tới') + ' ' + data.email + '.');
          }
        });
        if (result.ok) {
          const attNote = data.attachments.length ? (' (' + tr('kèm ' + data.attachments.length + ' ảnh') + ')') : '';
          form.reset();
          if (typeof renderEmailStatus === 'function') {
            renderEmailStatus(
              statusBox,
              'success',
              tr('Đã gửi góp ý & email xác nhận thành công!') + attNote,
              tr('Cảm ơn') + ' ' + data.name + '! ' + tr('Thông báo đã gửi tới') + ' ' + receiver + ' ' + tr('và email tự động đã gửi đến') + ' ' + data.email + '.'
            );
          }
          toast(tr('Đã gửi góp ý thành công!') + attNote);
        } else {
          const codePrefix = result.status ? (tr('Mã') + ' ' + result.status + ': ') : '';
          const errTitle = result.step === 'auto_reply'
            ? tr('Không thể gửi email phản hồi tự động (Auto Reply)')
            : tr('Không thể gửi qua EmailJS');
          const errDetail = result.step === 'auto_reply'
            ? (tr('Góp ý đã gửi đến quản trị viên, nhưng bước gửi thư xác nhận tới') + ' ' + data.email + ' ' + tr('gặp lỗi') + ': ' + codePrefix + result.error)
            : (tr('Phản hồi lỗi') + ': ' + codePrefix + result.error);
          if (typeof renderEmailStatus === 'function') {
            renderEmailStatus(
              statusBox,
              'error',
              errTitle,
              errDetail,
              (result.step === 'contact' && typeof buildUniSpaceMailto === 'function') ? buildUniSpaceMailto(data) : ''
            );
          }
          toast(tr('Chưa gửi được') + ' (' + result.error + ').', 'error');
        }
      } catch (error) {
        console.error(error);
        if (typeof renderEmailStatus === 'function') {
          renderEmailStatus(
            statusBox,
            'error',
            tr('Lỗi kết nối EmailJS'),
            (error && error.message) || tr('Vui lòng thử lại sau ít phút.'),
            typeof buildUniSpaceMailto === 'function' ? buildUniSpaceMailto(data) : ''
          );
        }
        toast(tr('Chưa gửi được. Vui lòng thử lại sau.'), 'error');
      } finally {
        if (button) button.disabled = false;
        if (labelSpan) labelSpan.textContent = originalText || tr('Gửi tin');
      }
    });
  }
  const printCv = document.getElementById('printCv');
  if (printCv) printCv.addEventListener('click', () => window.print());
});
