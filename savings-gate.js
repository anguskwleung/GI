/* Password gate only. Savings figures and calculator code stay inside data/savings.enc.json. */
(() => {
  'use strict';
  const SESSION_KEY = 'gi.savings.module.v1';

  const el = (tag, attrs, ...kids) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (key === 'class') node.className = value;
      else if (value === true) node.setAttribute(key, '');
      else if (value !== false && value != null) node.setAttribute(key, String(value));
    }
    for (const kid of kids) {
      if (kid == null || kid === false) continue;
      node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return node;
  };

  const section = el('main', { id: 'savingsWorkspace', class: 'workspace new-workspace', hidden: true });
  const form = el('form', { id: 'savingsLock', class: 'quote-form' });
  const password = el('input', { id: 'savingsPassword', type: 'password', autocomplete: 'current-password', required: true, 'aria-describedby': 'savingsLockNote' });
  const error = el('p', { id: 'savingsError', class: 'error-message', role: 'alert', hidden: true });
  const button = el('button', { type: 'submit', class: 'dark-button', id: 'savingsUnlock' }, '解鎖');
  form.append(
    el('h2', {}, '儲蓄計劃'),
    el('p', { class: 'intro' }, '三個儲蓄試算要輸入密碼，先會喺呢個瀏覽器入面解密同顯示。'),
    el('label', { class: 'field', for: 'savingsPassword' }, '密碼', password),
    error,
    button,
    el('p', { id: 'savingsLockNote', class: 'source-note' }, '密碼唔會儲存，亦唔會上傳。密碼正確先解密；密碼錯會顯示錯誤。解鎖狀態只保留喺呢個分頁，關頁就失效。'),
  );
  const app = el('div', { id: 'savingsApp', hidden: true });
  section.append(form, app);
  const anchor = document.getElementById('accidentWorkspace') || document.getElementById('helperWorkspace');
  anchor.after(section);

  function bytesFromBase64(value) {
    const binary = atob(value);
    const out = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) out[index] = binary.charCodeAt(index);
    return out;
  }

  async function decryptBlob(blob, passphrase) {
    const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: bytesFromBase64(blob.salt), iterations: blob.iterations, hash: blob.hash || 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytesFromBase64(blob.iv) },
      key,
      bytesFromBase64(blob.ct),
    );
    return new TextDecoder().decode(plain);
  }

  function showError(message) {
    error.hidden = false;
    error.textContent = message;
  }

  function mountCode(code) {
    globalThis.GISavings = undefined;
    const run = new Function(code);
    run();
    if (!globalThis.GISavings || typeof globalThis.GISavings.mount !== 'function') {
      throw new Error('解密後的內容無法顯示。');
    }
    form.hidden = true;
    app.hidden = false;
    app.replaceChildren();
    globalThis.GISavings.mount(app);
    globalThis.GISavingsLock = () => {
      sessionStorage.removeItem(SESSION_KEY);
      globalThis.GISavings = undefined;
      app.replaceChildren();
      app.hidden = true;
      form.hidden = false;
      password.value = '';
      error.hidden = true;
    };
  }

  async function loadBlob() {
    if (globalThis.__SAVINGS_BLOB) return globalThis.__SAVINGS_BLOB;
    const response = await fetch('data/savings.enc.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('未能載入加密檔。');
    return response.json();
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.hidden = true;
    const passphrase = password.value;
    password.value = '';
    if (!passphrase) {
      showError('請輸入密碼。');
      return;
    }
    button.disabled = true;
    const original = button.textContent;
    button.textContent = '正在解密…';
    try {
      const blob = await loadBlob();
      const code = await decryptBlob(blob, passphrase);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: blob.id, code }));
      mountCode(code);
    } catch (err) {
      sessionStorage.removeItem(SESSION_KEY);
      const failed = err && (err.name === 'OperationError' || err.name === 'InvalidAccessError');
      showError(failed ? '密碼不正確，未能解鎖。' : '未能解密。請再試一次。');
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  });

  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      loadBlob().then((blob) => {
        if (!parsed || parsed.id !== blob.id || typeof parsed.code !== 'string') {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        try { mountCode(parsed.code); } catch { sessionStorage.removeItem(SESSION_KEY); }
      }).catch(() => {});
    }
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
  }
})();
