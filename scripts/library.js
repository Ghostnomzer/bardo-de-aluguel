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

  function guide() {
    const [title, text, example, note] = steps[step];
    return `
      <div class="progress" aria-label="Etapa ${step + 1} de ${steps.length}">
        ${steps.map((_, n) => `<button class="${n <= step ? 'done' : ''}" data-step="${n}" aria-label="Etapa ${n + 1}" ${step === n ? 'aria-current="step"' : ''}></button>`).join('')}
      </div>
      <div class="lesson">
        <figure class="portrait">
          <img src="assets/art/vigia.webp" alt="Lia, arqueira de capa verde e broche de folha." width="1086" height="1448" loading="lazy">
          <figcaption>Lia, vigia da mata</figcaption>
        </figure>
        <div>
          <h4>${title}</h4>
          <p>${text}</p>
          <blockquote>“${example}”</blockquote>
          <p>${note}</p>
          ${step === 2 ? `<button class="text-link" aria-haspopup="dialog" data-roll>${icon('d20')}Testar com o d20</button>` : ''}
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

  const defaultHero = { name: '', trade: '', skill: '', motive: '', items: '', notes: '' };
  let character = { ...defaultHero, ...read('hero', {}) };
  let dirty = false;
  const fields = {
    name: ['Nome', 'Lia'], trade: ['Ocupação ou classe', 'Vigia da mata'],
    skill: ['Habilidade', 'Ler rastros'], motive: ['Motivação', 'Encontrar meu irmão'],
    items: ['Equipamento', 'Arco, corda e uma lanterna'], notes: ['Anotações da campanha', 'Aliados, pistas, promessas…'],
  };
  function sheet() {
    return `
      <form id="character">
        <div class="form-grid">
          ${Object.entries(fields).map(([key, [label, placeholder]], n) => `
            <label class="${n > 3 ? 'wide' : ''}">${label}
              ${key === 'notes'
                ? `<textarea name="notes" maxlength="3000" rows="3" placeholder="${placeholder}">${escapeText(character[key])}</textarea>`
                : `<input name="${key}" maxlength="${n === 4 ? 350 : 120}" placeholder="${placeholder}" value="${escapeText(character[key])}" ${!n ? 'required' : ''}>`}
            </label>`).join('')}
        </div>
        <div class="form-actions">
          <button class="btn wine" type="submit">${icon('save')}Salvar ficha</button>
          <button class="text-link" type="button" id="export-hero">${icon('download')}Baixar ficha</button>
          <button class="text-link" type="button" id="clear-hero" aria-haspopup="dialog">Limpar</button>
        </div>
        <p class="privacy" id="hero-status" role="status">${dirty ? 'Há alterações para salvar.' : 'Uma ficha por navegador. Baixe uma cópia antes de trocar de personagem.'}</p>
      </form>`;
  }

  function wireSheet() {
    const form = $('#character');
    const status = $('#hero-status');
    function update() {
      character = Object.fromEntries(new FormData(form));
      character.name = character.name.trim();
      form.elements.name.setCustomValidity(character.name ? '' : 'Digite o nome do personagem.');
      return form.reportValidity();
    }
    form.addEventListener('input', () => {
      form.elements.name.setCustomValidity('');
      character = Object.fromEntries(new FormData(form));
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
      const lines = Object.entries(fields).map(([key, [label]]) => label + '\n' + (character[key] || '—'));
      download('ficha-de-personagem.txt', 'text/plain;charset=utf-8', ['Bardo de Aluguel', ...lines].join('\n\n'));
    });
    $('#clear-hero').addEventListener('click', () => {
      openDialog(`<h2 id="dialog-title">Limpar a ficha?</h2>
        <p>Esta ação apaga os campos e a cópia salva neste navegador.</p>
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
          <svg viewBox="0 0 300 220" aria-hidden="true">
            <defs><pattern id="grid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 12V0H12" stroke="currentColor" fill="none" opacity=".34"/></pattern></defs>
            <g stroke="currentColor" stroke-width="3" fill="url(#grid)">
              <path d="M12 12H108V48H180V12H276V96H252V132H288V204H192V180H120V204H24V120H48V96H12ZM72 96V120H120V156H192V132H228V96H180V72H108V96Z" fill-rule="evenodd"/>
              <path fill="none" stroke-width="1.5" d="M108 42v36m72-36v36m-78-30v24m84-24v24M42 96h36m-36 24h36m180-24h-36m36 36h-36M120 150v36m72-36v36M24 24v60m6-59v59m6-59v59M258 24h6v6h-6zm-66 0h6v6h-6z"/>
            </g>
            <path class="ink-route" pathLength="1" d="M60 60H228V168H72" fill="none" stroke="#9a3525" stroke-width="3"/>
          </svg>
          ${rooms.map(([title], i) => {
            const pos = i;
            return `<button data-room="${i}" aria-label="Sala ${i + 1}, ${title}" aria-pressed="${i === room}"
              style="left:${[20,76,80,24][pos]}%;top:${pos < 2 ? 26 : 75}%">${i + 1}</button>`;
          }).join('')}
        </div>
        <div id="room-note" aria-live="polite"></div>
      </div>
      <a class="text-link" href="#aventura/forja">Conhecer O Último Martelo ${icon('arrow')}</a>`;
  }

  function showRoom(index) {
    room = index;
    $$('[data-room]').forEach((button, i) => button.setAttribute('aria-pressed', String(i === room)));
    $('#room-note').innerHTML = `<h4>${room + 1}. ${rooms[room][0]}</h4><p>${rooms[room][1]}</p>`;
    reveal($('#room-note'), 230);
  }

  const creatures = [
    ['floresta', 'Cervo de vidro', 'Guarda a memória da floresta. Os chifres vibram ao ouvir uma mentira e projetam o caminho mais seguro na água.', 'Ofereça uma lembrança querida. O cervo só a devolve quando você regressa ao bosque.'],
    ['corte', 'Sentinela de sal', 'Vigia um reino sob as ondas. Quando se aproxima, a água ganha o gosto de uma lágrima e os cardumes param no ar.', 'Esconda o metal das armas. A sentinela interpreta o brilho das lâminas como um desafio.'],
    ['masmorra', 'Duplo de cinza', 'Imita a voz e os passos de um viajante que ainda não chegou. Remonta o próprio corpo com a fuligem das tochas.', 'Peça que conte uma memória da infância. Ele conhece o futuro da pessoa, mas nunca o passado.'],
  ];
  function bestiary() {
    return `<p class="beasts-intro">Três criaturas para usar na sua mesa. Abra uma entrada para descobrir como encontrá-las.</p>
      <div class="beasts">${creatures.map(([id, title, desc, clue], i) =>
        `<details name="creatures" ${!i ? 'open' : ''}>
          <summary>${title}${icon('down')}</summary>
          <div>
            <img loading="lazy" src="assets/art/${id}-mini.webp" alt="${adventures.find(a => a.id === id).alt}" width="760" height="428">
            <p>${desc}</p><p><strong>Na mesa</strong> — ${clue}</p>
            <a class="text-link" href="#aventura/${id}">Abrir aventura ${icon('arrow')}</a>
          </div>
        </details>`).join('')}</div>`;
  }

  let chapter = 'guia';
  const renderers = { guia: guide, ficha: sheet, oficina: workshop, bestiario: bestiary };
  function show(next, focus = false) {
    if (!Object.hasOwn(renderers, next)) return;
    chapter = next;
    $$('.chapters button').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.chapter === chapter)));
    leaf.dataset.view = next;
    leaf.innerHTML = `${corners}<h3 id="page-title">${titles[next]}</h3>${renderers[next]()}`;
    if (next === 'ficha') wireSheet();
    if (next === 'oficina') showRoom(room);
    animateOnce(leaf, [
      { opacity: .65, transform: 'perspective(1400px) rotateY(-6deg)' },
      { opacity: 1, transform: 'perspective(1400px) rotateY(0)' },
    ], 250);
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
      if (target.matches('a[href="#biblioteca"]') && data.chapter === 'guia') step = 0;
      show(data.chapter, !target.matches('a') && (mobile.matches || leaf.contains(target)));
    }
  });
  show(chapter);
  return { show };
})();
