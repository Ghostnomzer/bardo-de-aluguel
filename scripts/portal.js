'use strict';

const root = document.documentElement;
const header = $('#topbar');
const menu = $('.menu-toggle');
const hero = $('#inicio');
const navLinks = $$('#nav a');
const sections = navLinks.map(a => $(a.hash));

function setMenu(open) {
  header.classList.toggle('expanded', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  menu.innerHTML = icon(open ? 'close' : 'menu');
}
menu.onclick = () => {
  const open = !header.classList.contains('expanded');
  setMenu(open);
  if (open) navLinks[0].focus({ preventScroll: true });
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('expanded')) {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!header.contains(event.target) && header.classList.contains('expanded')) setMenu(false);
});
document.addEventListener('click', event => {
  if (!event.composedPath().includes(menu) && header.classList.contains('expanded')) setMenu(false);
});
matchMedia('(max-width: 950px)').addEventListener('change', () => setMenu(false));

let paused = read('paused', false) === true;
let restTimer;

function wakeScene() {
  clearTimeout(restTimer);
  root.classList.remove('idle');
  if (mobile.matches && !quiet() && !root.classList.contains('economy')) {
    restTimer = setTimeout(() => root.classList.add('idle'), 30000);
  }
}

function setMotion() {
  const forced = reduced.matches;
  root.classList.toggle('static', paused || forced);
  if (paused || forced) {
    for (const motion of document.getAnimations()) motion.cancel();
  }
  $$('[data-pause]').forEach(button => {
    button.hidden = forced;
    button.innerHTML = icon(paused ? 'play' : 'pause');
    button.title = paused ? 'Retomar animações' : 'Pausar animações';
    button.setAttribute('aria-label', button.title);
  });
  if (forced || paused || mobile.matches) hero.style.removeProperty('--depth');
  wakeScene();
}

$$('[data-pause]').forEach(button => {
  button.onclick = () => {
    paused = !paused;
    save('paused', paused);
    setMotion();
  };
});
reduced.addEventListener('change', setMotion);
mobile.addEventListener('change', setMotion);

function setAmbient() {
  root.classList.toggle('resting', document.hidden);
  root.classList.toggle('economy', Boolean(navigator.connection?.saveData));
  wakeScene();
}
setMotion();
setAmbient();
// Um único temporizador, sem sondagem de quadros nem trabalho em cada deslocamento.
document.addEventListener('pointerdown', wakeScene, { passive: true });
document.addEventListener('keydown', wakeScene);
document.addEventListener('scrollend', wakeScene, { passive: true });
document.addEventListener('visibilitychange', setAmbient);
navigator.connection?.addEventListener?.('change', setAmbient);
$$('.sky-mist, .hearth i, .wick').forEach(el => paintedDetails.observe(el));

const eye = $('.dragon-eye');
eye.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || root.classList.contains('static')) return;
  const bounds = eye.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - .5;
  const y = (event.clientY - bounds.top) / bounds.height - .5;
  eye.style.setProperty('--glint', (x + y) * 5 + 'px ' + (y - x) * 5 + 'px');
});
eye.addEventListener('pointerleave', () => eye.style.removeProperty('--glint'));

function setDay(day) {
  const stage = $('.hero-stage');
  if (day && !$('.daylight')) {
    const picture = $('.twilight').cloneNode(true);
    picture.className = 'landscape daylight';
    $('source', picture).srcset = 'assets/art/dia-vertical.webp';
    $('img', picture).src = 'assets/art/dia.webp';
    $('.twilight').after(picture);
  }
  $$('[data-light]').forEach(btn => btn.setAttribute('aria-pressed', String(day === (btn.dataset.light === 'day'))));
  if (!day) hero.classList.remove('day');
  else {
    const img = $('.daylight img', stage);
    img.decode().then(() => {
      if ($('[data-light="day"]').getAttribute('aria-pressed') === 'true') hero.classList.add('day');
    }).catch(() => {
      if (img.complete && img.naturalWidth) hero.classList.add('day');
      else setDay(false);
    });
  }
}
$$('[data-light]').forEach(btn => {
  btn.onclick = () => setDay(btn.dataset.light === 'day');
});

// As cenas maiores só entram na fila ao aproximar-se de cada região.
function prepare(section) {
  section.classList.add('near');
  requestArt(section);
}
const preload = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    prepare(target);
    preload.unobserve(target);
  }
}, { rootMargin: '200px 0px' });
sections.forEach(section => preload.observe(section));

// Só a seção ativa mantém o movimento ambiente.
const visible = new IntersectionObserver(entries => {
  entries.forEach(({ target, isIntersecting }) => {
    target.classList.toggle('onstage', isIntersecting);
    if (isIntersecting) target.classList.add('visited');
  });
}, { threshold: 0.05 });
[...sections, $('#journey'), $('footer')].forEach(section => visible.observe(section));

const rollHistory = [];
let rolling = false;
function roll(context) {
  if (rolling) return;
  if (!modal.open) {
    openDialog(`
      <img class="dice-art" src="assets/art/companheiro.webp" alt="O gato da taverna estende a pata entre as miniaturas e o mapa.">
      <div class="dice-panel">
        <div class="die" aria-hidden="true">${icon('d20')}<canvas width="420" height="420"></canvas><strong>?</strong></div>
        <h2 id="dialog-title">${context === 'travessia' ? 'Travessia de Lia' : 'Dado da taverna'}</h2>
        <p role="status" id="result"></p>
        <button class="btn primary" id="roll-again">${icon('d20')}Rolar de novo</button>
        <div id="rolls"></div>
      </div>`, false);
    $('#roll-again').onclick = () => roll(context);
  }
  const die = $('.die');
  const value = 1 + Math.floor(Math.random() * 20);
  rolling = true;
  $('#result').textContent = 'Rolando…';
  $('.die strong').textContent = '?';
  const motion = dice.toss(die, value);
  function finish() {
    if (!modal.open || !die.isConnected) return;
    rolling = false;
    rollHistory.unshift(value);
    if (rollHistory.length > 6) rollHistory.pop();
    $('.die strong').textContent = value;
    $('#result').textContent = context === 'travessia' ? 'Saiu ' + value + '. ' + library.recordRoll(value) :
      value === 20 ? '20! O gato da sorte aprova.' :
      value === 1 ? '1! O gato jurou que não encostou.' : 'Você tirou ' + value + ' no d20.';
    $('#rolls').textContent = rollHistory.length > 1 ? 'Anteriores · ' + rollHistory.slice(1).join('  ·  ') : '';
  }
  if (motion) motion.finished.then(finish, finish);
  else finish();
}
modal.addEventListener('close', () => { rolling = false; });
document.addEventListener('click', event => {
  const button = event.target.closest('[data-roll]');
  if (button) roll(button.dataset.roll);
});

function openArchive(initialYear = '') {
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  openDialog(`
    <h2 id="dialog-title">Acervo do Bardo</h2>
    <p class="archive-info">Publicações do Instagram de 2020 a 2024. Datas, preços e condições são da época de cada postagem.</p>
    <div class="archive-filters">
      <label>Buscar no acervo
        <input type="search" id="archive-query" placeholder="Ex. masmorras ou 2022" autocomplete="off">
      </label>
      <label>Ano<select id="archive-year">
        <option value="">Todos</option>
        ${archive.map(([year]) => `<option${year === initialYear ? ' selected' : ''}>${year}</option>`).join('')}
      </select></label>
    </div>
    <p id="archive-count" role="status"></p>
    <ol class="archive-list"></ol>
    <button id="reset-search" class="text-link" hidden>Limpar filtros</button>`);
  const query = $('#archive-query');
  const year = $('#archive-year');
  const clear = $('#reset-search');
  function search() {
    const words = normalize(query.value.trim()).split(/\s+/);
    const matches = posts.filter(([date, name]) => date.endsWith(year.value) &&
      words.every(word => normalize(name + ' ' + date).includes(word)));
    $('#archive-count').textContent = matches.length === 0 ? 'Nenhuma publicação encontrada. Tente outro nome ou ano.' :
      matches.length === 1 ? '1 publicação encontrada' : matches.length + ' publicações encontradas';
    $('.archive-list').innerHTML = matches.map(([date, name, post]) => `
      <li><a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/p/${post}/">
        <span><small>${date}</small>${name}</span> ${icon('external')}
      </a></li>`).join('');
    clear.hidden = !!matches.length;
  }
  query.addEventListener('input', search);
  year.addEventListener('change', search);
  clear.onclick = () => {
    query.value = year.value = '';
    search();
    query.focus();
  };
  search();
}
$('#search-archive').onclick = () => openArchive();

function showYear(index) {
  const [year, title, body] = archive[index];
  const list = posts.filter(([date]) => date.endsWith(year));
  const note = $('#year-note');
  note.innerHTML = `<h3>${title}</h3><p>${body}</p>
    <button class="text-link" aria-haspopup="dialog">Ver ${list.length} publicações de ${year} ${icon('arrow')}</button>`;
  $('button', note).onclick = () => openArchive(year);
  $$('#years button').forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === index)));
  if (note.closest('.near')) reveal(note, 300);
}
archive.forEach(([year], index) => {
  const button = document.createElement('button');
  button.textContent = year;
  button.onclick = () => showYear(index);
  $('#years').append(button);
});
showYear(0);

let activeSection = '';
function highlight(id) {
  if (id === activeSection) return;
  activeSection = id;
  navLinks.forEach(link => {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
let frame = 0;
function syncPosition() {
  frame = 0;
  if (!$('#journey').hidden) {
    highlight('aventuras');
    return;
  }
  const limit = Math.min(innerHeight * .36, header.offsetHeight + 175);
  const visible = sections.filter(el => el.getBoundingClientRect().top <= limit).at(-1);
  const bottom = document.documentElement.scrollHeight - scrollY - innerHeight < 2;
  highlight(bottom ? 'sobre' : visible?.id || 'inicio');
  if (!mobile.matches && !quiet() && scrollY < hero.offsetHeight + 100) {
    hero.style.setProperty('--depth', Math.min(10, scrollY * .026) + 'px');
  }
}
function schedule() {
  if (root.classList.contains('idle')) wakeScene();
  if (!frame) frame = requestAnimationFrame(syncPosition);
}
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', schedule);

function route(hash, init = false, fading = false) {
  if (modal.open) modal.close();
  if (header.classList.contains('expanded')) setMenu(false);
  const entry = adventures.find(item => hash === '#aventura/' + item.id);
  if (entry) {
    catalog.open(entry, history.state?.origin);
  } else {
    const [view, region] = hash.split('/');
    const useMap = view === '#mapa';
    const showCreature = view === '#bestiario';
    if (useMap || view === '#aventuras') atlas.view(useMap, region);
    const previousCard = catalog.close();
    const target = useMap ? $('#aventuras') : showCreature ? $('#biblioteca') :
      sections.find(el => '#' + el.id === hash) || hero;
    if (showCreature) library.showCreature(region);
    prepare(target);
    if (hash || !init) {
      const stop = showCreature ? $('.grimoire') : target;
      stop.scrollIntoView({ block: 'start' });
      let focus = target;
      if (showCreature) focus = $('#leaf');
      if (previousCard && target.id === 'aventuras') {
        focus = useMap ? $('.pin[aria-pressed="true"]') : previousCard;
      }
      focus.focus({ preventScroll: true });
      if (!init && !fading && !mobile.matches) animateOnce(stop, [{ opacity: .52 }, { opacity: 1 }], 370);
    }
  }
  syncPosition();
}
document.addEventListener('click', event => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey ||
    event.altKey || event.button !== 0 || anchor.hash === '#conteudo') return;
  event.preventDefault();
  if (location.hash !== anchor.hash) {
    let origin = null;
    if (anchor.hash.startsWith('#aventura/')) {
      if (anchor.closest('#atlas-map')) origin = 'mapa';
      else if (anchor.closest('.beasts')) origin = 'bestiario';
      else if (anchor.closest('#journey')) origin = history.state?.origin;
    }
    history.pushState({ origin }, '', anchor.hash);
  }
  const hash = anchor.hash;
  // A aventura já faz a própria fusão entre pinturas. Ao trocar o conteúdo
  // principal, evite capturar a árvore inteira do catálogo para uma segunda transição.
  const withinPortal = $('#journey').hidden && !hash.startsWith('#aventura/');
  if (withinPortal && !mobile.matches && !quiet() && !modal.open &&
      !header.classList.contains('expanded') && document.startViewTransition) {
    const transition = document.startViewTransition(() => {
      if (location.hash === hash) route(hash, false, true);
    });
    transition.ready.catch(() => {});
  } else route(hash);
});
history.scrollRestoration = 'manual';
window.addEventListener('popstate', () => route(location.hash));
if (location.hash && location.hash !== '#inicio') $('.intro-map').hidden = true;
route(location.hash, true);
document.fonts.ready.then(() => {
  if (root.classList.contains('opening-route')) {
    const active = document.activeElement;
    if (active === $('#leaf')) $('.grimoire').scrollIntoView();
    else if (sections.includes(active)) active.scrollIntoView();
    root.classList.remove('opening-route');
  }
  syncPosition();
});
