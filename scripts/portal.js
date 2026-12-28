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
function setMotion() {
  const forced = mobile.matches || reduced.matches;
  root.classList.toggle('static', paused || forced);
  $$('[data-pause]').forEach(button => {
    button.hidden = forced;
    button.innerHTML = icon(paused ? 'play' : 'pause');
    button.title = paused ? 'Retomar animações' : 'Pausar animações';
    button.setAttribute('aria-label', button.title);
  });
  if (forced || paused) hero.style.removeProperty('--depth');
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
setMotion();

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

// As cenas maiores são solicitadas pouco antes de entrarem na tela.
const preload = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.classList.add('near');
    $$('img[data-src]', target).forEach(img => {
      img.src = img.dataset.src;
      delete img.dataset.src;
    });
    preload.unobserve(target);
  }
}, { rootMargin: '480px 0px' });
sections.slice(1).forEach(section => preload.observe(section));

// Só a seção ativa mantém o movimento ambiente.
const visible = new IntersectionObserver(entries => {
  entries.forEach(({ target, isIntersecting }) => {
    target.classList.toggle('onstage', isIntersecting);
    if (isIntersecting) target.classList.add('visited');
  });
}, { threshold: 0.05 });
[...sections, $('#journey')].forEach(section => visible.observe(section));

const rollHistory = [];
let rolling = false;
function roll() {
  if (rolling) return;
  if (!modal.open) {
    openDialog(`
      <img class="dice-art" src="assets/art/familiar.webp" alt="O gato da taverna espreita um dado vermelho.">
      <div class="dice-panel">
        <div class="die" aria-hidden="true">${icon('d20')}<strong>?</strong></div>
        <h2 id="dialog-title">Dado da taverna</h2>
        <p role="status" id="result"></p>
        <button class="btn primary" id="roll-again">${icon('d20')}Rolar de novo</button>
        <div id="rolls"></div>
      </div>`, false);
    $('#roll-again').onclick = roll;
  }
  const die = $('.die');
  const value = 1 + Math.floor(Math.random() * 20);
  rolling = true;
  $('#result').textContent = 'Rolando…';
  $('.die strong').textContent = '?';
  const motion = animateOnce(die, [
    { transform: 'translateX(-25px) rotate(-250deg)' },
    { transform: 'translate(8px,-18px) rotate(-50deg)' },
    { transform: 'translate(-3px,1px) rotate(15deg)' },
    { transform: 'none' },
  ], 610);
  function finish() {
    rolling = false;
    if (!modal.open || !die.isConnected) return;
    rollHistory.unshift(value);
    if (rollHistory.length > 6) rollHistory.pop();
    $('.die strong').textContent = value;
    $('#result').textContent = value === 20 ? '20! O gato da sorte aprova.' :
      value === 1 ? '1! O gato jurou que não encostou.' : 'Você tirou ' + value + ' no d20.';
    $('#rolls').textContent = rollHistory.length > 1 ? 'Anteriores · ' + rollHistory.slice(1).join('  ·  ') : '';
  }
  if (motion) motion.finished.then(finish, finish);
  else finish();
}
modal.addEventListener('close', () => { rolling = false; });
document.addEventListener('click', event => {
  if (event.target.closest('[data-roll]')) roll();
});

function showYear(index) {
  const [year, title, body] = archive[index];
  const list = posts.filter(([date]) => date.endsWith(year));
  const note = $('#year-note');
  note.innerHTML = `<h3>${title}</h3><p>${body}</p>
    <button class="text-link" aria-haspopup="dialog">Ver ${list.length} publicações de ${year} ${icon('arrow')}</button>`;
  $('button', note).onclick = () => openDialog(`
    <h2 id="dialog-title">Acervo de ${year}</h2>
    <p class="archive-info">Publicações históricas do Instagram. Datas, preços e condições pertencem à época de cada postagem.</p>
    <ol class="archive-list">
      ${list.map(([date, name, post]) => `
        <li><a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/p/${post}/">
          <span><small>${date}</small>${name}</span> ${icon('external')}
        </a></li>`).join('')}
    </ol>`);
  $$('#years button').forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === index)));
  reveal(note, 300);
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
  if (!root.classList.contains('static') && scrollY < hero.offsetHeight + 100) {
    hero.style.setProperty('--depth', Math.min(10, scrollY * .026) + 'px');
  }
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(syncPosition);
}
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', schedule);

function route(hash, init = false) {
  if (modal.open) modal.close();
  if (header.classList.contains('expanded')) setMenu(false);
  const entry = adventures.find(item => hash === '#aventura/' + item.id);
  if (entry) {
    catalog.open(entry);
  } else {
    const previousCard = catalog.close();
    const target = sections.find(el => '#' + el.id === hash) || hero;
    if (hash || !init) {
      target.scrollIntoView({ block: 'start' });
      const focus = previousCard && target.id === 'aventuras' ? previousCard : target;
      focus.focus({ preventScroll: true });
      if (!init) animateOnce(target, [{ opacity: .52 }, { opacity: 1 }], 370);
    }
  }
  syncPosition();
}
document.addEventListener('click', event => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey ||
    event.altKey || event.button !== 0 || anchor.hash === '#conteudo') return;
  event.preventDefault();
  if (location.hash !== anchor.hash) history.pushState(null, '', anchor.hash);
  route(anchor.hash);
});
history.scrollRestoration = 'manual';
window.addEventListener('popstate', () => route(location.hash));
route(location.hash, true);
document.fonts.ready.then(() => {
  if (location.hash && !window.scrollY) route(location.hash, true);
  else syncPosition();
});
