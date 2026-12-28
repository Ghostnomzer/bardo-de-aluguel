'use strict';

const catalog = (() => {
  const track = $('#cards');
  const home = $('#home');
  const panel = $('#journey');
  const originalTitle = document.title;
  const pages = $('#pages');
  const route = item => '#aventura/' + item.id;
  let start = 0;
  let current = null;
  let lastPage = 0;

  const indicators = (items, links) => items.map((a, index) => {
    const label = 'Ver ' + a.title;
    return links
      ? `<a href="${route(a)}" aria-label="${label}" title="${a.title}"></a>`
      : `<button data-index="${index}" aria-label="Mostrar a partir de ${a.title}" title="${a.title}"></button>`;
  }).join('');

  function facts(item) {
    return `<span>${icon('people')}${item.group} pessoas</span><span>${icon('clock')}${item.length}</span>`;
  }

  track.innerHTML = adventures.map(a => `
    <a class="card" href="${route(a)}" data-region="${a.id}">
      <div class="painting">
        <img loading="lazy" data-src="assets/art/${a.id}-mini.webp" alt="${a.alt}" width="760" height="428">
        <span class="region">${icon(a.icon)}${a.theme}</span>
      </div>
      <div class="synopsis paper">
        ${corners}
        <h3>${a.title}</h3>
        <p>${a.pitch}</p>
        <div class="facts">${facts(a)}</div>
        <span class="text-link">Ver aventura ${icon('arrow')}</span>
      </div>
    </a>`).join('');

  const cards = $$('.card', track);
  const step = () => cards[1].offsetLeft - cards[0].offsetLeft;
  function sync() {
    if (!track.clientWidth) return;
    start = Math.max(0, Math.min(lastPage, Math.round(track.scrollLeft / step())));
    $$('.pages button', home).forEach((dot, i) => {
      if (start === i) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    $('#page-status').textContent = `Aventuras ${start + 1} a ${start + cards.length - lastPage} de ${cards.length}`;
  }

  function move(index, smooth = true) {
    const next = (index + lastPage + 1) % (lastPage + 1);
    track.scrollTo({ left: next * step(), behavior: smooth && !reduced.matches && !mobile.matches &&
      !document.documentElement.classList.contains('static') ? 'smooth' : 'instant' });
  }

  function measure() {
    if (!track.clientWidth) return;
    const visible = Math.round(track.clientWidth / step());
    lastPage = Math.max(0, cards.length - visible);
    if (pages.childElementCount !== lastPage + 1) {
      pages.innerHTML = indicators(adventures.slice(0, lastPage + 1), false);
    }
    sync();
  }

  new ResizeObserver(measure).observe(track);
  $('.gallery .prev').addEventListener('click', () => move(start - 1));
  $('.gallery .next').addEventListener('click', () => move(start + 1));
  pages.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) move(Number(button.dataset.index));
  });
  let timer;
  track.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(sync, 80);
  }, { passive: true });
  track.addEventListener('keydown', event => {
    const index = cards.indexOf(document.activeElement);
    if (index < 0 || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length;
    cards[next].focus({ preventScroll: true });
    move(Math.min(next, lastPage));
  });
  track.addEventListener('focusin', event => {
    const index = cards.indexOf(event.target);
    if (index >= 0 && (index < start || index >= start + cards.length - lastPage)) {
      move(Math.min(index, lastPage), false);
    }
  });

  $('#journey-pages').innerHTML = indicators(adventures, true);
  function open(a) {
    const idx = adventures.indexOf(a);
    current = a;
    home.hidden = true;
    panel.hidden = false;
    panel.dataset.region = a.id;
    document.title = a.title + ' — Bardo de Aluguel';
    $('#former').href = route(adventures.at(idx - 1));
    $('#following').href = route(adventures[(idx + 1) % adventures.length]);
    $$('#journey-pages a').forEach((dot, index) => {
      if (idx === index) dot.setAttribute('aria-current', 'page');
      else dot.removeAttribute('aria-current');
    });

    const scene = $('.world');
    const layer = document.createElement('div');
    layer.className = 'region-bg';
    const img = new Image();
    img.src = 'assets/art/' + a.id + '.webp';
    img.alt = '';
    layer.append(img);
    layer.insertAdjacentHTML('beforeend', '<div class="fx ambient"><i></i><i></i><i></i><i></i></div>');
    scene.append(layer);
    img.decode().catch(() => { img.src = 'assets/art/' + a.id + '-mini.webp'; }).then(() => {
      if (scene.lastElementChild !== layer) return;
      layer.classList.add('ready');
      setTimeout(() => {
        if (scene.lastElementChild === layer) scene.replaceChildren(layer);
      }, 520);
    });

    const copy = $('#journey-copy');
    copy.innerHTML = `
      <div class="place">${icon(a.icon)} ${a.theme} <span>${a.style}</span></div>
      <h1 id="journey-title">${a.title}</h1>
      <p class="opening">${a.opening}</p>
      <div class="facts">${facts(a)}</div>
      <div class="journey-actions">
        <button class="btn primary" id="plan-quest" aria-haspopup="dialog">${icon('calendar')}Planejar sessão</button>
        <button class="btn" id="read-quest" aria-haspopup="dialog">${icon('book')}Roteiro do mestre</button>
      </div>`;
    $('#plan-quest').addEventListener('click', () => planner.edit({ title: a.title }));
    $('#read-quest').addEventListener('click', () => {
      openDialog(`
        <h2 id="dialog-title">${a.title}</h2>
        <div class="guide-body">
          <p><strong>Para começar, pergunte ao grupo</strong></p>
          <p><em>${a.question}</em></p>
          ${a.scenes.map(([title, body], index) =>
            `<h3>${index + 1}. ${title}</h3><p>${body}</p>`).join('')}
          <button class="text-link" id="get-script">${icon('download')} Baixar roteiro em texto</button>
          ${['forja', 'masmorra'].includes(a.id) ? '<a class="text-link" data-chapter="oficina" href="#biblioteca">Oficina de masmorras ' + icon('arrow') + '</a>' : ''}
        </div>`);
      $('#get-script').addEventListener('click', () => {
        const body = [a.title, a.theme + ' • ' + a.style, a.group + ' pessoas • ' + a.length,
          a.opening, a.question, ...a.scenes.map(s => s.join('\n')), 'Bardo de Aluguel'].join('\n\n');
        download('roteiro-' + a.id + '.txt', 'text/plain;charset=utf-8', body);
      });
    });
    animateOnce(copy, [{ opacity: .2 }, { opacity: 1 }], 350);
    window.scrollTo(0, 0);
    panel.focus({ preventScroll: true });
  }

  function close() {
    if (!current) return null;
    home.hidden = false;
    panel.hidden = true;
    $('.world').replaceChildren();
    document.title = originalTitle;
    const index = adventures.indexOf(current);
    current = null;
    measure();
    if (index < start || index >= start + cards.length - lastPage) move(Math.min(index, lastPage), false);
    return cards[index];
  }

  return { open, close };
})();
