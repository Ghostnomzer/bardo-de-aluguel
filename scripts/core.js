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

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('bardo.' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem('bardo.' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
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
