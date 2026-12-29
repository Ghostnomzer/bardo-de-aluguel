'use strict';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const corners = '<span class="corners" aria-hidden="true"></span>';
const contact = '<a class="btn wine" target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/bardodealuguel/">Falar com o Bardo ' + icon('external') + '</a>';
const modal = $('#modal');
const content = $('#modal-content');
const mobile = window.matchMedia('(max-width: 760px), (pointer: coarse)');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const quiet = () => reduced.matches || document.hidden || document.documentElement.classList.contains('static');

// Observe a área da pintura, não a seção inteira com seus textos.
const paintedDetails = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('in-frame', entry.isIntersecting);
}, { rootMargin: '-56px 0px 0px' });
const questAddress = a => new URL('#aventura/' + a.id, $('link[rel="canonical"]').href).href;

function requestArt(scope) {
  $$('source[data-srcset]', scope).forEach(source => {
    source.srcset = source.dataset.srcset;
    delete source.dataset.srcset;
  });
  $$('img[data-src]', scope).forEach(img => {
    if (img.closest('[hidden]')) return;
    img.src = img.dataset.src;
    delete img.dataset.src;
  });
}

// Mostre a pintura assim que houver HTML, sem aguardar os outros capítulos.
if (!location.hash || location.hash === '#inicio') requestArt($('#inicio'));

// O gesto complementa as setas. Reserve as bordas para o navegador, a rolagem
// para a página e os gestos com dois dedos para a ampliação.
function swipeArt(surface, enabled, move) {
  let start;
  surface.addEventListener('touchstart', event => {
    start = null;
    if (event.touches.length !== 1 || event.target.closest('a, button, input, textarea')) return;
    const { clientX: x, clientY: y } = event.touches[0];
    if (x < 28 || x > innerWidth - 28 || window.visualViewport?.scale > 1.01 || !enabled(y)) return;
    start = { x, y, scroll: scrollY };
  }, { passive: true });
  surface.addEventListener('touchcancel', () => { start = null; }, { passive: true });
  surface.addEventListener('touchend', event => {
    const origin = start;
    start = null;
    if (!origin || event.touches.length || Math.abs(scrollY - origin.scroll) > 8) return;
    const { clientX, clientY } = event.changedTouches[0];
    const dx = clientX - origin.x;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(clientY - origin.y) * 2) return;
    move(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function escapeText(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, ch => entities[ch]);
}

// Os dados da ficha e da agenda continuam nas chaves originais. Antes de
// restaurar, guardamos os valores EXATOS para desfazer até uma gravação parcial.
const records = (() => {
  const prefix = 'bardo.';
  const journal = prefix + 'restoring';
  const supported = ['hero', 'agenda', 'safety'];
  const seen = new Map();
  let interrupted = null;

  function put(key, raw) {
    if (raw == null) localStorage.removeItem(key);
    else localStorage.setItem(key, raw);
    if (localStorage.getItem(key) !== raw) throw new Error('Falha ao conferir a gravação.');
  }

  function undo(before) {
    // Libera espaço antes de repor os valores maiores.
    const changed = Object.keys(before).filter(k => localStorage.getItem(prefix + k) !== before[k]);
    const delta = k => (before[k]?.length || 0) - (localStorage.getItem(prefix + k)?.length || 0);
    for (const k of changed.sort((a, b) => delta(a) - delta(b))) put(prefix + k, before[k]);
    put(journal, null);
  }

  try {
    const pending = JSON.parse(localStorage.getItem(journal));
    if (pending && typeof pending === 'object' && !Array.isArray(pending) &&
        Object.keys(pending).every(k => supported.includes(k) && (pending[k] === null || typeof pending[k] === 'string'))) {
      interrupted = pending;
      undo(pending);
      interrupted = null;
    }
  } catch { /* Se o navegador bloquear as gravações, leia a versão anterior. */ }

  function get(key, fallback) {
    try {
      const raw = interrupted && Object.hasOwn(interrupted, key) ? interrupted[key] : localStorage.getItem(prefix + key);
      if (supported.includes(key)) seen.set(key, raw);
      return JSON.parse(raw) ?? fallback;
    } catch { return fallback; }
  }
  function set(key, value) {
    try {
      if (supported.includes(key) && (interrupted || localStorage.getItem(journal) != null)) return false;
      const raw = JSON.stringify(value);
      put(prefix + key, raw);
      if (supported.includes(key)) seen.set(key, raw);
      return true;
    } catch { return false; }
  }

  // Não há await entre a última conferência e a conclusão da transação.
  function restore(next, makeSafety) {
    const before = {};
    let started = false;
    try {
      if (interrupted || localStorage.getItem(journal) != null) {
        return 'Há uma restauração interrompida. Libere espaço e recarregue a página.';
      }
      if (!Object.keys(next).every(k => k === 'hero' || k === 'agenda')) return 'Seleção de dados inválida.';
      for (const key of [...Object.keys(next), 'safety']) {
        const raw = localStorage.getItem(prefix + key);
        if (!seen.has(key)) {
          return 'Não foi possível conferir os dados originais. Verifique as permissões do navegador e recarregue a página.';
        }
        if (seen.get(key) !== raw) {
          return 'Os dados mudaram em outra aba. Guarde seu rascunho e recarregue a página antes de restaurar.';
        }
        before[key] = raw;
      }
      const safety = makeSafety(before);
      const changes = safety ? { safety, ...next } : next;
      const raw = Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, JSON.stringify(value)]));
      put(journal, JSON.stringify(before));
      started = true;
      for (const [key, value] of Object.entries(raw)) put(prefix + key, value);
      put(journal, null);
      for (const [key, value] of Object.entries(raw)) seen.set(key, value);
      return '';
    } catch {
      if (started) {
        try { undo(before); }
        catch {
          interrupted = before;
          return 'Gravação interrompida. A cópia anterior está protegida. Libere espaço e recarregue para concluir a recuperação.';
        }
      }
      return 'Não foi possível guardar a cópia de segurança ou concluir a restauração. Os dados anteriores foram mantidos. Confira o espaço e as permissões do navegador.';
    }
  }
  function original(key) {
    try { return JSON.parse(seen.get(key)); } catch { return null; }
  }
  function forgetSafety() {
    try {
      if (interrupted || localStorage.getItem(journal) != null ||
          localStorage.getItem(prefix + 'safety') !== seen.get('safety')) return false;
      put(prefix + 'safety', null);
      seen.set('safety', null);
      return true;
    } catch { return false; }
  }
  return { get, set, restore, original, forgetSafety };
})();
const read = records.get;
const save = records.set;

function calendarDate(value, minYear = 1) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < minYear) return false;
  const day = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+day) && day.toISOString().slice(0, 10) === value;
}

// A escolha vale só para esta edição. Ela não faz parte do registro salvo.
function privateNotesChoice(form) {
  const notes = form.elements.notes;
  const label = $('.share-notes', form);
  const choice = $('input', label);
  function reset() {
    choice.checked = false;
    label.hidden = !notes.value.trim();
  }
  notes.addEventListener('input', reset);
  reset();
  return choice;
}

function backupButton() {
  return '<button type="button" class="backup-open" data-backup aria-haspopup="dialog">' +
    icon('book') + '<span>Backup e restauração</span><small>JSON</small>' + icon('right') + '</button>';
}

function download(file, type, body) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

let toastTimer;
function notify(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 4000);
}

// WebKit pode não focar botões clicados. O diálogo deve devolver o foco a quem o abriu.
document.addEventListener('click', event => {
  const opener = event.target.closest('[aria-haspopup="dialog"]');
  if (opener && !modal.open) opener.focus({ preventScroll: true });
}, true);

function openDialog(html, paper = true) {
  content.innerHTML = paper ? `<div class="paper dialog-page">${corners}${html}</div>` : html;
  modal.showModal();
  content.scrollTop = 0;
}

$('.close', modal).addEventListener('click', () => modal.close());
modal.addEventListener('click', event => {
  if (event.target !== modal) return;
  const { left, right, top, bottom } = modal.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) modal.close();
});

function animateOnce(el, frames, duration = 350, delay = 0) {
  if (quiet()) return;
  const light = mobile.matches;
  const route = light && el.classList.contains('track-ink');
  if (light) {
    // A tinta segue um percurso curto. Nos demais toques, dê retorno imediato.
    duration = route ? 540 : Math.min(duration, 225);
    delay = 0;
  }
  return el.animate(frames, {
    duration, delay, easing: route ? 'steps(16, end)' : 'ease-out', fill: 'backwards',
  });
}

function reveal(el, duration, delay) {
  return animateOnce(el, [{ opacity: mobile.matches ? .62 : 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], duration, delay);
}
