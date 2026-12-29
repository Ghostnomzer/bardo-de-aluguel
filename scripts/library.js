'use strict';

const library = (() => {
  const leaf = $('#leaf');
  const titles = { guia: 'Como jogar RPG', ficha: 'Ficha de personagem', oficina: 'Oficina de masmorras', bestiario: 'Bestiário' };
  const steps = [
    ['O que acontece na mesa?', 'Vocês criam uma história em conjunto. Uma pessoa assume o papel de mestre, descreve o mundo e interpreta quem vocês encontram. As outras decidem como seus personagens agem.',
      'A ponte sumiu durante a noite. Um cervo branco observa vocês da outra margem. O que você faz?',
      'Você pode procurar um barco, acenar para o cervo ou simplesmente perguntar ao mestre se o rio parece fundo.'],
    ['Dê vida a um personagem', 'Escolha um nome, algo que seu personagem sabe fazer e um motivo para atravessar o rio. Pergunte ao grupo como vocês se conheceram.',
      'Sou Lia, vigia da mata. Sei ler rastros e procuro meu irmão, que atravessou essa ponte ontem.',
      'Lia examina a margem atrás de pegadas. O mestre descreve marcas de botas na lama e algo brilhando entre as pedras.'],
    ['Quando rolar um dado?', 'Se a ação tem risco e o desfecho é incerto, o mestre pode pedir um teste. Neste exemplo, role um dado de 20 faces, o d20. Se sair 11 ou mais, Lia atravessa por uma trilha de pedras.',
      'Com 10 ou menos, Lia chega à outra margem, mas perde a mochila na correnteza.',
      'Antes de rolar, combine com o grupo o que está em jogo. Outros sistemas de RPG usam regras e dados diferentes.'],
    ['Continue a história', 'Deixe a próxima decisão com outra pessoa da mesa. Alguém vai atrás da mochila? O cervo ainda está por perto? As respostas e consequências criam a próxima cena.',
      'O cervo baixou a cabeça e apontou os chifres para uma torre escondida entre os galhos.',
      'Antes da partida, conversem sobre o tom da aventura, os temas que preferem evitar e como pedir uma pausa. Escolham um roteiro e uma data juntos.'],
  ];
  let step = 0;
  let crossing = '';

  function recordRoll(value) {
    crossing = value >= 11 ? 'Lia cruza pelas pedras com a mochila a salvo.' :
      'Lia alcança a outra margem, mas a correnteza leva a mochila.';
    const result = $('#lesson-result');
    if (result) result.textContent = 'd20 · ' + value + ' — ' + crossing;
    return crossing;
  }

  function guide() {
    const [title, text, example, note] = steps[step];
    return `
      <div class="progress" aria-label="Etapa ${step + 1} de ${steps.length}">
        ${steps.map((_, n) => `<button class="${n <= step ? 'done' : ''}" data-step="${n}" aria-label="Etapa ${n + 1}" ${step === n ? 'aria-current="step"' : ''}><span aria-hidden="true">${n + 1}</span></button>`).join('')}
      </div>
      <div class="lesson">
        <figure class="portrait">
          <div class="miniature"><img data-src="assets/art/vigia.webp" alt="Lia, arqueira de capa verde e broche de folha." width="1086" height="1448"></div>
          <figcaption>Lia, vigia da mata</figcaption>
        </figure>
        <div>
          <h4>${title}</h4>
          <p>${step === 3 && crossing ? crossing + ' O cervo olha para o grupo. Pergunte a outra pessoa o que ela faz em seguida.' : text}</p>
          <blockquote>“${example}”</blockquote>
          <p>${note}</p>
          ${step === 2 ? `<button class="text-link" aria-haspopup="dialog" data-roll="travessia">${icon('d20')}Testar com o d20</button>
            <p id="lesson-result">${crossing}</p>` : ''}
          ${step === 3 ? `<a class="text-link" href="#aventura/floresta">Seguir o cervo ${icon('arrow')}</a>` : ''}
        </div>
      </div>
      <div class="lesson-actions">
        ${step > 0 ? `<button class="text-link" data-step="${step - 1}">${icon('left')}Voltar</button>` : ''}
        <span>${step + 1} de ${steps.length}</span>
        ${step < steps.length - 1
          ? `<button class="btn wine" data-step="${step + 1}">Próximo passo ${icon('arrow')}</button>`
          : `<button class="btn wine" data-chapter="ficha">Criar ficha ${icon('quill')}</button>`}
      </div>`;
  }

  const fields = {
    name: ['Nome', 'Lia'], trade: ['Ocupação ou classe', 'Vigia da mata'],
    player: ['Jogador(a)', 'Seu nome ou apelido'], campaign: ['Campanha', 'O Cervo de Vidro'],
    skill: ['Habilidade', 'Ler rastros'], motive: ['Motivação', 'Encontrar meu irmão'],
    items: ['Equipamento', 'Arco, corda e uma lanterna'],
    session: ['Sessão'], playedOn: ['Data da sessão'], notes: ['Anotações da campanha', 'Aliados, pistas, promessas…'],
  };
  const limits = { name: 120, trade: 120, player: 72, campaign: 72, skill: 120, motive: 120, items: 350, session: 5, playedOn: 10, notes: 3000 };
  const defaultHero = { ...Object.fromEntries(Object.keys(fields).map(key => [key, ''])), ink: 'vinho' };
  let character = { ...defaultHero, ...read('hero', {}) };
  if (!Object.hasOwn(folio.inks, character.ink)) character.ink = defaultHero.ink;
  let dirty = false;
  let preview = null;
  let fieldObserver;
  const currentHero = form => Object.fromEntries(new FormData(form));
  function forPaper(form) {
    const values = currentHero(form);
    if (!$('#include-hero-notes', form).checked) values.notes = '';
    values.playedOn = values.playedOn.split('-').reverse().join('/');
    return values;
  }

  function sheet() {
    return `
      <img src="assets/icons/selo.svg" width="52" height="52" alt="" class="seal sheet-seal">
      <form id="character">
        <div class="form-grid">
          ${Object.entries(fields).filter(([, field]) => field[1]).map(([key, [label, placeholder]]) => `
            <label class="${['items', 'notes'].includes(key) ? 'wide' : ''}">${label}
              ${['notes', 'skill', 'motive', 'items'].includes(key)
                ? `<textarea name="${key}" maxlength="${limits[key]}" rows="${key === 'notes' ? 3 : 1}" placeholder="${placeholder}"></textarea>`
                : `<input name="${key}" maxlength="${limits[key]}" placeholder="${placeholder}" value="${escapeText(character[key])}" ${key === 'name' ? 'required' : ''} ${key === 'campaign' ? 'list="campaigns"' : ''}>`}
            </label>`).join('')}
        </div>
        <datalist id="campaigns">${adventures.map(a => `<option value="${escapeText(a.title)}"></option>`).join('')}</datalist>
        <label class="share-notes" hidden>
          <input id="include-hero-notes" type="checkbox" autocomplete="off">
          <span>Incluir anotações no PDF, no TXT e na impressão</span>
        </label>
        <details class="sheet-session" ${character.session || character.playedOn ? 'open' : ''}>
          <summary>Sessão e data <span>(opcional)</span></summary>
          <div class="form-grid">
            <label>Número da sessão<input name="session" inputmode="numeric" pattern="[0-9]{1,5}" title="Use até cinco algarismos." maxlength="${limits.session}" placeholder="1" value="${escapeText(character.session)}"></label>
            <label>Data da sessão<input type="date" name="playedOn" max="9999-12-31" value="${escapeText(character.playedOn)}"></label>
          </div>
        </details>
        <div class="sheet-tools">
          <button id="preview-hero" type="button" aria-haspopup="dialog" class="text-link">
            <span class="sheet-sample" aria-hidden="true"></span>
            <span>Ver ficha <span class="sheet-size">PDF · A4</span></span>
          </button>
          <fieldset class="ink-set">
            <legend>Cor da tinta</legend>
            <div>${Object.entries(folio.inks).map(([key, [label, color]]) => `
              <label style="--dye:${color}"><input type="radio" name="ink" value="${key}" ${character.ink === key ? 'checked' : ''}><span>${label}</span></label>`).join('')}
            </div>
          </fieldset>
        </div>
        <div class="form-actions sheet-actions">
          <button class="btn wine" type="submit">${icon('save')}Salvar ficha</button>
          <button class="btn wine" type="button" id="pdf-hero">${icon('download')}Baixar PDF</button>
          <button class="text-link" type="button" id="print-hero">${icon('print')}Imprimir</button>
          <button class="text-link" type="button" id="export-hero">Baixar TXT</button>
          <button class="text-link" type="button" id="clear-hero" aria-haspopup="dialog">Limpar</button>
        </div>
        <p class="privacy" id="hero-status" role="status">${dirty ? 'Há alterações para salvar.' : 'Uma ficha por navegador. Baixe uma cópia antes de trocar de personagem.'}</p>
      </form>
      ${backupButton()}`;
  }

  function preparePrint() {
    const form = $('#character');
    if (!form || form.closest('[hidden]') || (modal.open && !preview)) return;
    const values = modal.open && preview ? preview : forPaper(form);
    const sheet = document.createElement('article');
    sheet.id = 'print-sheet';
    sheet.innerHTML = `
      <dl hidden>${Object.entries(fields).map(([key,[label]]) =>
        `<div><dt>${label}</dt><dd>${escapeText(values[key])}</dd></div>`).join('')}</dl>
      ${folio.pages(values, fields).map(folio.svg).join('')}`;
    $('#print-sheet')?.remove();
    document.body.append(sheet);
  }

  window.addEventListener('beforeprint', preparePrint);
  window.addEventListener('afterprint', () => $('#print-sheet')?.remove());

  async function exportPDF(button, values, status) {
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = 'Preparando a ficha…';
    try {
      await folio.pdf(values, fields);
      status.textContent = 'PDF gerado neste dispositivo.' + (dirty ? ' Há alterações para salvar.' : '');
    } catch {
      status.textContent = 'Não foi possível gerar o PDF. Tente de novo ou use Imprimir.';
    } finally {
      button.disabled = false;
    }
  }

  function previewHero(values) {
    const filled = Object.keys(fields).some(key => values[key].trim());
    let pages, number;
    openDialog(`<div class="sheet-viewer">
      <h2 id="dialog-title">Ficha de personagem</h2>
      <div class="sheet-viewport" tabindex="0" role="region" aria-label="Prévia da ficha"></div>
      <div class="sheet-controls">
        <div class="sheet-pager">
          <button class="sheet-back" aria-label="Folha anterior">${icon('left')}</button>
          <span aria-live="polite"></span>
          <button class="sheet-next" aria-label="Próxima folha">${icon('arrow')}</button>
        </div>
        <button class="sheet-zoom" aria-pressed="false">Ampliar</button>
        ${filled ? '<button class="sheet-blank" aria-pressed="false">Em branco</button>' : ''}
        <button class="btn" id="preview-pdf">${icon('download')}Baixar PDF</button>
      </div>
      <p role="status" class="sheet-message"></p>
    </div>`, false);
    const area = $('.sheet-viewport');
    const pager = $('.sheet-pager');
    const previous = $('.sheet-back'), next = $('.sheet-next');
    const mode = $('.sheet-blank');
    const note = $('.sheet-message');
    function draw(n) {
      number = Math.max(0, Math.min(pages.length - 1, n));
      area.innerHTML = folio.svg(pages[number]);
      area.scrollTo(0, 0);
      pager.hidden = pages.length === 1;
      $('span', pager).textContent = (number + 1) + ' / ' + pages.length;
      previous.disabled = number === 0;
      next.disabled = number === pages.length - 1;
    }
    function render(blank) {
      preview = blank ? { ...defaultHero, ink: values.ink } : values;
      mode?.setAttribute('aria-pressed', String(blank));
      pages = folio.pages(preview, fields);
      draw(0);
      note.textContent = blank ? 'PDF preenchível. Digite nos campos ou imprima para escrever à mão.' :
        'O PDF inclui todas as folhas e as alterações ainda não salvas.';
    }
    previous.onclick = () => draw(number - 1);
    next.onclick = () => draw(number + 1);
    if (mode) mode.onclick = () => render(mode.getAttribute('aria-pressed') !== 'true');
    area.onkeydown = event => {
      if (area.classList.contains('enlarged')) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        draw(number + (event.key === 'ArrowRight' ? 1 : -1));
      }
    };
    $('.sheet-zoom').onclick = event => {
      const enlarged = area.classList.toggle('enlarged');
      event.currentTarget.setAttribute('aria-pressed', String(enlarged));
      event.currentTarget.textContent = enlarged ? 'Ajustar' : 'Ampliar';
      area.scrollTo(0, 0);
    };
    $('#preview-pdf').onclick = event => exportPDF(event.currentTarget, preview, note);
    modal.addEventListener('close', () => { preview = null; }, { once: true });
    render(!filled);
  }

  function wireSheet() {
    const form = $('#character');
    const status = $('#hero-status');
    // Atribuir pelo DOM preserva inclusive uma quebra inicial de linha.
    for (const field of $$('textarea', form)) field.value = character[field.name];
    const share = privateNotesChoice(form);
    // Alguns navegadores móveis ainda não implementam field-sizing.
    if (!CSS.supports('field-sizing', 'content')) {
      const grow = el => {
        el.style.height = 'auto';
        el.style.height = el.scrollHeight + 2 + 'px';
      };
      const inputs = $$('textarea', form);
      for (const el of inputs) el.addEventListener('input', () => grow(el));
      let width;
      fieldObserver = new ResizeObserver(([entry]) => {
        if (entry.contentRect.width === width) return;
        width = entry.contentRect.width;
        requestAnimationFrame(() => { if (width && form.isConnected) inputs.forEach(grow); });
      });
      fieldObserver.observe(form);
    }
    const sample = $('.sheet-sample', form);
    function updateSample() {
      if (!form.isConnected) return;
      const blank = { ...defaultHero, ink: form.elements.ink.value };
      sample.innerHTML = folio.svg(folio.pages(blank, fields)[0]);
    }
    folio.ready().then(updateSample).catch(() => { sample.hidden = true; });
    $('.ink-set', form).addEventListener('change', updateSample);
    $('#preview-hero').onclick = async () => {
      try {
        await folio.ready();
        if (form.isConnected && !modal.open && !form.closest('[hidden]')) previewHero(forPaper(form));
      } catch {
        status.textContent = 'Não foi possível abrir a prévia. Tente de novo ou use Imprimir.';
      }
    };
    $('#pdf-hero').onclick = event => exportPDF(event.currentTarget, forPaper(form), status);

    function update() {
      character = currentHero(form);
      character.name = character.name.trim();
      form.elements.name.setCustomValidity(character.name ? '' : 'Digite o nome do personagem.');
      return form.reportValidity();
    }
    form.addEventListener('input', event => {
      if (event.target === share) return;
      form.elements.name.setCustomValidity('');
      character = currentHero(form);
      dirty = true;
      status.textContent = 'Há alterações para salvar.';
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!update()) return;
      dirty = !save('hero', character);
      status.textContent = dirty ? 'O armazenamento está indisponível. Baixe a ficha para guardá-la.' : 'Ficha salva neste navegador.';
    });
    $('#export-hero').addEventListener('click', () => {
      if (!update()) return;
      const values = forPaper(form);
      const lines = Object.entries(fields).filter(([key]) => key !== 'name' && values[key].trim())
        .map(([key, [label]]) => label + '\n' + values[key]);
      const heading = 'Bardo de Aluguel · Ficha de personagem\n' + character.name;
      download(folio.filename(character.name, 'txt'), 'text/plain;charset=utf-8', [heading, ...lines].join('\n\n'));
    });
    $('#print-hero').onclick = async () => {
      try { await folio.ready(); } catch { /* A versão sem gravuras ainda pode ser impressa. */ }
      if (form.isConnected && !form.closest('[hidden]') && !modal.open) window.print();
    };
    $('#clear-hero').addEventListener('click', () => {
      openDialog(`<h2 id="dialog-title">Limpar a ficha?</h2>
        <p>Esta ação apaga a ficha atual. As cópias de segurança são gerenciadas em Backup e restauração.</p>
        <div class="form-actions"><button class="btn wine" id="erase">Apagar ficha</button><button class="text-link" id="cancel-erase">Cancelar</button></div>`);
      $('#cancel-erase').onclick = () => modal.close();
      $('#erase').onclick = () => {
        character = { ...defaultHero };
        dirty = false;
        const cleared = save('hero', character);
        modal.close();
        show('ficha', true);
        $('#hero-status').textContent = cleared ? 'Ficha apagada.' : 'Campos limpos. Não foi possível alterar a cópia salva.';
      };
    });
  }

  const rooms = [
    ['A cisterna', 'Comece com um sinal de perigo. A água sobe a cada badalada de um sino. Deixe uma saída visível, como a porta da galeria, e outra que dependa de investigação, como uma grade solta.'],
    ['Galeria dos sinos', 'Crie mais de uma solução. Para silenciar os sinos, o grupo pode prender as cordas, imitar a melodia de abertura ou negociar com a sombra que puxa o badalo.'],
    ['Arquivo submerso', 'Entregue uma pista útil. Uma placa de cobre mostra o caminho até a válvula da forja. Se o grupo demorar, a água leva a placa, mas a marca fica gravada na parede.'],
    ['A forja', 'Faça a última escolha valer a viagem. A válvula esvazia a cisterna, mas inunda a forja. Há tempo de salvar os moldes antigos ou de libertar a criatura de brasa?'],
  ];
  let room = 0;
  function workshop() {
    return `
      <p>Desenhe a masmorra em duas etapas. Primeiro, conecte os lugares. Depois, dê a cada sala uma escolha e uma consequência. Explore a planta da Mina dos Sinos.</p>
      <div class="workshop">
        <div class="floor" role="group" aria-label="Salas da Mina dos Sinos">
          <img width="1024" height="768" src="assets/art/mina.webp" alt="A cisterna se liga à galeria dos sinos. O caminho segue para o arquivo submerso e a forja.">
          <svg viewBox="0 0 680 510" aria-hidden="true">
            <path class="ink-route" pathLength="1" d="M143 123Q324 121 521 122L520 379Q380 377 144 378" fill="none" stroke="#812d1d" stroke-width="5" stroke-linejoin="round"/>
          </svg>
          ${rooms.map(([title], i) => {
            return `<button data-room="${i}" aria-label="Sala ${i + 1}, ${title}" aria-pressed="${i === room}"
              style="left:${[21,76.6,76.6,21][i]}%;top:${i < 2 ? 24 : 74}%">${i + 1}</button>`;
          }).join('')}
        </div>
        <div id="room-note" aria-live="polite"></div>
      </div>
      <div class="mine-actions">
        <button class="text-link" data-view-art="mina" aria-haspopup="dialog">${icon('zoom-in')} Ampliar planta</button>
        <a class="text-link" href="#aventura/forja">Conhecer O Último Martelo ${icon('arrow')}</a>
      </div>`;
  }

  function showRoom(index) {
    room = index;
    $$('[data-room]').forEach((button, i) => button.setAttribute('aria-pressed', String(i === room)));
    $('#room-note').innerHTML = `<h4>${room + 1}. ${rooms[room][0]}</h4><p>${rooms[room][1]}</p>`;
    reveal($('#room-note'), 230);
  }

  let creature = creatures[0];

  function bestiary() {
    return `
      <div class="beasts">
        <div class="specimens" role="group" aria-label="Criaturas das sete aventuras">
          ${creatures.map(({ title, region }) => {
            const a = adventures.find(item => item.id === region);
            return `<button data-creature="${region}" aria-label="${title}" title="${title}" aria-controls="specimen"
              aria-pressed="${creature.region === region}">${icon(a.icon)}</button>`;
          }).join('')}
        </div>
        <div id="specimen" aria-live="polite" aria-atomic="true"></div>
      </div>`;
  }

  function drawCreature() {
    const { region, plate, title, alt, description, clue } = creature;
    const a = adventures.find(item => item.id === region);
    const specimen = $('#specimen');
    $$('.specimens button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.creature === region)));
    specimen.dataset.region = region;
    specimen.innerHTML = `
      <figure>
        <button class="plate-zoom" data-view-art="gravura" aria-label="Ampliar gravura de ${title}" title="Ampliar gravura" aria-haspopup="dialog">
          <img width="640" height="640" src="assets/art/gravura-${plate}.webp" alt="${alt}">
          ${icon('zoom-in')}
        </button>
        <figcaption>Gravura ${creatures.indexOf(creature) + 1} de ${creatures.length}</figcaption>
      </figure>
      <div class="field-notes">
        <h4>${title}</h4>
        <p>${description}</p>
        <p class="clue"><strong>Pista para o mestre</strong> ${clue}</p>
        <a href="#aventura/${region}" class="text-link">${a.title} ${icon('arrow')}</a>
      </div>`;
    animateOnce(mobile.matches ? $('figure', specimen) : specimen, [{ opacity: .42 }, { opacity: 1 }], 280);
  }

  function showCreature(region) {
    creature = creatures.find(item => item.region === region) || creatures[0];
    if (chapter !== 'bestiario') show('bestiario');
    else drawCreature();
  }

  leaf.addEventListener('click', event => {
    const button = event.target.closest('[data-creature]');
    if (!button) return;
    showCreature(button.dataset.creature);
    history.replaceState(null, '', '#bestiario/' + creature.region);
  });

  leaf.addEventListener('keydown', event => {
    const buttons = $$('.specimens button');
    const i = buttons.indexOf(event.target);
    if (i === -1 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const next = buttons[(i + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length];
    next.focus();
    next.click();
  });

  let chapter = 'guia';
  const renderers = { guia: guide, ficha: sheet, oficina: workshop, bestiario: bestiary };
  function show(next, focus = false) {
    if (!Object.hasOwn(renderers, next)) return;
    fieldObserver?.disconnect();
    const turn = chapter !== next && leaf.closest('.near');
    chapter = next;
    $$('.chapters button').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.chapter === chapter)));
    leaf.dataset.view = next;
    leaf.innerHTML = `${corners}<h3 id="page-title">${titles[next]}</h3>${renderers[next]()}`;
    if (next === 'ficha') wireSheet();
    if (next === 'bestiario') drawCreature();
    if (next === 'oficina') showRoom(room);
    if (leaf.closest('.near')) requestArt(leaf);
    if (turn && !mobile.matches && !quiet()) {
      leaf.classList.remove('turning');
      void leaf.offsetWidth;
      leaf.classList.add('turning');
      leaf.addEventListener('animationend', () => leaf.classList.remove('turning'), { once: true });
    }
    if ((focus || turn) && mobile.matches) {
      animateOnce($('#page-title'), [
        { opacity: .6, transform: 'translateX(7px)' }, { opacity: 1, transform: 'none' },
      ], 220);
    } else if (focus || turn) animateOnce(leaf, [
      { opacity: .72, transform: turn ? 'perspective(1450px) rotateY(-13deg)' : 'none' },
      { opacity: 1, transform: 'none' },
    ], turn ? 380 : 250);
    if (focus) {
      leaf.focus({ preventScroll: true });
      const rect = leaf.getBoundingClientRect();
      if (rect.top < $('#topbar').offsetHeight || rect.top > innerHeight * .45) {
        leaf.scrollIntoView({ block: 'start' });
      }
    }
  }

  document.addEventListener('click', event => {
    const target = event.target.closest('[data-chapter],[data-step],[data-room]');
    if (!target) return;
    const data = target.dataset;
    if (data.step != null) {
      step = Number(data.step);
      show('guia', true);
    } else if (data.room != null) {
      showRoom(Number(data.room));
    } else {
      if (modal.open) modal.close();
      if (!target.matches('a')) {
        if (data.chapter === 'bestiario') history.replaceState(null, '', '#bestiario/' + creature.region);
        else if (data.chapter === 'ficha') history.replaceState(null, '', '#ficha');
        else if (location.hash.startsWith('#bestiario/') || location.hash === '#ficha') history.replaceState(null, '', '#biblioteca');
      }
      if (target.matches('a[href="#biblioteca"]') && data.chapter === 'guia') {
        step = 0;
        crossing = '';
      }
      show(data.chapter, !target.matches('a') && (mobile.matches || leaf.contains(target)));
    }
  });
  show(chapter);
  function snapshot() {
    const form = $('#character');
    const value = form ? currentHero(form) : { ...character };
    const saved = { ...defaultHero, ...records.original('hero') };
    return { value, dirty: dirty || Object.keys(defaultHero).some(k => value[k] !== saved[k]) };
  }
  function restore(value) {
    character = { ...value };
    dirty = false;
    if (chapter === 'ficha') {
      show('ficha');
      $('#hero-status').textContent = 'Ficha restaurada neste navegador.';
    }
  }
  return { show, showCreature, recordRoll, snapshot, restore, limits, fields, defaultHero };
})();
