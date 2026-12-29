'use strict';

// A galeria só pede a ilustração escolhida. O livro e a aventura permanecem no lugar.
(() => {
  function inspect(kind) {
    const panorama = kind === 'panorama';
    const plate = kind === 'gravura';
    const items = panorama ? adventures : plate ? creatures : [{
      title: 'Mina dos Sinos',
      alt: 'A cisterna fica a noroeste. Um corredor leva à galeria dos sinos, a leste. Ao sul, o arquivo submerso dá passagem à forja.',
    }];
    const origin = panorama ? $('#journey').dataset.region : $('#specimen')?.dataset.region;
    let position = Math.max(0, items.findIndex(item => (item.id || item.region) === origin));
    let zoom = false;
    let generation = 0;

    openDialog(`
      <div class="folio" data-kind="${kind}">
        <div class="folio-stage" role="group" aria-label="Ilustração" tabindex="0">
          <div class="folio-page"></div>
        </div>
        <div class="folio-bar">
          ${items.length === 1 ? '' : '<button class="round" id="art-prev" aria-label="Imagem anterior">' + icon('left') + '</button>'}
          <div aria-live="polite" aria-atomic="true">
            <h2 id="dialog-title"></h2>
            <span id="art-position"></span>
          </div>
          ${items.length === 1 ? '' : '<button class="round" id="art-next" aria-label="Próxima imagem">' + icon('right') + '</button>'}
        </div>
        <button id="magnify" class="round" aria-label="Ampliar" title="Ampliar">${icon('zoom-in')}</button>
      </div>`, false);

    const stage = $('.folio-stage');
    const frame = $('.folio-page');
    const magnify = $('#magnify');
    const title = $('#dialog-title');
    const counter = $('#art-position');

    let previousSize;
    function fit(px = .5, py = .5) {
      const img = $('img', frame);
      if (!img?.naturalWidth || !stage.clientWidth) return;
      const w = stage.clientWidth, h = stage.clientHeight;
      previousSize = [w, h];
      const ratio = img.naturalWidth / img.naturalHeight;
      const fitted = Math.min(w, h * ratio);
      const width = zoom ? Math.min(fitted * 3, Math.max(fitted * 1.85, Math.min(img.naturalWidth, Math.max(w, h * ratio)))) : fitted;
      frame.style.width = Math.round(width) + 'px';
      frame.style.height = Math.round(width / ratio) + 'px';
      stage.scrollTo({ left: px * width - w / 2, top: py * width / ratio - h / 2, behavior: 'instant' });
    }
    function enlarge(active, x, y) {
      zoom = active;
      stage.classList.toggle('zoomed', zoom);
      magnify.innerHTML = icon(zoom ? 'zoom-out' : 'zoom-in');
      magnify.title = zoom ? 'Ver imagem inteira' : 'Ampliar';
      magnify.setAttribute('aria-label', magnify.title);
      fit(x, y);
    }
    function load(offset) {
      const ticket = ++generation;
      position = (position + items.length + offset) % items.length;
      const item = items[position];
      if (panorama) stage.dataset.region = item.id;
      const image = new Image();
      image.alt = item.alt;
      image.draggable = false;
      stage.setAttribute('aria-busy', 'true');
      image.src = panorama ? 'assets/art/' + item.id + '.webp' :
        plate ? 'assets/art/gravura-' + item.plate + '.webp' : 'assets/art/mina.webp';
      title.textContent = item.title;
      counter.textContent = items.length === 1 ? 'Planta da oficina' :
        (panorama ? 'Paisagem ' : 'Gravura ') + (position + 1) + ' de ' + items.length;
      function ready() {
        if (generation !== ticket || !modal.open) return;
        stage.removeAttribute('aria-busy');
        frame.replaceChildren(image);
        enlarge(false);
        if (image.naturalWidth) animateOnce(frame, [{ opacity: .48 }, { opacity: 1 }], 340);
        else counter.textContent = 'A imagem não carregou. Tente novamente.';
      }
      image.decode().then(ready, ready);
    }
    if (items.length > 1) {
      swipeArt(stage, () => !zoom, load);
      $('#art-prev').onclick = () => load(-1);
      $('#art-next').onclick = () => load(1);
    }
    magnify.onclick = () => enlarge(!zoom);
    let active = null;
    let moved = false;
    stage.onpointerdown = e => {
      moved = false;
      if (zoom && e.pointerType === 'mouse' && e.button === 0) {
        stage.setPointerCapture(e.pointerId);
        active = [e.clientX, e.clientY, stage.scrollLeft, stage.scrollTop];
      }
    };
    stage.onpointermove = e => {
      if (!active) return;
      const [x, y, l, t] = active;
      if (Math.hypot(x - e.clientX, y - e.clientY) > 4) moved = true;
      if (moved) stage.scrollTo(l + x - e.clientX, t + y - e.clientY);
    };
    stage.onlostpointercapture = stage.onpointercancel = stage.onpointerup = () => { active = null; };
    stage.onclick = e => {
      if (moved) return;
      const rect = frame.getBoundingClientRect();
      enlarge(!zoom, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    };
    function navigate(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target === stage && ['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        enlarge(!zoom);
      }
      if (items.length < 2 || zoom && e.target === stage) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        load(e.key === 'ArrowRight' ? 1 : -1);
      }
    }
    modal.addEventListener('keydown', navigate);
    // Ao ampliar, a própria janela muda de altura no celular. Mantenha o ponto
    // tocado e preserve a parte visível da página quando a tela girar.
    const observer = new ResizeObserver(() => {
      if (!previousSize) return;
      const [w, h] = previousSize;
      if (w === stage.clientWidth && h === stage.clientHeight) return;
      if (!zoom || !frame.offsetWidth || !frame.offsetHeight) return fit();
      const x = frame.offsetWidth > w ? (stage.scrollLeft + w / 2) / frame.offsetWidth : .5;
      const y = frame.offsetHeight > h ? (stage.scrollTop + h / 2) / frame.offsetHeight : .5;
      fit(x, y);
    });
    observer.observe(stage);
    modal.addEventListener('close', () => {
      generation++;
      observer.disconnect();
      modal.removeEventListener('keydown', navigate);
    }, { once: true });
    load(0);
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-view-art]');
    if (button) inspect(button.dataset.viewArt);
  });
})();
