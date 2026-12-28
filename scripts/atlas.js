'use strict';

// Marcas do mapa em milésimos da área de desenho. Os trajetos saem da taverna.
const atlas = (() => {
  const stops = {
    floresta: [214, 316, 'Floresta', 'C370 423 367 469 312 419S321 305 214 316'],
    mar: [780, 688, 'Mar', 'C484 563 570 483 622 571S694 708 780 688'],
    misterio: [645, 383, 'Mistério', 'C490 421 527 475 543 404S597 371 645 383'],
    corte: [808, 137, 'Corte', 'C461 341 445 315 556 280S736 276 808 137'],
    forja: [436, 138, 'Forja', 'C353 412 474 381 403 310S379 206 436 138'],
    masmorra: [178, 632, 'Masmorra', 'C306 491 377 573 280 534S230 583 178 632'],
    vale: [474, 785, 'Vale', 'C508 489 388 575 442 618S546 651 474 785'],
  };
  const map = $('#atlas-map');
  const pins = $('#destinations');
  const preview = $('#destination');
  const modes = $$('.atlas-modes a');
  let selected = adventures[0];

  pins.innerHTML = adventures.map(a => {
    const [x, y, label] = stops[a.id];
    return `<button class="pin" data-region="${a.id}" style="left:${x / 10}%;top:${y / 10}%"
      aria-label="${label} — ${a.title}" aria-controls="destination" title="${a.title}">
      ${icon(a.icon)}<span>${label}</span></button>`;
  }).join('');
  const buttons = $$('button', pins);

  function select(item, updateURL = false) {
    selected = item;
    const path = 'M423 478' + stops[item.id][3];
    const line = $('.track-ink');
    $$('.chart path').forEach(el => el.setAttribute('d', path));
    line.getAnimations().forEach(anim => anim.cancel());
    animateOnce(line, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 860);
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.region === item.id)));
    if (preview.firstElementChild?.dataset.region !== item.id) {
      const card = $('#cards [data-region="' + item.id + '"]').cloneNode(true);
      card.className = 'destination-card';
      const image = $('img', card);
      // O recorte escolhido deve carregar mesmo quando a carta fica abaixo do mapa.
      image.loading = 'eager';
      if (image.dataset.src) {
        image.src = image.dataset.src;
        delete image.dataset.src;
      }
      preview.replaceChildren(card);
      animateOnce(card, [{ opacity: .48 }, { opacity: 1 }], 340);
    }
    if (updateURL) history.replaceState(history.state, '', '#mapa/' + item.id);
  }

  pins.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) select(adventures[buttons.indexOf(button)], true);
  });
  pins.addEventListener('keydown', e => {
    const index = buttons.indexOf(e.target);
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (index < 0 || !step) return;
    e.preventDefault();
    const next = (index + step + buttons.length) % buttons.length;
    buttons[next].focus({ preventScroll: true });
    select(adventures[next], true);
  });

  function view(useMap, region) {
    map.hidden = !useMap;
    $('.gallery').hidden = $('#pages').hidden = $('#page-status').hidden = useMap;
    modes.forEach((link, n) => {
      if (n === Number(useMap)) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    if (useMap) select(adventures.find(a => a.id === region) || selected);
    else if ($('#aventuras').classList.contains('near')) requestArt($('#cards'));
  }

  return { view };
})();
