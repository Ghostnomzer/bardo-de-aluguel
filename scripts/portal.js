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
    preload.unobserve(target);
    // No celular, a capa ocupa a tela inteira. Só antecipe a pintura seguinte
    // depois do primeiro deslocamento. Os atalhos preparam o destino na hora.
    if (mobile.matches && target.id === 'taverna' && !scrollY && target.getBoundingClientRect().top >= innerHeight) {
      const watchAgain = () => {
        window.removeEventListener('scroll', watchAgain);
        window.removeEventListener('resize', watchAgain);
        preload.observe(target);
      };
      window.addEventListener('scroll', watchAgain, { passive: true });
      window.addEventListener('resize', watchAgain);
    } else prepare(target);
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
    const inBook = showCreature || hash === '#ficha';
    if (useMap || view === '#aventuras') atlas.view(useMap, region);
    const previousCard = catalog.close();
    const target = useMap ? $('#aventuras') : inBook ? $('#biblioteca') :
      sections.find(el => '#' + el.id === hash) || hero;
    if (showCreature) library.showCreature(region);
    if (hash === '#ficha') library.show('ficha');
    prepare(target);
    if (hash || !init) {
      const stop = inBook ? $('.grimoire') : target;
      stop.scrollIntoView({ block: 'start' });
      let focus = target;
      if (inBook) focus = $('#leaf');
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

// O áudio só existe depois de um gesto explícito. A navegação continua
// independente dele, inclusive ao abrir uma aventura diretamente pelo link.
(() => {
  const toggle = $('#sound-toggle');
  const journey = $('#journey');
  const map = $('#atlas-map');
  const destination = $('#destination');
  const names = {
    crepusculo: 'Vento ao anoitecer', dia: 'Aves da colina', taverna: 'Junto à lareira',
    aventuras: 'Estrada das caravanas', biblioteca: 'Páginas e chuva',
    eventos: 'Feira da vila', sobre: 'À mesa do Bardo',
    floresta: 'Riacho do bosque', mar: 'Mar aberto', misterio: 'Chuva e sino',
    corte: 'Correntes submersas', forja: 'Fogo e bigorna',
    masmorra: 'Ecos de pedra', vale: 'Ventos das duas luas',
  };
  const url = key => 'assets/audio/' + key + '.mp3';
  let engine, dialogToggle, target, loaded, pending, debounce;
  let away = document.hidden;

  function scene() {
    if (modal.open) {
      const preview = $('.folio-stage', modal)?.dataset.region;
      if (preview) return preview;
    }
    if (!journey.hidden) return journey.dataset.region;
    if (activeSection === 'inicio') return hero.classList.contains('day') ? 'dia' : 'crepusculo';
    if (activeSection === 'aventuras' && !map.hidden) return destination.firstElementChild?.dataset.region || 'aventuras';
    return activeSection;
  }

  function indicate(busy = false) {
    const on = Boolean(engine);
    for (const button of [toggle, dialogToggle]) {
      button.setAttribute('aria-pressed', String(on));
      if (busy) button.setAttribute('aria-busy', 'true');
      else button.removeAttribute('aria-busy');
      button.title = !on ? 'Ativar som ambiente' : busy ? 'Carregando o som · Cancelar' :
        'Desativar som ambiente · ' + names[target];
      $('use', button).setAttribute('href', on ? '#i-sound' : '#i-muted');
    }
  }

  // Um reprodutor para arquivos locais ou navegadores sem Web Audio.
  function nativePlayer() {
    const player = new Audio();
    player.loop = true;
    player.volume = .62;
    function stop() {
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    return {
      async play(key, signal) {
        // Trocar o src substitui a faixa, mesmo antes do fim da leitura.
        loaded = null;
        player.src = url(key);
        signal.addEventListener('abort', stop, { once: true });
        try { await player.play(); }
        finally { signal.removeEventListener('abort', stop); }
      },
      sleep() { player.pause(); },
      resume() { return loaded && loaded === scene() ? player.play() : Promise.resolve(); },
      stop,
    };
  }

  function mixer() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || (location.protocol === 'file:' && !url('dia').startsWith('data:'))) return nativePlayer();
    let ctx;
    try { ctx = new Context({ latencyHint: 'playback', sampleRate: 24000 }); }
    catch { return nativePlayer(); }

    let current, outgoing;
    function fade(seconds) {
      if (!current) return;
      const { source, gain } = current;
      // Na troca rápida, no máximo duas paisagens compartilham a saída.
      if (outgoing) outgoing.stop();
      outgoing = source;
      current = null;
      const now = ctx.currentTime;
      const level = gain.gain.value;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(level, now);
      gain.gain.linearRampToValueAtTime(0, now + seconds);
      source.stop(now + seconds);
    }
    return {
      async play(key, signal) {
        const res = await fetch(url(key), { signal });
        if (!res.ok) throw new Error('Som indisponível');
        const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
        if (signal.aborted) return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        // Os MP3 têm 22 s de ciclo e margens circulares para a demora do codec.
        source.loop = true;
        source.loopStart = Math.max(0, (buffer.duration - 22) / 2);
        source.loopEnd = source.loopStart + 22;
        source.connect(gain).connect(ctx.destination);
        source.onended = () => {
          if (outgoing === source) outgoing = null;
          source.disconnect();
          gain.disconnect();
        };
        const duration = current ? .78 : .38;
        fade(duration);
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(.62, ctx.currentTime + duration);
        source.start(0, source.loopStart);
        current = { source, gain };
      },
      sleep() { ctx.suspend().catch(() => {}); },
      resume() { return ctx.resume(); },
      stop() {
        // Fecha o contexto após uma saída curta, inclusive fora da aba.
        if (ctx.state === 'running') fade(.07);
        setTimeout(() => ctx.close().catch(() => {}), 100);
      },
    };
  }

  function cancelPending() {
    clearTimeout(debounce);
    pending?.abort();
    pending = null;
  }

  function disable(message) {
    cancelPending();
    observer.disconnect();
    engine?.stop();
    engine = null;
    target = loaded = null;
    indicate();
    if (message) notify(message);
  }

  async function load() {
    const key = target;
    const task = new AbortController();
    pending = task;
    const timeout = setTimeout(() => {
      if (pending === task) disable('O som demorou para carregar. Toque para tentar de novo.');
    }, 15000);
    task.signal.addEventListener('abort', () => clearTimeout(timeout), { once: true });
    try {
      await engine.play(key, task.signal);
      if (pending !== task) return;
      loaded = key;
      indicate();
    } catch {
      if (pending === task) disable('Não foi possível tocar o som. Toque para tentar de novo.');
    } finally {
      clearTimeout(timeout);
      if (pending === task) pending = null;
    }
  }

  function follow(immediate = false) {
    if (!engine || away) return;
    const key = scene();
    if (!immediate && target === key) return;
    cancelPending();
    target = key;
    indicate(loaded !== key);
    if (loaded === key) return;
    // Deixe a rolagem ou a navegação pelas setas se estabilizar antes do pedido.
    if (immediate) load();
    else debounce = setTimeout(load, 320);
  }

  // Só mudanças de seção, luz, destino ou gravura podem trocar a faixa.
  const observer = new MutationObserver(() => follow());
  function watch() {
    const attrs = (element, attributeFilter, subtree = false) =>
      observer.observe(element, { attributes: true, attributeFilter, subtree });
    attrs($('#nav'), ['aria-current'], true);
    attrs(hero, ['class']);
    attrs(journey, ['data-region', 'hidden']);
    attrs(map, ['hidden']);
    observer.observe(destination, { childList: true });
    attrs(modal, ['open', 'data-region'], true);
  }

  function wake() {
    const active = engine;
    active.resume().catch(error => {
      if (error.name !== 'AbortError' && active === engine && !away) disable('Toque no alto-falante para retomar o som.');
    });
    follow(true);
  }
  function switchSound() {
    if (engine) return disable();
    // O cabeçalho fica inerte em janelas modais. Mantenha o mesmo controle à mão.
    if (!dialogToggle) {
      dialogToggle = toggle.cloneNode(true);
      dialogToggle.removeAttribute('id');
      dialogToggle.onclick = switchSound;
      modal.append(dialogToggle);
    }
    try {
      engine = mixer();
      watch();
      wake();
    } catch { disable('Este navegador não conseguiu iniciar o áudio.'); }
  }
  toggle.onclick = switchSound;

  function background(hidden) {
    if (away === hidden) return;
    away = hidden;
    if (!engine) return;
    if (hidden) {
      cancelPending();
      engine.sleep();
    } else wake();
  }
  document.addEventListener('visibilitychange', () => background(document.hidden));
  window.addEventListener('pagehide', () => background(true));
  window.addEventListener('pageshow', () => background(document.hidden));
})();
