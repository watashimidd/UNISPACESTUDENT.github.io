'use strict';
/* exported isValidPhoneNumber */
/* Cấu hình EmailJS 2 bước cho UniSpace (SDK @emailjs/browser v4):
   Bước 1 — Contact Us (template_w8lqbmd) -> gửi thông báo đến 20126875tkl@gmail.com
   Bước 2 — Auto Reply (template_4t6apgn) -> gửi phản hồi tự động cho người dùng
   Biến chính gửi lên EmailJS: { name, email, title, message } */
const EMAIL_CONFIG = {
  publicKey: '-sSAvmXu8rnBvziw7',
  serviceId: 'service_02ky569',
  contactTemplateId: 'template_w8lqbmd',
  autoReplyTemplateId: 'template_4t6apgn',
  receiver: '20126875tkl@gmail.com'
};
const FEEDBACK_MAX_IMAGES = 3;
const FEEDBACK_MAX_RAW_BYTES = 10 * 1024 * 1024;
const FEEDBACK_EMAILJS_TOTAL_BUDGET = 34000;
let emailJsInitialized = false;
function tEmail(text) {
  if (window.UniI18n && typeof window.UniI18n.t === 'function') {
    return window.UniI18n.t(text);
  }
  return text;
}
function formatAttachBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
function escapeAttrText(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(tEmail('Không đọc được tệp ảnh')));
    reader.readAsDataURL(file);
  });
}
function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(tEmail('Không thể giải mã hình ảnh')));
    img.src = src;
  });
}
async function compressImageDataUrl(srcDataUrl, maxDim, maxChars) {
  const img = await loadImageElement(srcDataUrl);
  let width = img.naturalWidth || img.width || 1;
  let height = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return srcDataUrl;
  let curW = width;
  let curH = height;
  let quality = 0.78;
  let output = '';
  for (let step = 0; step < 7; step++) {
    canvas.width = curW;
    canvas.height = curH;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, curW, curH);
    ctx.drawImage(img, 0, 0, curW, curH);
    output = canvas.toDataURL('image/jpeg', quality);
    if (!maxChars || output.length <= maxChars) break;
    if (quality > 0.38) {
      quality = Math.max(0.35, quality - 0.14);
    } else {
      curW = Math.max(120, Math.round(curW * 0.72));
      curH = Math.max(120, Math.round(curH * 0.72));
    }
  }
  return output || srcDataUrl;
}
function openFeedbackLightbox(src, caption) {
  let lb = document.getElementById('feedbackLightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'feedbackLightbox';
    lb.className = 'feedback-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', tEmail('Xem trước ảnh đính kèm'));
    lb.hidden = true;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'feedback-lightbox-close';
    closeBtn.setAttribute('aria-label', tEmail('Đóng xem trước ảnh'));
    closeBtn.textContent = '×';
    const imgEl = document.createElement('img');
    imgEl.alt = '';
    lb.appendChild(closeBtn);
    lb.appendChild(imgEl);
    document.body.appendChild(lb);
    const hide = () => { lb.hidden = true; };
    closeBtn.addEventListener('click', hide);
    lb.addEventListener('click', e => { if (e.target === lb) hide(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !lb.hidden) hide();
    });
  }
  const img = lb.querySelector('img');
  img.src = src;
  img.alt = caption || tEmail('Ảnh đính kèm');
  lb.hidden = false;
}
function initFeedbackAttachments(form) {
  if (!form || form._attachManager) return form && form._attachManager;
  const root = form.querySelector('[data-attach-root]');
  if (!root) return null;
  const dropzone = root.querySelector('[data-attach-dropzone]');
  const triggerBtn = root.querySelector('[data-attach-trigger]');
  const fileInput = root.querySelector('[data-attach-input]');
  const listEl = root.querySelector('[data-attach-list]');
  const countEl = root.querySelector('[data-attach-count]');
  const items = [];
  let pasteSeq = 0;
  function updateCountLabel() {
    if (!countEl) return;
    if (items.length === 0) {
      countEl.textContent = tEmail('Tối đa ' + FEEDBACK_MAX_IMAGES + ' ảnh (PNG, JPG, WebP)');
    } else {
      countEl.textContent = tEmail('Đã chọn ' + items.length + '/' + FEEDBACK_MAX_IMAGES + ' ảnh');
    }
  }
  function renderList() {
    if (!listEl) return;
    listEl.textContent = '';
    items.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'feedback-thumb';
      const previewBtn = document.createElement('button');
      previewBtn.type = 'button';
      previewBtn.className = 'feedback-thumb-preview';
      previewBtn.setAttribute('aria-label', tEmail('Xem lớn ảnh') + ' ' + item.name);
      previewBtn.addEventListener('click', () => openFeedbackLightbox(item.previewUrl, item.name));
      const img = document.createElement('img');
      img.src = item.previewUrl;
      img.alt = item.name;
      previewBtn.appendChild(img);
      const meta = document.createElement('div');
      meta.className = 'feedback-thumb-meta';
      const nameEl = document.createElement('span');
      nameEl.className = 'feedback-thumb-name';
      nameEl.title = item.name;
      nameEl.textContent = item.name;
      const sizeEl = document.createElement('span');
      sizeEl.className = 'feedback-thumb-size';
      sizeEl.textContent = formatAttachBytes(item.size);
      meta.appendChild(nameEl);
      meta.appendChild(sizeEl);
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'feedback-thumb-remove';
      removeBtn.setAttribute('aria-label', tEmail('Xóa ảnh') + ' ' + item.name);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        items.splice(index, 1);
        renderList();
        updateCountLabel();
      });
      card.appendChild(previewBtn);
      card.appendChild(meta);
      card.appendChild(removeBtn);
      listEl.appendChild(card);
    });
    updateCountLabel();
  }
  async function addFiles(fileList, sourceLabel) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;
    let added = 0;
    for (const file of files) {
      if (items.length >= FEEDBACK_MAX_IMAGES) {
        if (window.toast) toast(tEmail('Chỉ có thể đính kèm tối đa ' + FEEDBACK_MAX_IMAGES + ' ảnh.'), 'error');
        break;
      }
      if (!file.type || !file.type.startsWith('image/')) {
        if (window.toast) toast(tEmail('Vui lòng chỉ chọn tệp hình ảnh (PNG, JPG, WebP, GIF).'), 'error');
        continue;
      }
      if (file.size > FEEDBACK_MAX_RAW_BYTES) {
        if (window.toast) toast(tEmail('Ảnh vượt quá 10 MB, vui lòng chọn ảnh nhỏ hơn.'), 'error');
        continue;
      }
      try {
        const rawUrl = await readFileAsDataUrl(file);
        const previewUrl = await compressImageDataUrl(rawUrl, 720, 180000);
        const perImageBudget = Math.floor(FEEDBACK_EMAILJS_TOTAL_BUDGET / FEEDBACK_MAX_IMAGES);
        const dataUrl = await compressImageDataUrl(rawUrl, 560, perImageBudget);
        const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const fallbackName = 'anh-dan-' + (++pasteSeq) + '.' + ext;
        items.push({
          name: (file.name && file.name.trim()) ? file.name.trim() : fallbackName,
          size: file.size || Math.round(dataUrl.length * 0.75),
          previewUrl: previewUrl,
          dataUrl: dataUrl
        });
        added++;
      } catch (err) {
        if (window.toast) toast(tEmail('Không thể xử lý ảnh') + ': ' + (err && err.message ? err.message : ''), 'error');
      }
    }
    if (added > 0) {
      renderList();
      if (window.toast) {
        toast(sourceLabel === 'paste'
          ? tEmail('Đã dán ' + added + ' ảnh vào góp ý!')
          : tEmail('Đã đính kèm ' + added + ' ảnh!'));
      }
    }
  }
  if (triggerBtn && fileInput) {
    triggerBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length) {
        addFiles(fileInput.files, 'picker');
      }
      fileInput.value = '';
    });
  }
  if (dropzone) {
    ['dragenter', 'dragover'].forEach(evtName => {
      dropzone.addEventListener(evtName, e => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach(evtName => {
      dropzone.addEventListener(evtName, e => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
      });
    });
    dropzone.addEventListener('drop', e => {
      const dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length) {
        addFiles(dt.files, 'drop');
      }
    });
  }
  form.addEventListener('paste', e => {
    const cd = e.clipboardData;
    if (!cd) return;
    const pastedImages = [];
    if (cd.items && cd.items.length) {
      for (let i = 0; i < cd.items.length; i++) {
        const it = cd.items[i];
        if (it.kind === 'file' && it.type && it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) pastedImages.push(f);
        }
      }
    }
    if (!pastedImages.length && cd.files && cd.files.length) {
      for (let i = 0; i < cd.files.length; i++) {
        if (cd.files[i].type && cd.files[i].type.startsWith('image/')) {
          pastedImages.push(cd.files[i]);
        }
      }
    }
    if (pastedImages.length) {
      e.preventDefault();
      addFiles(pastedImages, 'paste');
    }
  });
  form.addEventListener('reset', () => {
    items.length = 0;
    renderList();
  });
  document.addEventListener('unispace:languagechange', updateCountLabel);
  const manager = {
    getAttachments: () => items.map(it => ({
      name: it.name,
      size: it.size,
      dataUrl: it.dataUrl
    })),
    clear: () => {
      items.length = 0;
      renderList();
    },
    addFiles: addFiles
  };
  form._attachManager = manager;
  updateCountLabel();
  return manager;
}
window.initFeedbackAttachments = initFeedbackAttachments;
function isValidPhoneNumber(phone) {
  const clean = String(phone || '').trim();
  if (!clean) return true;
  if (!/^[0-9+\-\s().]{8,20}$/.test(clean)) return false;
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}
function normalizeContactPayload(payload) {
  const name = String(payload.name || payload.from_name || '').trim();
  const phone = String(payload.phone || '').trim();
  const email = String(payload.email || payload.reply_to || '').trim();
  const subject = String(payload.subject || '').trim();
  const title = String(payload.title || subject || '').trim() || 'Liên hệ từ UniSpace';
  const message = String(payload.message || '').trim();
  const attachments = Array.isArray(payload.attachments) ? payload.attachments : [];
  return {
    name: name,
    phone: phone,
    email: email,
    subject: subject,
    title: title,
    message: message,
    user_role: payload.user_role || '',
    attachments: attachments
  };
}
function buildUniSpaceMailto(payload) {
  const data = normalizeContactPayload(payload);
  const receiver = EMAIL_CONFIG.receiver || '20126875tkl@gmail.com';
  const topicPrefix = (data.subject && data.subject !== data.title) ? ('[' + data.subject + '] ') : '';
  const subject = '[UniSpace] ' + topicPrefix + data.title;
  const attachLine = data.attachments.length
    ? (tEmail('Ảnh đính kèm (vui lòng đính kèm thủ công)') + ': ' + data.attachments.map(a => a.name).join(', '))
    : '';
  const bodyLines = [
    data.message,
    attachLine,
    '',
    '---',
    tEmail('Người gửi') + ': ' + (data.name || tEmail('Khách')),
    data.phone ? (tEmail('Số điện thoại') + ': ' + data.phone) : '',
    tEmail('Email phản hồi') + ': ' + data.email,
    data.user_role ? (tEmail('Vai trò') + ': ' + data.user_role) : ''
  ].filter(Boolean).join('\n');
  return 'mailto:' + receiver + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(bodyLines);
}
/** Tạo tham số cho bước 1: Contact Us (template_w8lqbmd -> 20126875tkl@gmail.com) */
function buildContactUsParams(payload, includeImageData) {
  const data = normalizeContactPayload(payload);
  const nowStr = new Date().toLocaleString('vi-VN');
  const attachments = data.attachments;
  const attachSummary = attachments.length
    ? attachments.map(a => a.name + ' (' + formatAttachBytes(a.size) + ')').join(', ')
    : 'Không có';
  const msgParts = [data.message];
  if (data.subject && data.subject !== data.title) msgParts.push('[Chủ đề: ' + data.subject + ']');
  if (data.phone) msgParts.push('[Số điện thoại: ' + data.phone + ']');
  if (attachments.length) msgParts.push('[Đính kèm ' + attachments.length + ' ảnh: ' + attachSummary + ']');
  const msgWithAttachNote = msgParts.join('\n\n');
  const attachData = includeImageData === false ? [] : attachments;
  const attachHtml = attachData.map(a =>
    '<div style="margin-top:8px;"><p style="margin:0 0 4px;font-size:12px;color:#555;">' +
    escapeAttrText(a.name) + '</p><img src="' + escapeAttrText(a.dataUrl) +
    '" alt="' + escapeAttrText(a.name) + '" style="max-width:100%;border-radius:8px;border:1px solid #ddd;"></div>'
  ).join('');
  const fullSubject = (data.subject && data.subject !== data.title)
    ? ('[' + data.subject + '] ' + data.title)
    : data.title;
  return {
    name: data.name,
    phone: data.phone,
    email: data.email,
    title: data.title,
    topic: data.subject || 'Góp ý',
    message: msgWithAttachNote,
    to_email: EMAIL_CONFIG.receiver,
    from_name: data.name,
    reply_to: data.email,
    subject: fullSubject,
    user_role: data.user_role || 'Khách',
    sent_at: nowStr,
    attachments_count: attachments.length,
    attachments_info: attachSummary,
    attachment_html: attachHtml,
    attachment_1: (attachData[0] && attachData[0].dataUrl) || '',
    attachment_2: (attachData[1] && attachData[1].dataUrl) || '',
    attachment_3: (attachData[2] && attachData[2].dataUrl) || ''
  };
}
/** Tạo tham số cho bước 2: Auto Reply (template_4t6apgn -> email người dùng) */
function buildAutoReplyParams(payload) {
  const data = normalizeContactPayload(payload);
  return {
    name: data.name,
    email: data.email,
    title: data.title,
    topic: data.subject || 'Góp ý',
    subject: data.subject || data.title,
    message: data.message,
    to_email: data.email,
    reply_to: EMAIL_CONFIG.receiver
  };
}
async function sendEmailJsTemplate(templateId, templateParams) {
  const cfg = EMAIL_CONFIG;
  if (!(cfg.publicKey && cfg.serviceId && templateId)) {
    return { ok: false, status: 0, error: tEmail('Chưa cấu hình đầy đủ mã EmailJS.') };
  }
  if (window.emailjs && typeof window.emailjs.send === 'function') {
    try {
      if (!emailJsInitialized && typeof window.emailjs.init === 'function') {
        window.emailjs.init({ publicKey: cfg.publicKey });
        emailJsInitialized = true;
      }
      const res = await window.emailjs.send(cfg.serviceId, templateId, templateParams, {
        publicKey: cfg.publicKey
      });
      return {
        ok: true,
        status: (res && res.status) || 200,
        text: (res && res.text) || 'OK',
        via: 'EmailJS SDK'
      };
    } catch (err) {
      if (err && err.status >= 400 && err.status < 500) {
        const detail = (err.text || err.message) || tEmail('Lỗi khi gửi qua EmailJS SDK');
        return { ok: false, status: err.status, error: String(detail).trim() };
      }
    }
  }
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: cfg.serviceId,
        template_id: templateId,
        user_id: cfg.publicKey,
        template_params: templateParams
      })
    });
    const text = (await res.text()).trim();
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: text || ('HTTP ' + res.status)
      };
    }
    return {
      ok: true,
      status: res.status || 200,
      text: text || 'OK',
      via: 'EmailJS API'
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: (err && err.message) || tEmail('Không thể kết nối tới máy chủ EmailJS')
    };
  }
}
/**
 * Quy trình gửi 2 bước tuần tự theo cấu hình EmailJS:
 * 1) Gửi Contact Us (template_w8lqbmd) tới 20126875tkl@gmail.com
 * 2) Nếu bước 1 thành công -> gửi tiếp Auto Reply (template_4t6apgn) tới người dùng
 * 3) Nếu 1 trong 2 bước thất bại -> trả về ok: false kèm bước lỗi để hiển thị cho người dùng
 */
async function sendUniSpaceEmail(payload, onStep) {
  const cfg = EMAIL_CONFIG;
  const data = normalizeContactPayload(payload);
  const hasAttachments = data.attachments.length > 0;
  // Bước 1: Contact Us (template_w8lqbmd)
  if (typeof onStep === 'function') onStep('contact');
  let contactRes = await sendEmailJsTemplate(cfg.contactTemplateId, buildContactUsParams(data, true));
  // Nếu vượt giới hạn dung lượng (413) do ảnh đính kèm, thử nén mạnh hơn 1 lần
  if (!contactRes.ok && contactRes.status === 413 && hasAttachments) {
    try {
      const compactAttachments = [];
      const tightBudget = Math.floor(16000 / data.attachments.length);
      for (const att of data.attachments) {
        const smaller = await compressImageDataUrl(att.dataUrl, 320, tightBudget);
        compactAttachments.push({ name: att.name, size: att.size, dataUrl: smaller });
      }
      contactRes = await sendEmailJsTemplate(
        cfg.contactTemplateId,
        buildContactUsParams(Object.assign({}, data, { attachments: compactAttachments }), true)
      );
    } catch (e) { /* giữ nguyên lỗi gốc */ }
  }
  if (!contactRes.ok) {
    return {
      ok: false,
      step: 'contact',
      contactSent: false,
      status: contactRes.status,
      error: contactRes.error
    };
  }
  // Bước 2: Auto Reply (template_4t6apgn)
  if (typeof onStep === 'function') onStep('auto_reply');
  const autoReplyRes = await sendEmailJsTemplate(cfg.autoReplyTemplateId, buildAutoReplyParams(data));
  if (!autoReplyRes.ok) {
    return {
      ok: false,
      step: 'auto_reply',
      contactSent: true,
      status: autoReplyRes.status,
      error: autoReplyRes.error
    };
  }
  return {
    ok: true,
    step: 'done',
    status: autoReplyRes.status || contactRes.status || 200,
    text: contactRes.text || 'OK',
    via: contactRes.via,
    contactResult: contactRes,
    autoReplyResult: autoReplyRes
  };
}
function renderEmailStatus(box, state, title, detail, mailtoUrl) {
  if (!box) return;
  box.hidden = false;
  box.className = 'feedback-status is-' + state;
  box.textContent = '';
  const strong = document.createElement('strong');
  strong.textContent = title;
  box.appendChild(strong);
  if (detail) {
    const desc = document.createElement('span');
    desc.className = 'feedback-status-detail';
    desc.textContent = detail;
    box.appendChild(desc);
  }
  if (mailtoUrl) {
    const link = document.createElement('a');
    link.href = mailtoUrl;
    link.className = 'feedback-fallback-link';
    link.textContent = tEmail('Mở ứng dụng email để gửi thủ công →');
    box.appendChild(link);
  }
}
function isValidEmailAddress(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}
document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('quickEmailModal');
  const form = document.getElementById('quickEmailForm');
  const statusBox = document.getElementById('quickEmailStatus');
  const submitBtn = document.getElementById('quickEmailSubmitBtn');
  const attachMgr = form ? initFeedbackAttachments(form) : null;
  document.querySelectorAll('[data-open-email-modal]').forEach(trigger => {
    trigger.addEventListener('click', event => {
      if (!modal) return;
      event.preventDefault();
      if (statusBox) {
        statusBox.hidden = true;
        statusBox.textContent = '';
      }
      if (typeof showModal === 'function') showModal('quickEmailModal');
      else modal.classList.add('open');
      const nameInput = form ? form.querySelector('input[name="from_name"], input[name="name"]') : null;
      if (nameInput) setTimeout(() => nameInput.focus(), 60);
    });
  });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="mailto:"]');
    if (!link || link.hasAttribute('data-open-email-modal')) return;
    const rawHref = link.getAttribute('href') || '';
    const bodyPart = rawHref.slice(7);
    const qIdx = bodyPart.indexOf('?');
    const address = qIdx === -1 ? bodyPart : bodyPart.slice(0, qIdx);
    const query = qIdx === -1 ? '' : bodyPart.slice(qIdx + 1);
    if (navigator.clipboard && address) {
      navigator.clipboard.writeText(address).then(() => { if (window.toast) toast(tEmail('Đã sao chép địa chỉ email.')); }).catch(() => {});
    }
    if (!window.matchMedia('(pointer: coarse)').matches) {
      event.preventDefault();
      const params = new URLSearchParams(query);
      let gmailUrl = 'https://mail.google.com/mail/?view=cm&to=' + encodeURIComponent(address);
      if (params.get('subject')) gmailUrl += '&su=' + encodeURIComponent(params.get('subject'));
      if (params.get('body')) gmailUrl += '&body=' + encodeURIComponent(params.get('body'));
      window.open(gmailUrl, '_blank', 'noopener');
    }
  });
  if (form) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const raw = Object.fromEntries(new FormData(form));
      const roleVal = typeof getRole === 'function' ? getRole() : 'worker';
      const attachments = attachMgr ? attachMgr.getAttachments() : [];
      const data = {
        name: String(raw.name || raw.from_name || '').trim(),
        email: String(raw.email || raw.reply_to || '').trim(),
        subject: String(raw.subject || '').trim(),
        title: String(raw.title || '').trim(),
        message: String(raw.message || '').trim(),
        user_role: roleVal === 'student' ? 'Sinh viên' : 'Người đi làm',
        attachments: attachments
      };
      if (!data.name || !data.email || !data.title || !data.message) {
        renderEmailStatus(statusBox, 'error', tEmail('Thiếu thông tin bắt buộc'), tEmail('Vui lòng điền đầy đủ họ tên, email, tiêu đề và nội dung trước khi gửi.'));
        if (window.toast) toast(tEmail('Vui lòng điền đầy đủ thông tin trước khi gửi.'), 'error');
        return;
      }
      if (!isValidEmailAddress(data.email)) {
        renderEmailStatus(statusBox, 'error', tEmail('Email chưa đúng định dạng'), tEmail('Vui lòng kiểm tra lại địa chỉ email để nhận phản hồi.'));
        if (window.toast) toast(tEmail('Địa chỉ email chưa đúng định dạng.'), 'error');
        return;
      }
      const defaultLabel = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = tEmail('Đang gửi...');
      }
      const result = await sendUniSpaceEmail(data, step => {
        if (step === 'contact') {
          renderEmailStatus(statusBox, 'sending', tEmail('Đang gửi email liên hệ (1/2)...'), tEmail('Đang gửi thông báo đến') + ' ' + EMAIL_CONFIG.receiver + '.');
        } else if (step === 'auto_reply') {
          renderEmailStatus(statusBox, 'sending', tEmail('Đang gửi email xác nhận tự động (2/2)...'), tEmail('Đang gửi thư phản hồi tự động tới') + ' ' + data.email + '.');
        }
      });
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = defaultLabel || tEmail('Gửi email');
      }
      if (result.ok) {
        form.reset();
        const attNote = attachments.length ? (' (' + tEmail('kèm ' + attachments.length + ' ảnh') + ')') : '';
        renderEmailStatus(
          statusBox,
          'success',
          tEmail('Đã gửi email & thư xác nhận thành công!') + attNote,
          tEmail('Thông báo đã gửi tới') + ' ' + EMAIL_CONFIG.receiver + ' ' + tEmail('và email tự động đã gửi đến') + ' ' + data.email + '.'
        );
        if (window.toast) toast(tEmail('Đã gửi email thành công!') + attNote);
      } else {
        const statusText = result.status ? (tEmail('Mã') + ' ' + result.status + ': ') : '';
        const errTitle = result.step === 'auto_reply'
          ? tEmail('Không thể gửi email phản hồi tự động (Auto Reply)')
          : tEmail('EmailJS chưa gửi được email liên hệ');
        const errDetail = result.step === 'auto_reply'
          ? (tEmail('Tin nhắn đã gửi đến quản trị viên, nhưng bước gửi thư xác nhận tới') + ' ' + data.email + ' ' + tEmail('gặp lỗi') + ': ' + statusText + result.error)
          : (tEmail('Phản hồi lỗi') + ': ' + statusText + result.error);
        renderEmailStatus(
          statusBox,
          'error',
          errTitle,
          errDetail,
          result.step === 'contact' ? buildUniSpaceMailto(data) : ''
        );
        if (window.toast) toast(tEmail('Gửi email thất bại') + ': ' + result.error, 'error');
      }
    });
  }
});
