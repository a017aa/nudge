import { language, localize, t, translateError } from './i18n.js';

const TOKEN_KEY = 'nudge_token';
const CAPACITY = 6;
const MEMBER_LIMIT = 47;
const COLORS = ['#B48A5A', '#6A8E7F', '#C96442', '#8B7B6B', '#A5746B', '#7D8CA3', '#6E7F6A'];

const state = {
  token: localStorage.getItem(TOKEN_KEY) || '',
  user: null,
  view: '',
  config: { whatsappNumber: '' },
  plans: [],
  users: [],
  methods: [],
  payments: []
};

const ICONS = {
  asterisk: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
  receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2Z"/><path d="M9 7h6M9 11h6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"/>',
  whatsapp: '<path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.5 4.1 1.6 5.9L.2 24l6.5-1.7a11.8 11.8 0 0 0 5.5 1.4h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.6-8.4ZM12.2 21.6c-1.7 0-3.4-.5-4.9-1.3l-.4-.2-3.9 1 1-3.8-.2-.4a9.8 9.8 0 1 1 8.4 4.7Zm5.4-7.3c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.2-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.5-.6c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.6 0-.2-.7-1.6-.9-2.2-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1.1 2.8 1.2 3c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4Z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2 2M14 9l2 2"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .35 2 .7 2.9a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.45c.9.35 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  alert: '<path d="M10.3 3.7 2.4 17a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>'
};

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
})[char]);

function icon(name, className = 'h-4 w-4') {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.alert}</svg>`;
}

function logo(compact = false) {
  return `<span class="inline-flex items-center gap-2.5">
    <span class="logo-mark">${icon('asterisk', 'h-5 w-5')}</span>
    ${compact ? '' : '<span class="font-display text-[25px] font-medium tracking-[-0.03em]">nudge</span>'}
  </span>`;
}

const THEME_KEY = 'nudge_theme';

function isDarkTheme() {
  return document.documentElement.classList.contains('dark');
}

function themeToggleIcon() {
  return icon(isDarkTheme() ? 'sun' : 'moon', 'h-4 w-4');
}

function utilityControls() {
  return `<div class="flex items-center gap-1.5">
    <select class="select !min-h-[32px] !w-auto !rounded-lg !py-0 !pl-2.5 !pr-7 !text-[10px] font-semibold" data-language-select aria-label="${t('Language')}">
      ${['en', 'az', 'tr'].map((code) => `<option value="${code}" ${language === code ? 'selected' : ''}>${code.toUpperCase()}</option>`).join('')}
    </select>
    <button class="btn-icon" type="button" data-action="toggle-theme" aria-label="Toggle dark mode">${themeToggleIcon()}</button>
  </div>`;
}

function syncThemeControls() {
  document.querySelectorAll('[data-action="toggle-theme"]').forEach((button) => {
    button.innerHTML = themeToggleIcon();
  });
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts.at(-1)?.[0] || '')).toUpperCase() || '?';
}

function avatar(name, size = 'h-9 w-9 text-[11px]') {
  const color = COLORS[[...String(name || '')].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLORS.length];
  return `<span class="avatar ${size}" style="background:${color}">${esc(initials(name))}</span>`;
}

function profileAvatar(user, size = 'h-9 w-9 text-[11px]') {
  if (user?.avatarDataUrl) {
    return `<img class="avatar object-cover ${size}" src="${esc(user.avatarDataUrl)}" alt="${t('Profile picture')}">`;
  }
  return avatar(user?.fullName, size);
}

function waLink(member) {
  const number = String(member.phone || '').replace(/\D/g, '');
  if (!number) return '';
  const firstName = String(member.fullName || '').split(' ')[0];
  const message = {
    en: `Hi ${firstName}, a quick reminder to submit your Spotify Family payment receipt.`,
    az: `Salam, ${firstName}! Spotify Family ödəniş qəbzini yükləməyinizi xatırladırıq.`,
    tr: `Merhaba ${firstName}, Spotify Family ödeme makbuzunuzu yüklemeniz için kısa bir hatırlatma.`
  }[language];
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function waButton(member, { label = true } = {}) {
  const href = waLink(member);
  if (!href) {
    return `<span class="btn-secondary btn-sm cursor-not-allowed opacity-45" title="Member has no phone number">${icon('whatsapp', 'h-3.5 w-3.5')}${label ? ' WhatsApp' : ''}</span>`;
  }
  return `<a class="btn-secondary btn-sm" href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="Open WhatsApp">${icon('whatsapp', 'h-3.5 w-3.5')}${label ? ' WhatsApp' : ''}</a>`;
}

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function api(path, { method = 'GET', body, formData, publicRequest = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (state.token && !publicRequest) headers.Authorization = `Bearer ${state.token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: formData || (body === undefined ? undefined : JSON.stringify(body))
    });
  } catch {
    throw new ApiError(0, t('Could not reach the server.'), 'NETWORK_ERROR');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && !publicRequest) {
      clearSession();
      showLogin(t('Your session expired. Sign in again.'));
    }
    const code = data?.error?.code || `HTTP_${response.status}`;
    throw new ApiError(response.status, translateError(code, data?.error?.message || t('Request failed.')), code);
  }
  return data;
}

async function fileBlob(path) {
  const response = await fetch(path, {
    headers: { Authorization: `Bearer ${state.token}` }
  });
  if (!response.ok) {
    if (response.status === 401) {
      clearSession();
      showLogin(t('Your session expired. Sign in again.'));
    }
    throw new ApiError(response.status, t('Receipt could not be opened.'));
  }
  return response.blob();
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem(TOKEN_KEY, token);
}

function clearSession() {
  state.token = '';
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
}

function toast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  const element = document.createElement('div');
  element.className = 'toast';
  element.innerHTML = `<span class="${type === 'error' ? 'text-danger' : 'text-sage'}">${icon(type === 'error' ? 'alert' : 'check', 'h-4 w-4')}</span>
    <p class="flex-1 leading-relaxed">${esc(message)}</p>
    <button class="text-muted hover:text-ink" data-dismiss aria-label="Dismiss">${icon('close', 'h-3.5 w-3.5')}</button>`;
  root.appendChild(element);
  localize(element);
  element.querySelector('[data-dismiss]').addEventListener('click', () => element.remove());
  setTimeout(() => element.remove(), 4200);
}

function openModal({ title, subtitle = '', body, footer = '', onMount, onClose }) {
  const root = document.getElementById('modal-root');
  const previous = document.activeElement;
  const wrapper = document.createElement('div');
  wrapper.className = 'modal-backdrop';
  wrapper.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-header">
        <div>
          <h2 class="font-display text-[24px] leading-tight">${esc(title)}</h2>
          ${subtitle ? `<p class="mt-1 text-[12px] text-muted">${esc(subtitle)}</p>` : ''}
        </div>
        <button class="btn-icon" data-modal-close aria-label="Close">${icon('close', 'h-4 w-4')}</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    </div>`;
  root.replaceChildren(wrapper);
  localize(wrapper);
  document.body.classList.add('overflow-hidden');

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    root.replaceChildren();
    document.body.classList.remove('overflow-hidden');
    document.removeEventListener('keydown', onKey);
    onClose?.();
    if (previous instanceof HTMLElement) previous.focus();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };

  wrapper.addEventListener('click', (event) => {
    if (event.target === wrapper || event.target.closest('[data-modal-close]')) close();
  });
  document.addEventListener('keydown', onKey);
  onMount?.(wrapper, close);
  return close;
}

function confirmDialog(title, message, onConfirm) {
  const close = openModal({
    title,
    body: `<p class="text-[13px] leading-relaxed text-ink-soft">${esc(message)}</p>`,
    footer: `<button class="btn-secondary" data-modal-close>Cancel</button>
      <button class="btn-primary" id="confirm-action">Confirm</button>`,
    onMount: (root, closeModal) => {
      root.querySelector('#confirm-action').addEventListener('click', async () => {
        const button = root.querySelector('#confirm-action');
        button.disabled = true;
        try {
          await onConfirm();
          closeModal();
        } catch (error) {
          button.disabled = false;
          toast(error.message, 'error');
        }
      });
    }
  });
  return close;
}

function setButtonBusy(button, busy) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.innerHTML;
    button.disabled = true;
    button.innerHTML = t('Saving…');
  } else {
    button.disabled = false;
    button.innerHTML = button.dataset.label || button.innerHTML;
  }
  localize(button);
}

function paymentStatus(status) {
  return {
    pending: '<span class="badge-pending">Pending review</span>',
    approved: '<span class="badge-approved">Approved</span>',
    rejected: '<span class="badge-rejected">Rejected</span>'
  }[status] || '<span class="badge-neutral">Unknown</span>';
}

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  az: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'],
  tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
};

function fmtDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return `${date.getDate()} ${MONTHS[language][date.getMonth()]} ${date.getFullYear()}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function pageHeader(eyebrow, title, description, actions = '') {
  return `<header class="flex flex-col gap-5 pb-7 lg:flex-row lg:items-end lg:justify-between">
    <div>
      <p class="eyebrow mb-2">${esc(eyebrow)}</p>
      <h1 class="page-title">${esc(title)}</h1>
      <p class="mt-3 max-w-[620px] text-[13px] leading-relaxed text-muted">${esc(description)}</p>
    </div>
    ${actions ? `<div class="flex items-center gap-2">${actions}</div>` : ''}
  </header>`;
}

function loadingView() {
  return `<div class="space-y-4">
    <div class="skeleton h-3 w-24"></div>
    <div class="skeleton h-10 w-64"></div>
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      ${'<div class="skeleton h-28 rounded-2xl"></div>'.repeat(4)}
    </div>
    <div class="skeleton h-64 rounded-2xl"></div>
  </div>`;
}

function emptyState(title, text, action = '') {
  return `<div class="empty-state">
    <span class="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-surface text-muted">${icon('layers', 'h-5 w-5')}</span>
    <h3 class="font-display text-[22px]">${esc(title)}</h3>
    <p class="mt-1.5 max-w-[360px] text-[12px] leading-relaxed text-muted">${esc(text)}</p>
    ${action ? `<div class="mt-5">${action}</div>` : ''}
  </div>`;
}

function loginTemplate() {
  return `<div class="flex min-h-screen items-center justify-center px-5 py-12">
    <div class="fixed right-4 top-4 z-20 rounded-xl border border-line bg-paper/85 p-1.5 shadow-card backdrop-blur">${utilityControls()}</div>
    <div class="w-full max-w-[390px]">
      <div class="mb-12 flex justify-center">${logo()}</div>
      <p class="eyebrow mb-3">Welcome back</p>
      <h1 class="font-display text-[38px] leading-[1.05] tracking-[-0.035em]">Sign in</h1>
      <p class="mt-3 text-[12.5px] leading-relaxed text-muted">Use the account created for you by the admin.</p>
      <div id="login-error" class="mt-5 hidden rounded-xl border border-danger/30 bg-danger-soft/60 px-3.5 py-3 text-[11.5px] text-danger"></div>
      <form id="login-form" class="mt-7 space-y-4">
        <label class="field"><span class="label">Email</span><input class="input" type="email" name="email" autocomplete="username" required autofocus placeholder="you@example.com"></label>
        <label class="field"><span class="label">Password</span><input class="input" type="password" name="password" autocomplete="current-password" required placeholder="••••••••"></label>
        <button class="btn-primary w-full !py-3" type="submit">Sign in ${icon('arrowRight', 'h-4 w-4')}</button>
      </form>
      <p class="mt-8 text-center text-[10px] leading-relaxed text-muted">Accounts are created by the admin. <a href="https://wa.me/994503963693" id="contact">Click here </a> if you are interested.</p>
    </div>
  </div>`;
}

function showLogin(message = '') {
  stopRealtime();
  clearSession();
  state.plans = [];
  state.users = [];
  state.methods = [];
  state.payments = [];
  state.config.whatsappNumber = '';
  document.getElementById('app-root').classList.add('hidden');
  document.getElementById('app-root').innerHTML = '';
  document.getElementById('modal-root').replaceChildren();
  document.body.classList.remove('overflow-hidden');
  const root = document.getElementById('login-root');
  root.classList.remove('hidden');
  root.innerHTML = loginTemplate();
  document.title = `${t('Sign in')} · Nudge`;

  if (message) {
    const box = document.getElementById('login-error');
    box.textContent = message;
    box.classList.remove('hidden');
  }

  localize(root);

  document.getElementById('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const box = document.getElementById('login-error');
    box.classList.add('hidden');
    setButtonBusy(button, true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        publicRequest: true,
        body: {
          email: form.elements.email.value.trim(),
          password: form.elements.password.value
        }
      });
      saveSession(data.token, data.user);
      root.classList.add('hidden');
      await enterApp();
    } catch (error) {
      box.textContent = error.message;
      box.classList.remove('hidden');
    } finally {
      setButtonBusy(button, false);
    }
  });
}

function navItems() {
  return state.user.role === 'admin'
    ? [
        ['overview', 'Overview', 'grid'],
        ['plans', 'Family plans', 'layers'],
        ['members', 'Members', 'users'],
        ['payments', 'Payments', 'receipt'],
        ['payment-methods', 'Payment methods', 'card']
      ]
    : [
        ['my-plan', 'My plan', 'layers'],
        ['payments', 'Payments', 'receipt']
      ];
}

function renderApp() {
  const admin = state.user.role === 'admin';
  const items = navItems();
  document.getElementById('login-root').classList.add('hidden');
  document.getElementById('app-root').classList.remove('hidden');
  const appRoot = document.getElementById('app-root');
  appRoot.innerHTML = `
    <div class="min-h-screen lg:pl-[252px]">
      <button class="fixed inset-0 z-40 hidden bg-black/20 backdrop-blur-[1px] lg:hidden" id="menu-backdrop" data-action="close-menu" aria-label="Close menu"></button>
      <aside id="sidebar" class="sidebar-edge fixed inset-y-0 left-0 z-50 flex w-[252px] -translate-x-full flex-col bg-surface px-3.5 py-5 transition-transform lg:translate-x-0" aria-label="Main menu">
        <div class="flex items-center justify-between px-2">${logo()}<button class="btn-icon lg:hidden" data-action="close-menu" aria-label="Close menu">${icon('close', 'h-4 w-4')}</button></div>
        ${admin ? `<div class="mx-1 mt-7 flex items-center gap-2.5 rounded-xl border border-line bg-paper/50 px-3 py-2.5">
          <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-paper">${icon('grid', 'h-3.5 w-3.5')}</span>
          <div><p class="text-[10.5px] font-semibold">Admin console</p><p class="mt-0.5 text-[9px] uppercase tracking-[0.13em] text-muted">Spotify Family</p></div>
        </div>` : ''}
        <nav class="mt-7 space-y-1">
          <p class="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">${admin ? 'Manage' : 'Account'}</p>
          ${items.map(([view, label, iconName]) => `
            <button class="nav-item w-full" data-action="navigate" data-view="${view}" data-nav="${view}">
              ${icon(iconName)}<span class="flex-1 text-left">${label}</span>
            </button>`).join('')}
          ${admin ? `<button class="nav-item w-full" data-action="edit-profile">
            ${icon('edit')}<span class="flex-1 text-left">Admin profile</span>
          </button>` : ''}
        </nav>
        <div class="mt-auto space-y-2 pt-6">
          <div class="flex items-center justify-between px-1">${utilityControls()}</div>
          <div class="rounded-xl border border-line bg-paper/60 p-2">
            <div class="flex items-center gap-2.5">
              <div class="flex min-w-0 flex-1 items-center gap-2.5 px-1 py-1"><span id="sidebar-avatar">${profileAvatar(state.user, 'h-8 w-8 text-[10px]')}</span>
                <div class="min-w-0"><p class="truncate text-[11px] font-semibold">${esc(state.user.fullName)}</p><p class="mt-0.5 text-[9px] text-muted">${admin ? 'Administrator' : esc(state.user.planName || 'Member')}</p></div>
              </div>
              <button class="btn-icon" data-action="logout" aria-label="Sign out">${icon('logout', 'h-3.5 w-3.5')}</button>
            </div>
          </div>
        </div>
      </aside>

      <div class="lg:hidden">
        <header class="sticky top-0 z-30 flex h-[62px] items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur">
          <button class="btn-icon" data-action="open-menu" aria-label="Open menu">${icon('menu', 'h-5 w-5')}</button>
          ${logo()}
          <span class="badge-neutral">${admin ? 'Admin' : 'Member'}</span>
        </header>
      </div>

      <main class="mx-auto w-full max-w-[1180px] px-4 pb-12 pt-6 sm:px-7 sm:pt-8 xl:px-10">
        <div id="view-root"></div>
      </main>
    </div>`;

  localize(appRoot);

  const defaultView = admin ? 'overview' : 'my-plan';
  const requested = location.hash.replace(/^#\/?/, '');
  const view = items.some(([item]) => item === requested) ? requested : defaultView;
  state.view = view;
  history.replaceState(null, '', `#/${view}`);
  updateNav();
  loadView(view);
  connectRealtime();
}

async function enterApp() {
  try {
    if (state.user.role === 'admin') {
      const config = await api('/api/config');
      state.config.whatsappNumber = config.whatsappNumber || '';
    }
  } catch (error) {
    if (error.status === 401) return;
  }
  renderApp();
}

let realtimeController = null;
let realtimeRetry = null;
let pollTimer = null;

function stopRealtime() {
  clearTimeout(realtimeRetry);
  realtimeRetry = null;
  clearInterval(pollTimer);
  pollTimer = null;
  if (realtimeController) {
    realtimeController.abort();
    realtimeController = null;
  }
}

function methodOptions(methods) {
  return `<option value="">Choose a method</option>${methods
    .map((method) => `<option value="${method.id}">${esc(method.label)}</option>`)
    .join('')}`;
}

async function refreshRealtimeMethods() {
  if (state.user?.role !== 'member' || state.view !== 'payments') return;
  try {
    const data = await api('/api/payment-methods');
    state.methods = data.paymentMethods;
    const select = document.querySelector('#payment-upload-form [name="methodId"]');
    if (select) {
      const selected = select.value;
      select.innerHTML = methodOptions(data.paymentMethods);
      select.value = data.paymentMethods.some((method) => String(method.id) === selected) ? selected : '';
      localize(select);
    }
    const card = document.getElementById('member-payment-methods');
    if (card) {
      card.outerHTML = memberMethodsCard(data.paymentMethods);
      localize(document.getElementById('member-payment-methods'));
    }
  } catch (error) {
    if (error.status === 401) return;
  }
}

async function refreshRealtimePayments() {
  if (state.view !== 'payments') return;
  try {
    const data = await api('/api/payments');
    state.payments = data.payments;
    if (state.user.role === 'admin') {
      if (document.querySelector('#modal-root .modal-backdrop')) return;
      const section = document.getElementById('admin-payments-section');
      if (section) {
        section.outerHTML = adminPaymentsSection(data.payments);
        localize(document.getElementById('admin-payments-section'));
      }
    } else {
      const section = document.getElementById('member-payment-history');
      if (section) {
        section.outerHTML = memberPaymentHistorySection(data.payments);
        localize(document.getElementById('member-payment-history'));
      }
    }
  } catch (error) {
    if (error.status === 401) return;
  }
}

function startPolling() {
  if (pollTimer || !state.user) return;
  const refresh = async () => {
    if (!state.user) return;
    await refreshRealtimeMethods();
    await refreshRealtimePayments();
  };
  refresh();
  pollTimer = setInterval(refresh, 10_000);
}

async function connectRealtime() {
  stopRealtime();
  if (!state.user || !state.token) return;

  const controller = new AbortController();
  realtimeController = controller;

  try {
    const response = await fetch('/api/events', {
      headers: { Authorization: `Bearer ${state.token}` },
      signal: controller.signal
    });
    if (response.status === 401) {
      clearSession();
      showLogin('Your session expired. Sign in again.');
      return;
    }
    if (!response.ok || !response.body) {
      startPolling();
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const event = frame.split('\n').find((line) => line.startsWith('event:'))?.slice(6).trim();
        if (event === 'payment-methods') await refreshRealtimeMethods();
        if (event === 'payments') await refreshRealtimePayments();
        boundary = buffer.indexOf('\n\n');
      }
    }
  } catch (error) {
    if (controller.signal.aborted || !state.user) return;
    startPolling();
  } finally {
    if (realtimeController === controller) realtimeController = null;
    if (state.user && !controller.signal.aborted && !pollTimer) {
      clearTimeout(realtimeRetry);
      realtimeRetry = setTimeout(connectRealtime, 3000);
    }
  }
}

function logout() {
  stopRealtime();
  clearSession();
  location.hash = '';
  showLogin();
}

function updateNav() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.classList.toggle('nav-item-active', el.dataset.nav === state.view);
  });
}

function openMenu() {
  document.getElementById('sidebar').classList.remove('-translate-x-full');
  document.getElementById('menu-backdrop').classList.remove('hidden');
}

function closeMenu() {
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('menu-backdrop').classList.add('hidden');
}

function navigate(view) {
  closeMenu();
  if (!navItems().some(([item]) => item === view)) return;
  if (location.hash === `#/${view}`) {
    loadView(view);
  } else {
    location.hash = `#/${view}`;
  }
}

async function loadView(view) {
  const root = document.getElementById('view-root');
  if (!root || !state.user) return;
  if (!navItems().some(([item]) => item === view)) return;
  state.view = view;
  updateNav();
  document.title = `${t(navItems().find(([item]) => item === view)?.[1] || 'Nudge')} · Nudge`;
  root.innerHTML = loadingView();

  try {
    let html;
    if (view === 'overview') {
      const data = await api('/api/dashboard/analytics');
      html = overviewView(data);
    } else if (view === 'plans') {
      const data = await api('/api/plans');
      state.plans = data.plans;
      html = plansView(data.plans);
    } else if (view === 'members') {
      const data = await api('/api/users');
      state.users = data.users;
      html = membersView(data.users);
    } else if (view === 'payments') {
      if (state.user.role === 'admin') {
        const data = await api('/api/payments');
        state.payments = data.payments;
        html = adminPaymentsView(data);
      } else {
        const [paymentsData, methodsData] = await Promise.all([
          api('/api/payments'),
          api('/api/payment-methods')
        ]);
        state.payments = paymentsData.payments;
        state.methods = methodsData.paymentMethods;
        html = memberPaymentsView(paymentsData, methodsData.paymentMethods);
      }
    } else if (view === 'payment-methods') {
      const data = await api('/api/payment-methods');
      state.methods = data.paymentMethods;
      html = methodsView(data.paymentMethods);
    } else if (view === 'my-plan') {
      const data = await api('/api/dashboard/me');
      html = myPlanView(data);
    }
    if (state.user && root) {
      root.innerHTML = html || '';
      localize(root);
    }
  } catch (error) {
    if (error.status === 401) return;
    root.innerHTML = `<div class="card mx-auto mt-10 max-w-[520px] p-8 text-center">
      <p class="text-[12px] text-muted">${esc(error.message)}</p>
      <button class="btn-secondary mt-5" data-action="retry">Try again</button>
    </div>`;
    localize(root);
  }
}

function overviewView(data) {
  const s = data.stats;
  const cards = [
    ['Members', `${s.memberCount} / ${MEMBER_LIMIT}`, 'Admin-created accounts', 'users'],
    ['Occupied seats', `${s.seatsUsed} / ${s.seatCapacity}`, `${s.seatsFree} seats free`, 'layers'],
    ['Plan managers', `${s.managersConfigured} / ${s.planCount}`, 'Credentials configured', 'key'],
    ['Family plans', String(s.planCount), '6 seats per plan', 'grid']
  ];
  return `<div class="view-enter">
    ${pageHeader('Admin overview', 'Quietly in control.', 'A compact view of plans, seats and manager setup.', `
      <button class="btn-primary" data-action="add-member">${icon('plus', 'h-4 w-4')} Add member</button>`)}
    <section class="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      ${cards.map(([label, value, note, iconName]) => `<article class="card p-5">
        <div class="flex items-start justify-between"><p class="eyebrow">${label}</p><span class="icon-tile bg-surface text-ink-soft">${icon(iconName, 'h-4 w-4')}</span></div>
        <p class="stat-value mt-4">${esc(value)}</p><p class="mt-2 text-[10.5px] text-muted">${esc(note)}</p>
      </article>`).join('')}
    </section>
    <section class="card mt-4 overflow-hidden">
      <div class="flex items-center justify-between border-b border-line px-5 py-4">
        <div><h2 class="section-title">Seat usage</h2><p class="mt-1 text-[11px] text-muted">Across all 8 family plans</p></div>
        <span class="badge-neutral">${s.seatsUsed} / ${s.seatCapacity}</span>
      </div>
      <div class="divide-y divide-[#eee8de]">
        ${data.plans.map((plan) => `<div class="flex items-center gap-4 px-5 py-3.5">
          <div class="min-w-0 flex-1"><p class="text-[12px] font-medium">${esc(plan.name)}</p><p class="mt-0.5 text-[10px] text-muted">${plan.managerEmail ? esc(plan.managerEmail) : 'Manager not configured'}</p></div>
          <div class="hidden w-40 sm:block"><div class="progress"><span style="width:${Math.round((plan.memberCount / CAPACITY) * 100)}%"></span></div></div>
          <span class="w-10 text-right text-[11px] tabular-nums text-muted">${plan.memberCount} / ${CAPACITY}</span>
        </div>`).join('')}
      </div>
    </section>
  </div>`;
}

function plansView(plans) {
  return `<div class="view-enter">
    ${pageHeader('Family plans', 'Plans & seats.', 'Eight private plans with a hard cap of six members each.', `
      <button class="btn-primary" data-action="add-member">${icon('plus', 'h-4 w-4')} Add member</button>`)}
    <div class="grid gap-4 xl:grid-cols-2">
      ${plans.map((plan) => {
        const full = plan.memberCount >= CAPACITY;
        const passwordId = `secret-${plan.id}`;
        return `<article class="card overflow-hidden">
          <div class="flex items-start justify-between border-b border-line px-5 py-4">
            <div><h2 class="font-display text-[24px] leading-none">${esc(plan.name)}</h2><p class="mt-2 text-[10.5px] text-muted">${plan.memberCount} / ${CAPACITY} seats filled</p></div>
            <div class="flex shrink-0 items-center gap-1.5">
              <button class="btn-secondary btn-sm" data-action="remind-plan" data-id="${plan.id}" ${plan.memberCount ? '' : 'disabled'} title="Send reminders">${icon('whatsapp', 'h-3.5 w-3.5')} Remind</button>
              <button class="btn-icon" data-action="edit-plan" data-id="${plan.id}" aria-label="Edit ${esc(plan.name)}">${icon('edit', 'h-4 w-4')}</button>
            </div>
          </div>
          <div class="px-5 py-4">
            <div class="rounded-xl bg-panel p-3.5">
              <div class="flex items-center gap-2 text-[9.5px] font-semibold uppercase tracking-[0.13em] text-muted">${icon('key', 'h-3 w-3')} Spotify manager</div>
              ${plan.managerEmail ? `<p class="mt-2 truncate text-[11.5px] font-medium">${esc(plan.managerEmail)}</p>` : '<p class="mt-2 text-[11.5px] text-muted">Not configured</p>'}
              <div class="mt-2 flex items-center gap-2 text-[11px]">
                <span class="text-muted">Password</span>
                ${plan.managerPassword ? `<code id="${passwordId}" data-secret="${esc(plan.managerPassword)}">••••••••</code><button class="text-[10px] font-semibold text-accent" data-action="toggle-secret" data-target="${passwordId}">Show</button>` : '<span class="text-muted">Not set</span>'}
              </div>
            </div>
            <div class="mt-4 flex items-center justify-between text-[10.5px] text-muted"><span>Members</span><span>${plan.memberCount} / ${CAPACITY}</span></div>
            <div class="progress mt-2"><span style="width:${(plan.memberCount / CAPACITY) * 100}%"></span></div>
            <div class="mt-4 space-y-1.5">
              ${plan.members.length ? plan.members.map((member) => `<div class="flex items-center gap-2.5 rounded-lg px-1 py-1.5">
                ${avatar(member.fullName, 'h-8 w-8 text-[10px]')}
                <div class="min-w-0 flex-1"><p class="truncate text-[11.5px] font-medium">${esc(member.fullName)}</p><p class="mt-0.5 truncate text-[9.5px] text-muted">${esc(member.phone)}</p></div>
                ${waButton(member)}
              </div>`).join('') : '<p class="py-2 text-[11px] text-muted">No members yet.</p>'}
            </div>
            <button class="btn-secondary btn-sm mt-4 w-full" data-action="add-member" data-plan-id="${plan.id}" ${full || plans.reduce((sum, item) => sum + item.memberCount, 0) >= MEMBER_LIMIT ? 'disabled' : ''}>
              ${icon('plus', 'h-3.5 w-3.5')} ${full ? 'Plan full' : 'Add member'}
            </button>
          </div>
        </article>`;
      }).join('')}
    </div>
  </div>`;
}

function membersView(users) {
  return `<div class="view-enter">
    ${pageHeader('Members', 'People in the family.', `${users.length} member${users.length === 1 ? '' : 's'} · ${MEMBER_LIMIT - users.length} account slots left.`, `
      <button class="btn-primary" data-action="add-member" ${users.length >= MEMBER_LIMIT ? 'disabled' : ''}>${icon('plus', 'h-4 w-4')} Add member</button>`)}
    <section class="card overflow-hidden">
      ${users.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Member</th><th>Plan</th><th>Phone</th><th>WhatsApp</th><th></th></tr></thead>
        <tbody>${users.map((user) => `<tr>
          <td><div class="flex items-center gap-3">${avatar(user.fullName, 'h-9 w-9 text-[11px]')}<div><p class="font-medium text-ink">${esc(user.fullName)}</p><p class="mt-0.5 text-[10.5px] text-muted">${esc(user.email)}</p></div></div></td>
          <td><span class="badge-neutral">${esc(user.planName)}</span></td>
          <td class="text-[11.5px] text-muted">${esc(user.phone)}</td>
          <td>${waButton(user)}</td>
          <td><div class="flex justify-end gap-1">
            <button class="btn-icon" data-action="edit-member" data-id="${user.id}" aria-label="Edit ${esc(user.fullName)}">${icon('edit', 'h-3.5 w-3.5')}</button>
            <button class="btn-icon hover:!text-danger" data-action="delete-member" data-id="${user.id}" aria-label="Delete ${esc(user.fullName)}">${icon('trash', 'h-3.5 w-3.5')}</button>
          </div></td>
        </tr>`).join('')}</tbody>
      </table></div>` : emptyState('No members yet', 'Add the first member to one of the eight family plans.', `<button class="btn-primary" data-action="add-member">${icon('plus', 'h-4 w-4')} Add member</button>`)}
    </section>
  </div>`;
}

function adminPaymentsSection(payments) {
  const pending = payments.filter((payment) => payment.status === 'pending').length;
  return `<section id="admin-payments-section" class="card overflow-hidden">
    <div class="flex items-center justify-between border-b border-line px-5 py-4">
      <div><h2 class="section-title">Uploaded receipts</h2><p class="mt-1 text-[11px] text-muted">Pending receipts are shown first.</p></div>
      <span class="${pending ? 'badge-pending' : 'badge-neutral'}">${pending} pending</span>
    </div>
    ${payments.length ? `<div class="table-wrap"><table class="data-table">
      <thead><tr><th>Member</th><th>Plan</th><th>Method</th><th>Submitted</th><th>Status</th><th></th></tr></thead>
      <tbody>${payments.map((payment) => `<tr>
        <td><div class="flex items-center gap-3">${avatar(payment.member.fullName, 'h-9 w-9 text-[11px]')}<div><p class="font-medium text-ink">${esc(payment.member.fullName)}</p><p class="mt-0.5 text-[10.5px] text-muted">${esc(payment.member.email)}</p></div></div></td>
        <td class="text-[11.5px]">${esc(payment.member.planName || '—')}</td>
        <td class="text-[11.5px]">${esc(payment.method)}</td>
        <td class="text-[10.5px] text-muted">${fmtDateTime(payment.createdAt)}</td>
        <td>${paymentStatus(payment.status)}</td>
        <td class="text-right"><button class="btn-secondary btn-sm" data-action="review-payment" data-id="${payment.id}">${icon('receipt', 'h-3.5 w-3.5')} Review</button></td>
      </tr>`).join('')}</tbody>
    </table></div>` : emptyState('No receipts yet', 'Member uploads will appear here for review.')}
  </section>`;
}

function adminPaymentsView(data) {
  return `<div class="view-enter">
    ${pageHeader('Payment review', 'Receipts, checked.', 'Open a receipt, verify it, then approve or reject the payment.', `
      <button class="btn-secondary" data-action="payment-reminders">${icon('whatsapp', 'h-4 w-4')} Send reminders</button>`)}
    ${adminPaymentsSection(data.payments)}
  </div>`;
}

async function openReminderModal(planId = null, planName = '') {
  let queue;
  try {
    const query = new URLSearchParams({ lang: language });
    if (planId) query.set('planId', planId);
    queue = await api(`/api/reminders/queue?${query}`);
  } catch (error) {
    toast(error.message, 'error');
    return;
  }
  if (!queue.count) {
    toast('No payment reminders are due.');
    return;
  }

  const providerNote = queue.provider.mode === 'simulation'
    ? 'WhatsApp Cloud API is not configured. Sending is simulated and logged.'
    : queue.provider.templateConfigured
      ? 'Live mode with an approved message template.'
      : 'Live mode without a template only works inside the WhatsApp 24-hour window.';

  openModal({
    title: 'Payment reminders',
    subtitle: planName ? `${planName} · ${queue.month}` : queue.month,
    body: `<div class="space-y-4">
      <div class="rounded-xl border border-line bg-panel p-4">
        <div class="flex items-center justify-between gap-3">
          <p class="text-[12px] font-semibold">${queue.count} members</p>
          <span class="${queue.provider.mode === 'live' ? 'badge-approved' : 'badge-pending'}">${queue.provider.mode === 'live' ? 'Live' : 'Simulation'}</span>
        </div>
        <p class="mt-1 text-[10.5px] text-muted">No approved payment receipt for this month.</p>
        <div class="mt-3 divide-y divide-line">
          ${queue.members.slice(0, 8).map((member) => `<div class="flex items-center justify-between gap-3 py-2 text-[11px]">
            <span class="font-medium">${esc(member.fullName)}</span>
            <span class="text-muted">${esc(member.planName)}</span>
          </div>`).join('')}
          ${queue.count > 8 ? `<p class="pt-2 text-[10px] text-muted">+ ${queue.count - 8} more</p>` : ''}
        </div>
      </div>
      <div>
        <p class="label">Message preview</p>
        <p class="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-recessed p-3 text-[11px] leading-relaxed">${esc(queue.preview)}</p>
      </div>
      <p class="rounded-xl border border-line bg-panel p-3 text-[10.5px] leading-relaxed text-muted">${providerNote}</p>
    </div>`,
    footer: `<button class="btn-secondary" data-modal-close>Cancel</button><button class="btn-primary" id="send-reminders">Send reminders</button>`,
    onMount: (root, closeModal) => {
      root.querySelector('#send-reminders').addEventListener('click', async () => {
        const button = root.querySelector('#send-reminders');
        button.disabled = true;
        button.textContent = t('Sending…');
        try {
          const result = await api('/api/reminders/send', {
            method: 'POST',
            body: { lang: language, ...(planId ? { planId } : {}) }
          });
          closeModal();
          const summary = [
            `${result.sent} ${t('sent')}`,
            `${result.simulated} ${t('simulated')}`,
            `${result.failed} ${t('failed')}`
          ].join(' · ');
          toast(`${t('Reminders processed')}: ${summary}`, result.failed ? 'warning' : 'success');
        } catch (error) {
          button.disabled = false;
          button.textContent = t('Send reminders');
          toast(error.message, 'error');
        }
      });
    }
  });
}

function memberMethodsCard(methods) {
  return `<section id="member-payment-methods" class="card mt-4 p-5">
    <div class="flex items-start justify-between gap-4">
      <div><h2 class="section-title">Payment methods</h2></div>
    </div>
    <div class="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
      ${methods.map((method) => `<div class="rounded-xl border border-line bg-panel p-3.5">
        <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">${esc(method.label)}</p>
        <p class="mt-2 whitespace-pre-wrap text-[11.5px] leading-relaxed ${method.details ? 'text-ink-soft' : 'text-muted'}">${method.details ? esc(method.details) : 'No details added.'}</p>
      </div>`).join('')}
    </div>
  </section>`;
}

function memberPaymentHistorySection(payments) {
  return `<section id="member-payment-history" class="card overflow-hidden lg:col-span-7">
    <div class="border-b border-line px-5 py-4"><h2 class="section-title">Your submissions</h2><p class="mt-1 text-[11px] text-muted">Status and admin notes update automatically.</p></div>
    ${payments.length ? `<div class="table-wrap"><table class="data-table">
      <thead><tr><th>Submitted</th><th>Method</th><th>Status</th><th>Receipt</th></tr></thead>
      <tbody>${payments.map((payment) => `<tr>
        <td><p class="text-[11.5px]">${fmtDateTime(payment.createdAt)}</p>${payment.note ? `<p class="mt-1 max-w-[180px] truncate text-[10px] text-muted" title="${esc(payment.note)}">${esc(payment.note)}</p>` : ''}</td>
        <td class="text-[11.5px]">${esc(payment.method)}</td>
        <td>${paymentStatus(payment.status)}${payment.adminNote ? `<p class="mt-1.5 max-w-[190px] text-[10px] leading-relaxed text-muted">${esc(payment.adminNote)}</p>` : ''}</td>
        <td class="text-right"><button class="btn-secondary btn-sm" data-action="view-payment-receipt" data-id="${payment.id}">${icon('receipt', 'h-3.5 w-3.5')} View</button></td>
      </tr>`).join('')}</tbody>
    </table></div>` : emptyState('No submissions yet', 'Your uploaded receipts and their review status will appear here.')}
  </section>`;
}

function memberPaymentsView(data, methods) {
  return `<div class="view-enter">
    ${pageHeader('Payments', 'Your receipts.', 'Upload proof of payment. An admin will review it and confirm the result.')}
    <div class="grid gap-4 lg:grid-cols-12">
      <section class="card p-5 lg:col-span-5">
        <h2 class="section-title">Upload receipt</h2>
        <p class="mt-1 text-[11px] text-muted">JPG, PNG, WebP or PDF · max 5 MB.</p>
        <form id="payment-upload-form" class="mt-5 space-y-4">
          <label class="field"><span class="label">Payment method</span>
            <select class="select" name="methodId" required>
              <option value="">Choose a method</option>
              ${methods.map((method) => `<option value="${method.id}">${esc(method.label)}</option>`).join('')}
            </select>
          </label>
          <div class="field"><span class="label">Receipt</span>
            <label class="input flex cursor-pointer items-center gap-2.5 !py-2">
              <span class="btn-secondary btn-sm shrink-0">Choose file</span>
              <span class="min-w-0 flex-1 truncate text-[11px] text-muted" id="receipt-file-name">No file chosen</span>
              <input class="sr-only" type="file" name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf">
            </label>
          </div>
          <label class="field"><span class="label">Note <span class="font-normal text-muted">(optional)</span></span>
            <textarea class="textarea" name="note" maxlength="500" placeholder="Anything the admin should know."></textarea>
          </label>
          <button class="btn-primary w-full" type="submit">${icon('receipt', 'h-4 w-4')} Submit for review</button>
        </form>
      </section>
      ${memberPaymentHistorySection(data.payments)}
    </div>
    ${memberMethodsCard(methods)}
  </div>`;
}

async function openReceiptPreview(payment, { review = false } = {}) {
  let url;
  try {
    const blob = await fileBlob(`/api/payments/${payment.id}/receipt`);
    url = URL.createObjectURL(blob);
    const imageHeight = review ? 'max-h-[34vh]' : 'max-h-[52vh]';
    const preview = blob.type === 'application/pdf'
      ? `<div class="rounded-xl border border-line bg-panel p-4 text-center"><a class="btn-secondary" href="${url}" target="_blank" rel="noopener noreferrer">${icon('receipt', 'h-4 w-4')} Open PDF receipt</a></div>`
      : `<div class="rounded-xl border border-line bg-recessed p-3">
          <div class="mb-2 flex justify-end"><a class="text-[10px] font-semibold text-accent hover:text-accent-dark" href="${url}" target="_blank" rel="noopener noreferrer">Open full size</a></div>
          <img src="${url}" alt="Payment receipt" class="mx-auto ${imageHeight} w-auto rounded-lg object-contain">
        </div>`;

    if (review) {
      const close = openModal({
        title: 'Review receipt',
        subtitle: `${payment.member.fullName} · ${payment.method}`,
        body: `${preview}
          <div class="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-line bg-panel p-4 text-[11px]">
            <div><p class="text-[9px] uppercase tracking-[0.12em] text-muted">Submitted</p><p class="mt-1">${fmtDateTime(payment.createdAt)}</p></div>
            <div><p class="text-[9px] uppercase tracking-[0.12em] text-muted">Status</p><p class="mt-1">${paymentStatus(payment.status)}</p></div>
            <div><p class="text-[9px] uppercase tracking-[0.12em] text-muted">Plan</p><p class="mt-1">${esc(payment.member.planName || '—')}</p></div>
            <div><p class="text-[9px] uppercase tracking-[0.12em] text-muted">Receipt file</p><p class="mt-1 break-all">${esc(payment.receipt.originalName)}</p></div>
          </div>
          ${payment.note ? `<p class="mt-3 rounded-lg bg-surface px-3 py-2 text-[11px] leading-relaxed text-ink-soft">${esc(payment.note)}</p>` : ''}
          <label class="field mt-4"><span class="label">Admin note <span class="font-normal text-muted">(optional)</span></span><textarea class="textarea" id="review-note" maxlength="500">${esc(payment.adminNote)}</textarea></label>`,
        footer: `<button class="btn-secondary" data-modal-close>Cancel</button><button class="btn-secondary !text-danger" id="reject-payment">Reject</button><button class="btn-primary" id="approve-payment">Approve</button>`,
        onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000),
        onMount: (root, closeModal) => {
          const decide = async (status) => {
            const buttons = root.querySelectorAll('#approve-payment, #reject-payment');
            buttons.forEach((button) => { button.disabled = true; });
            try {
              await api(`/api/payments/${payment.id}/review`, {
                method: 'PATCH',
                body: { status, adminNote: root.querySelector('#review-note').value.trim() }
              });
              closeModal();
              toast(status === 'approved' ? 'Payment approved.' : 'Payment rejected.');
              await loadView('payments');
            } catch (error) {
              buttons.forEach((button) => { button.disabled = false; });
              toast(error.message, 'error');
            }
          };
          root.querySelector('#approve-payment').addEventListener('click', () => decide('approved'));
          root.querySelector('#reject-payment').addEventListener('click', () => decide('rejected'));
        }
      });
      return close;
    }

    openModal({
      title: 'Payment receipt',
      subtitle: payment.method,
      body: preview,
      footer: '<button class="btn-secondary" data-modal-close>Close</button>',
      onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000)
    });
  } catch (error) {
    if (url) URL.revokeObjectURL(url);
    toast(error.message, 'error');
  }
}

function methodsView(methods) {
  return `<div class="view-enter">
    ${pageHeader('Payment methods', 'Where money lands.', 'Visible to members and updated live when you save changes.')}
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      ${methods.map((method) => `<article class="card p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3"><span class="icon-tile bg-surface text-ink-soft">${icon('card', 'h-4 w-4')}</span><h2 class="font-display text-[21px] leading-tight">${esc(method.label)}</h2></div>
          <button class="btn-icon" data-action="edit-method" data-id="${method.id}" aria-label="Edit ${esc(method.label)}">${icon('edit', 'h-4 w-4')}</button>
        </div>
        <p class="mt-5 whitespace-pre-wrap text-[11.5px] leading-relaxed ${method.details ? 'text-ink-soft' : 'text-muted'}">${method.details ? esc(method.details) : 'No details added.'}</p>
      </article>`).join('')}
    </div>
  </div>`;
}

function myPlanView(data) {
  return `<div class="view-enter">
    ${pageHeader('Member portal', `Hello, ${String(data.user.fullName).split(' ')[0]}.`, 'Your private Spotify Family membership.')}
    <section class="grid gap-4 lg:grid-cols-2">
      <article class="card relative overflow-hidden p-6">
        <span class="absolute left-0 top-0 h-full w-1 bg-accent"></span>
        <p class="eyebrow">Your family plan</p>
        <h2 class="mt-3 font-display text-[38px] leading-none">${esc(data.plan?.name || 'No plan assigned')}</h2>
        <p class="mt-3 text-[12px] leading-relaxed text-muted">Seat ${data.plan ? `${data.plan.memberCount} of ${data.plan.capacity}` : '—'} used in this family.</p>
        <div class="progress mt-6"><span style="width:${data.plan ? (data.plan.memberCount / data.plan.capacity) * 100 : 0}%"></span></div>
      </article>
      <article class="card p-6">
        <p class="eyebrow">Your account</p>
        <p class="mt-3 text-[13px] font-medium">${esc(data.user.fullName)}</p>
        <p class="mt-1 text-[11.5px] text-muted">${esc(data.user.email)}</p>
        <p class="mt-1 text-[11.5px] text-muted">${esc(data.user.phone)}</p>
        <p class="mt-6 rounded-xl bg-surface px-4 py-3 text-[10.5px] leading-relaxed text-muted">Membership and account changes are managed by the admin.</p>
      </article>
    </section>
  </div>`;
}

async function openMemberModal(member = null, preselectedPlanId = null) {
  let plans;
  try {
    plans = (await api('/api/plans')).plans;
    state.plans = plans;
  } catch (error) {
    toast(error.message, 'error');
    return;
  }
  if (!member && plans.reduce((sum, plan) => sum + plan.memberCount, 0) >= MEMBER_LIMIT) {
    toast('Member limit reached (47).', 'error');
    return;
  }
  if (!member && !plans.some((plan) => plan.memberCount < CAPACITY)) {
    toast('All family plans are full.', 'error');
    return;
  }

  const selected = member?.planId || preselectedPlanId || plans.find((plan) => plan.memberCount < CAPACITY)?.id;
  const editing = Boolean(member);
  const close = openModal({
    title: editing ? 'Edit member' : 'Add member',
    subtitle: editing ? 'Account and seat assignment.' : 'The admin creates member accounts.',
    body: `<form id="member-form" class="space-y-4">
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="field sm:col-span-2"><span class="label">Full name</span><input class="input" name="fullName" value="${esc(member?.fullName || '')}" required autofocus></label>
        <label class="field"><span class="label">Email</span><input class="input" type="email" name="email" value="${esc(member?.email || '')}" required></label>
        <label class="field"><span class="label">Phone</span><input class="input" name="phone" value="${esc(member?.phone || '+994')}" placeholder="+994 50 000 00 00" required></label>
        <label class="field sm:col-span-2"><span class="label">Family plan</span><select class="select" name="planId" required>
          ${plans.map((plan) => `<option value="${plan.id}" ${Number(plan.id) === Number(selected) ? 'selected' : ''} ${plan.memberCount >= CAPACITY && Number(plan.id) !== Number(member?.planId) ? 'disabled' : ''}>${esc(plan.name)} — ${plan.memberCount}/6${plan.memberCount >= CAPACITY ? ` (${t('full')})` : ''}</option>`).join('')}
        </select></label>
        <label class="field sm:col-span-2"><span class="label">${editing ? 'New password (optional)' : 'Temporary password'}</span><input class="input" type="password" name="password" autocomplete="new-password" ${editing ? '' : 'required'} placeholder="8+ characters, letter and number"></label>
      </div>
    </form>`,
    footer: `<button class="btn-secondary" data-modal-close>Cancel</button><button class="btn-primary" type="submit" form="member-form">${editing ? 'Save changes' : 'Create member'}</button>`,
    onMount: (root, closeModal) => {
      root.querySelector('#member-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = root.querySelector('button[form="member-form"]');
        const data = new FormData(form);
        const payload = {
          fullName: String(data.get('fullName')).trim(),
          email: String(data.get('email')).trim(),
          phone: String(data.get('phone')).trim(),
          planId: Number(data.get('planId'))
        };
        if (data.get('password')) payload.password = String(data.get('password'));
        setButtonBusy(button, true);
        try {
          await api(editing ? `/api/users/${member.id}` : '/api/users', {
            method: editing ? 'PATCH' : 'POST',
            body: payload
          });
          closeModal();
          toast(editing ? 'Member updated.' : 'Member created.');
          await loadView(state.view);
        } catch (error) {
          toast(error.message, 'error');
          setButtonBusy(button, false);
        }
      });
    }
  });
  return close;
}

function openAdminProfile() {
  const user = state.user;
  openModal({
    title: 'Admin profile',
    subtitle: 'Update your login details or password.',
    body: `<div class="mb-5 flex items-center gap-4 border-b border-line pb-5">
      <span id="profile-avatar">${profileAvatar(user, 'h-16 w-16 text-[18px]')}</span>
      <div>
        <div class="flex items-center gap-2">
          <label class="btn-secondary btn-sm cursor-pointer" id="avatar-upload-label"><span>Change photo</span><input id="avatar-file" class="sr-only" type="file" accept="image/jpeg,image/png,image/webp"></label>
          <button class="${user.avatarDataUrl ? '' : 'hidden'} btn-secondary btn-sm !text-danger" id="remove-avatar" type="button">Remove</button>
        </div>
        <p class="mt-2 text-[10px] text-muted">JPG, PNG or WebP · max 2 MB.</p>
      </div>
    </div>
    <form id="admin-profile-form" class="space-y-4">
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="field sm:col-span-2"><span class="label">Full name</span><input class="input" name="fullName" value="${esc(user.fullName)}" required autofocus></label>
        <label class="field"><span class="label">Email</span><input class="input" type="email" name="email" value="${esc(user.email)}" required></label>
        <label class="field"><span class="label">Phone</span><input class="input" name="phone" value="${esc(user.phone)}" required></label>
      </div>
      <div class="border-t border-line pt-4">
        <p class="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted">Change password</p>
        <p class="mt-1 text-[10px] text-muted">Leave both fields blank to keep the current password.</p>
        <div class="mt-3 grid gap-4 sm:grid-cols-2">
          <label class="field"><span class="label">Current password</span><input class="input" type="password" name="currentPassword" autocomplete="current-password"></label>
          <label class="field"><span class="label">New password</span><input class="input" type="password" name="newPassword" autocomplete="new-password" placeholder="8+ characters, letter and number"></label>
        </div>
      </div>
    </form>`,
    footer: `<button class="btn-secondary" data-modal-close>Cancel</button><button class="btn-primary" type="submit" form="admin-profile-form">Save profile</button>`,
    onMount: (root, closeModal) => {
      const fileInput = root.querySelector('#avatar-file');
      const removeButton = root.querySelector('#remove-avatar');
      const uploadLabel = root.querySelector('#avatar-upload-label');

      const applyAvatar = (nextUser) => {
        state.user = { ...state.user, ...nextUser };
        root.querySelector('#profile-avatar').innerHTML = profileAvatar(state.user, 'h-16 w-16 text-[18px]');
        const sidebarAvatar = document.getElementById('sidebar-avatar');
        if (sidebarAvatar) sidebarAvatar.innerHTML = profileAvatar(state.user, 'h-8 w-8 text-[10px]');
        removeButton.classList.toggle('hidden', !state.user.avatarDataUrl);
      };

      fileInput.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
          fileInput.value = '';
          toast('Profile picture must not exceed 2 MB.', 'error');
          return;
        }
        const label = uploadLabel.querySelector('span');
        const original = label.textContent;
        label.textContent = 'Uploading…';
        uploadLabel.classList.add('pointer-events-none', 'opacity-50');
        const formData = new FormData();
        formData.append('avatar', file);
        try {
          const result = await api('/api/auth/avatar', { method: 'POST', formData });
          applyAvatar(result.user);
          toast('Profile picture updated.');
        } catch (error) {
          toast(error.message, 'error');
        } finally {
          fileInput.value = '';
          label.textContent = original;
          uploadLabel.classList.remove('pointer-events-none', 'opacity-50');
        }
      });

      removeButton.addEventListener('click', async () => {
        removeButton.disabled = true;
        try {
          const result = await api('/api/auth/avatar', { method: 'DELETE' });
          applyAvatar(result.user);
          toast('Profile picture removed.');
        } catch (error) {
          toast(error.message, 'error');
        } finally {
          removeButton.disabled = false;
        }
      });

      root.querySelector('#admin-profile-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = root.querySelector('button[form="admin-profile-form"]');
        const data = new FormData(form);
        const body = {
          fullName: String(data.get('fullName')).trim(),
          email: String(data.get('email')).trim(),
          phone: String(data.get('phone')).trim()
        };
        if (String(data.get('newPassword') || '').trim()) {
          body.currentPassword = String(data.get('currentPassword') || '');
          body.newPassword = String(data.get('newPassword') || '');
        }
        setButtonBusy(button, true);
        try {
          const result = await api('/api/auth/profile', { method: 'PATCH', body });
          saveSession(result.token, result.user);
          closeModal();
          toast('Admin profile updated.');
          renderApp();
        } catch (error) {
          toast(error.message, 'error');
          setButtonBusy(button, false);
        }
      });
    }
  });
}

function openPlanModal(plan) {
  openModal({
    title: 'Edit family plan',
    subtitle: plan.name,
    body: `<form id="plan-form" class="space-y-4">
      <label class="field"><span class="label">Plan name</span><input class="input" name="name" value="${esc(plan.name)}" required autofocus></label>
      <div class="grid gap-4">
        <label class="field"><span class="label">Spotify manager email</span><input class="input" type="email" name="managerEmail" value="${esc(plan.managerEmail)}" placeholder="manager@example.com"></label>
        <label class="field"><span class="label">Spotify manager password</span><input class="input" type="password" name="managerPassword" value="${esc(plan.managerPassword)}" autocomplete="off"></label>
      </div>
      <p class="rounded-lg bg-surface px-3 py-2 text-[10px] leading-relaxed text-muted">Credentials are encrypted at rest. Leave fields empty to clear them.</p>
    </form>`,
    footer: `<button class="btn-secondary" data-modal-close>Cancel</button><button class="btn-primary" type="submit" form="plan-form">Save plan</button>`,
    onMount: (root, closeModal) => {
      root.querySelector('#plan-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = root.querySelector('button[form="plan-form"]');
        const data = new FormData(form);
        setButtonBusy(button, true);
        try {
          await api(`/api/plans/${plan.id}`, {
            method: 'PATCH',
            body: {
              name: String(data.get('name')).trim(),
              managerEmail: String(data.get('managerEmail')).trim(),
              managerPassword: String(data.get('managerPassword'))
            }
          });
          closeModal();
          toast('Plan updated.');
          await loadView(state.view);
        } catch (error) {
          toast(error.message, 'error');
          setButtonBusy(button, false);
        }
      });
    }
  });
}

function openMethodModal(method) {
  openModal({
    title: 'Edit payment method',
    subtitle: method.label,
    body: `<form id="method-form" class="space-y-4">
      <label class="field"><span class="label">Label</span><input class="input" name="label" value="${esc(method.label)}" required autofocus></label>
      <label class="field"><span class="label">Details / note</span><textarea class="textarea" name="details" placeholder="Card number, account details, or a note for members (e.g. a technical issue)">${esc(method.details)}</textarea></label>
      <p class="rounded-lg bg-surface px-3 py-2 text-[10px] leading-relaxed text-muted">Encrypted at rest. Members see this on their Payments page and receive changes live.</p>
    </form>`,
    footer: `<button class="btn-secondary" data-modal-close>Cancel</button><button class="btn-primary" type="submit" form="method-form">Save method</button>`,
    onMount: (root, closeModal) => {
      root.querySelector('#method-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const button = root.querySelector('button[form="method-form"]');
        const data = new FormData(form);
        setButtonBusy(button, true);
        try {
          await api(`/api/payment-methods/${method.id}`, {
            method: 'PATCH',
            body: {
              label: String(data.get('label')).trim(),
              details: String(data.get('details')).trim()
            }
          });
          closeModal();
          toast('Payment method updated.');
          await loadView(state.view);
        } catch (error) {
          toast(error.message, 'error');
          setButtonBusy(button, false);
        }
      });
    }
  });
}

function toggleSecret(button) {
  const target = document.getElementById(button.dataset.target);
  if (!target) return;
  const visible = target.dataset.visible === 'true';
  target.textContent = visible ? '••••••••' : target.dataset.secret;
  target.dataset.visible = String(!visible);
  button.textContent = visible ? t('Show') : t('Hide');
}

function deleteMember(id) {
  const member = state.users.find((user) => Number(user.id) === Number(id));
  confirmDialog('Delete member?', `Delete ${member?.fullName || 'this member'}? Their account will stop working.`, async () => {
    await api(`/api/users/${id}`, { method: 'DELETE' });
    toast('Member deleted.');
    await loadView(state.view);
  });
}

document.addEventListener('change', (event) => {
  const languageSelect = event.target.closest('[data-language-select]');
  if (languageSelect) {
    localStorage.setItem('nudge_lang', languageSelect.value);
    location.reload();
    return;
  }
  if (event.target.matches('#payment-upload-form input[name="receipt"]')) {
    const fileName = document.getElementById('receipt-file-name');
    if (fileName) fileName.textContent = event.target.files?.[0]?.name || t('No file chosen');
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('#payment-upload-form');
  if (!form) return;
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  const data = new FormData(form);
  const file = data.get('receipt');
  if (!file || !file.size) {
    toast('Choose a receipt file.', 'error');
    return;
  }
  setButtonBusy(button, true);
  try {
    await api('/api/payments', { method: 'POST', formData: data });
    toast('Receipt submitted for review.');
    await loadView('payments');
  } catch (error) {
    toast(error.message, 'error');
    setButtonBusy(button, false);
  }
});

document.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  try {
    if (action === 'navigate') navigate(el.dataset.view);
    else if (action === 'logout') logout();
    else if (action === 'open-menu') openMenu();
    else if (action === 'close-menu') closeMenu();
    else if (action === 'retry') await loadView(state.view);
    else if (action === 'add-member') await openMemberModal(null, el.dataset.planId ? Number(el.dataset.planId) : null);
    else if (action === 'edit-member') {
      let member = state.users.find((user) => Number(user.id) === Number(el.dataset.id));
      if (!member) {
        const data = await api('/api/users');
        state.users = data.users;
        member = state.users.find((user) => Number(user.id) === Number(el.dataset.id));
      }
      if (member) await openMemberModal(member);
    } else if (action === 'delete-member') deleteMember(el.dataset.id);
    else if (action === 'edit-plan') {
      let plan = state.plans.find((item) => Number(item.id) === Number(el.dataset.id));
      if (!plan) {
        const data = await api('/api/plans');
        state.plans = data.plans;
        plan = state.plans.find((item) => Number(item.id) === Number(el.dataset.id));
      }
      if (plan) openPlanModal(plan);
    } else if (action === 'edit-method') {
      const method = state.methods.find((item) => Number(item.id) === Number(el.dataset.id));
      if (method) openMethodModal(method);
    } else if (action === 'toggle-theme') {
      const dark = !isDarkTheme();
      document.documentElement.classList.toggle('dark', dark);
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#171513' : '#F7F4ED');
      syncThemeControls();
    } else if (action === 'edit-profile') {
      openAdminProfile();
    } else if (action === 'payment-reminders') {
      await openReminderModal();
    } else if (action === 'remind-plan') {
      const plan = state.plans.find((item) => Number(item.id) === Number(el.dataset.id));
      if (plan) await openReminderModal(plan.id, plan.name);
    } else if (action === 'review-payment') {
      const payment = state.payments.find((item) => Number(item.id) === Number(el.dataset.id));
      if (payment) await openReceiptPreview(payment, { review: true });
    } else if (action === 'view-payment-receipt') {
      const payment = state.payments.find((item) => Number(item.id) === Number(el.dataset.id));
      if (payment) await openReceiptPreview(payment);
    } else if (action === 'toggle-secret') toggleSecret(el);
  } catch (error) {
    toast(error.message, 'error');
  }
});

window.addEventListener('hashchange', () => {
  if (!state.user) return;
  const view = location.hash.replace(/^#\/?/, '');
  if (navItems().some(([item]) => item === view)) loadView(view);
});

async function boot() {
  localize(document.body);
  if (!state.token) {
    showLogin();
    return;
  }
  try {
    const data = await api('/api/auth/me');
    state.user = data.user;
    await enterApp();
  } catch (error) {
    if (error.status === 401) return;
    clearSession();
    showLogin('Could not restore your session.');
  }
}

boot();
