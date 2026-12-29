'use strict';

const planner = (() => {
  const pad = n => String(n).padStart(2, '0');
  const iso = date => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  const format = (date, options) => date.toLocaleDateString('pt-BR', options);
  const longDate = date => format(date, { day: 'numeric', month: 'long' });
  const dateOf = isoDate => new Date(isoDate + 'T12:00:00');
  const instants = new WeakMap();
  function schedule(item) {
    if (!instants.has(item)) instants.set(item, meetingClock.resolve(item));
    return instants.get(item);
  }
  const inOrder = (a, b) => schedule(a).instant - schedule(b).instant;
  const zoneNote = item => item.timeZone ? ' · ' + escapeText(meetingClock.name(item.timeZone)) : '';
  let unsaved = false;
  const days = $('#days');
  const sessions = $('#sessions');
  let selected = new Date();
  let entries = read('agenda', []);
  if (!Array.isArray(entries)) entries = [];
  entries = entries.filter(e => e && typeof e.title === 'string' && typeof e.id === 'string' && /^[a-zA-Z0-9-]+$/.test(e.id))
    .map(e => ({ ...e, hours: String(e.hours ?? 3), notes: e.notes ?? '', timeZone: e.timeZone ?? '' }))
    .filter(e => !schedule(e).error);

  function noticeBoard() {
    const upcoming = entries.filter(e => schedule(e).instant >= Date.now()).sort(inOrder);
    const suggestions = [
      { title: 'Minha primeira mesa', symbol: 'book', note: 'Sugestão para iniciantes' },
      { title: 'Noite de aventuras', symbol: 'swords', note: 'Sugestão de sessão avulsa' },
    ];
    const notices = [...upcoming, ...suggestions].slice(0, 2);
    $('#notices').innerHTML = notices.map((entry, i) => {
      const info = entry.id ? 'Minha agenda · ' + longDate(dateOf(entry.date)) + ', ' + entry.time + zoneNote(entry) : entry.note;
      return '<button class="notice" aria-haspopup="dialog" data-notice="' + i + '">' + icon(entry.id ? 'calendar' : entry.symbol) +
        '<span><strong>' + escapeText(entry.title) + '</strong><small>' + info + '</small></span>' + icon('right') + '</button>';
    }).join('');
    $$('.notice').forEach((button, i) => {
      button.addEventListener('click', () => edit(notices[i]));
    });
  }

  function render(focus = false) {
    const today = iso(new Date());
    const y = selected.getFullYear();
    const m = selected.getMonth();
    const offset = new Date(y, m, 1).getDay();
    const count = new Date(y, m + 1, 0).getDate();
    const marked = new Set(entries.map(e => e.date));
    $('#month').textContent = format(selected, { month: 'long', year: 'numeric' });
    $('#prev-month').disabled = y === 1900 && m === 0;
    $('#next-month').disabled = y === 9999 && m === 11;
    days.replaceChildren();
    for (let n = 1; n <= count; n++) {
      const date = new Date(y, m, n);
      const key = iso(date);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = n;
      button.dataset.day = key;
      button.setAttribute('aria-label', longDate(date) + (marked.has(key) ? ', com encontro' : ''));
      button.setAttribute('aria-pressed', String(key === iso(selected)));
      button.tabIndex = key === iso(selected) ? 0 : -1;
      if (key === today) button.setAttribute('aria-current', 'date');
      if (marked.has(key)) button.classList.add('marked');
      if (n === 1) button.style.gridColumnStart = offset + 1;
      days.append(button);
    }
    if (focus) $('button[aria-pressed=true]', days).focus({ preventScroll: true });
    $('#day-title').textContent = longDate(selected);
    const items = entries.filter(e => e.date === iso(selected)).sort(inOrder);
    sessions.innerHTML = items.map(e =>
      '<button aria-haspopup="dialog" data-id="' + e.id + '">' + icon('clock') + '<span>' + e.time + zoneNote(e) + ' · ' + escapeText(e.title) + '</span>' + icon('quill') + '</button>'
    ).join('') || '<p>Nenhum encontro na sua agenda para este dia.</p>';
    noticeBoard();
  }

  function changeMonth(n) {
    const last = new Date(selected.getFullYear(), selected.getMonth() + n + 1, 0);
    selected = new Date(last.getFullYear(), last.getMonth(), Math.min(selected.getDate(), last.getDate()));
    animateOnce(days, [{ opacity: .2 }, { opacity: 1 }], 320);
    render();
  }
  days.addEventListener('click', event => {
    if (!event.target.dataset.day) return;
    selected = dateOf(event.target.dataset.day);
    render(true);
  });
  days.addEventListener('keydown', event => {
    const deltas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!Object.hasOwn(deltas, event.key)) return;
    event.preventDefault();
    const next = dateOf(iso(selected));
    next.setDate(next.getDate() + deltas[event.key]);
    if (next.getFullYear() < 1900 || next.getFullYear() > 9999) return;
    selected = next;
    render(true);
  });
  $('#prev-month').onclick = () => changeMonth(-1);
  $('#next-month').onclick = () => changeMonth(1);
  $('#today').onclick = () => { selected = new Date(); render(true); };
  $('#add-event').onclick = () => edit({ date: iso(selected) });
  sessions.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (target) edit(entries.find(e => e.id === target.dataset.id));
  });

  function persist(next, message) {
    entries = next;
    const stored = save('agenda', entries);
    unsaved = !stored;
    modal.close();
    render();
    notify(stored ? message : 'Armazenamento indisponível. A mudança só vale nesta aba até recarregar.');
    return stored;
  }

  function exportCalendar(item, includeNotes) {
    const text = str => String(str).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
    const start = schedule(item).stamp;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bardo de Aluguel//Agenda pessoal//PT',
      'BEGIN:VEVENT', 'UID:' + item.id + '@bardo.local', 'DTSTAMP:' + stamp,
      'DTSTART:' + start, 'DURATION:PT' + item.hours + 'H', 'SUMMARY:' + text(item.title),
      ...(includeNotes && item.notes ? ['DESCRIPTION:' + text(item.notes)] : []),
      'END:VEVENT', 'END:VCALENDAR',
    ];
    const encoder = new TextEncoder();
    function fold(line) {
      let bytes = 0;
      let result = '';
      for (const ch of line) {
        const len = encoder.encode(ch).length;
        if (bytes + len > 75) { result += '\r\n '; bytes = 1; }
        result += ch;
        bytes += len;
      }
      return result;
    }
    download('mesa-' + item.date + '.ics', 'text/calendar;charset=utf-8', lines.map(fold).join('\r\n') + '\r\n');
  }

  function invitation(item, form, includeNotes) {
    const when = format(dateOf(item.date), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const length = item.hours + (item.hours === '1' ? ' hora' : ' horas');
    const adventure = adventures.find(a => a.title.toLowerCase() === item.title.toLowerCase());
    const url = adventure ? questAddress(adventure) : '';
    const dateLine = when + ', às ' + item.time + ' · ' + schedule(item).label;
    const notes = includeNotes ? item.notes.trim() : '';
    const message = ['Vamos jogar RPG?', item.title, dateLine, 'Duração de ' + length, notes, url].filter(Boolean).join('\n');
    const heading = $('#dialog-title');
    const previous = heading.textContent;
    const panel = document.createElement('div');
    panel.className = 'invitation';
    form.hidden = true;
    heading.textContent = 'Convite para a mesa';
    panel.innerHTML = `
      <div class="letter">
        <img src="assets/art/${adventure?.id || 'taverna'}-mini.webp" width="760" height="428" alt="">
        <div>
          ${icon('letter')}
          <p>Vamos jogar RPG?</p>
          <h3>${escapeText(item.title)}</h3>
          <p>${escapeText(dateLine)}</p>
          <p>Duração de ${length}</p>
          ${notes ? '<p class="invited-notes">' + escapeText(notes) + '</p>' : ''}
          ${url ? '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + icon('compass') + ' Ver a aventura</a>' : ''}
        </div>
      </div>
      <p class="privacy">${notes ? 'Este convite inclui as anotações acima.' : 'O convite mantém suas anotações em sigilo.'} Copie o texto para enviar ao grupo.</p>
      <div class="form-actions">
        <button class="btn wine" id="copy-invite">${icon('copy')}Copiar convite</button>
        <button class="text-link" id="back-invite">${icon('left')}Voltar ao encontro</button>
      </div>
      <p role="status" id="invite-status"></p>
      <label id="manual-copy" hidden>Selecione e copie o convite<textarea readonly rows="6"></textarea></label>`;
    form.after(panel);
    content.scrollTop = 0;
    $('#copy-invite').focus({ preventScroll: true });
    $('#back-invite').onclick = () => {
      heading.textContent = previous;
      panel.remove();
      form.hidden = false;
      $('#preview-invite').focus();
    };
    $('#copy-invite').onclick = async () => {
      const status = $('#invite-status', panel);
      try {
        await navigator.clipboard.writeText(message);
        status.textContent = 'Convite copiado.';
      } catch {
        const fallback = $('#manual-copy', panel);
        fallback.hidden = false;
        const field = $('textarea', fallback);
        field.value = message;
        field.focus();
        field.select();
      }
    };
  }

  function edit(entry = {}) {
    const id = entry.id || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    openDialog(`
      <h2 id="dialog-title">${entry.id ? 'Editar encontro' : 'Planejar encontro'}</h2>
      <form id="event-form">
        <div class="form-grid">
          <label class="wide">Nome da sessão
            <input name="title" required maxlength="80" value="${escapeText(entry.title || '')}" placeholder="Ex. O Cervo de Vidro" list="quest-names">
            <datalist id="quest-names">${adventures.map(a => '<option value="' + a.title + '"></option>').join('')}</datalist>
          </label>
          <label>Data<input required name="date" type="date" min="1900-01-01" max="9999-12-31" value="${entry.date || iso(new Date())}"></label>
          <label>Hora<input required name="time" type="time" aria-describedby="zone-hint" value="${entry.time || '19:00'}"></label>
          <label class="wide">Fuso do encontro<select name="timeZone" aria-describedby="zone-hint">${meetingClock.options(entry.timeZone)}</select></label>
          <p class="wide zone-hint" id="zone-hint" aria-live="polite"></p>
          <label class="wide">Duração em horas<input name="hours" type="number" min="1" max="24" step="1" required value="${escapeText(entry.hours || 3)}"></label>
          <label class="wide">Anotações<textarea name="notes" maxlength="800" rows="2" placeholder="Local, participantes e materiais"></textarea></label>
        </div>
        <label class="share-notes"><input type="checkbox" id="include-event-notes" autocomplete="off"><span>Incluir minhas anotações no convite e no .ics</span></label>
        <p class="privacy">Suas anotações são privadas por padrão. Salvar um encontro não reserva uma mesa.</p>
        <div class="form-actions">
          <button class="btn wine" type="submit">${icon('save')}Salvar encontro</button>
          <button class="text-link" type="button" id="preview-invite">${icon('letter')}Ver convite</button>
          <button class="text-link" type="button" id="export-event">${icon('download')}Baixar .ics</button>
          ${entry.id ? '<button type="button" class="text-link" id="delete-event">Excluir</button>' : ''}
        </div>
        <div id="confirm-delete" hidden>
          <p>Excluir este encontro da agenda?</p>
          <button type="button" class="text-link" id="keep">Manter</button>
          <button type="button" class="btn wine" id="remove">Confirmar exclusão</button>
        </div>
      </form>`);
    const form = $('#event-form');
    const title = form.elements.namedItem('title');
    const fields = form.elements;
    fields.notes.value = entry.notes || '';
    const share = privateNotesChoice(form);

    function timeHint() {
      const hint = $('#zone-hint');
      const zone = fields.timeZone.value;
      const when = meetingClock.resolve({ date: fields.date.value, time: fields.time.value, timeZone: zone });
      fields.time.setCustomValidity(fields.date.value && fields.time.value && when.error || '');
      if (!zone) {
        hint.textContent = 'A hora será a mesma em todos os calendários. Para uma mesa remota, escolha o fuso de quem organiza.';
      } else if (when.error) {
        hint.textContent = when.error;
      } else {
        const local = new Date(when.instant).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        hint.textContent = (when.repeated ? 'Hora repetida. Vale a primeira ocorrência. ' : '') +
          when.label + ' · No seu aparelho, ' + local + '. O .ics ajusta o horário de cada participante.';
      }
      hint.classList.toggle('invalid-time', Boolean(zone && when.error));
      return !when.error;
    }
    for (const field of [fields.timeZone, fields.date, fields.time]) {
      field.addEventListener('input', timeHint);
      field.addEventListener('change', timeHint);
    }
    timeHint();
    title.addEventListener('input', () => title.setCustomValidity(''));
    function values() {
      const item = Object.fromEntries(new FormData(form));
      item.title = item.title.trim();
      title.setCustomValidity(item.title ? '' : 'Digite o nome da sessão.');
      const validTime = timeHint();
      if (!form.reportValidity() || !validTime) return null;
      return { ...item, hours: String(Number(item.hours)), id };
    }
    form.onsubmit = event => {
      event.preventDefault();
      const item = values();
      if (!item) return;
      selected = dateOf(item.date);
      const stored = persist([...entries.filter(e => e.id !== id), item], 'Encontro salvo na sua agenda.');
      if (stored && !entry.id) celebrate();
    };
    $('#export-event').onclick = () => {
      const item = values();
      if (item) exportCalendar(item, share.checked);
    };
    $('#preview-invite').onclick = () => {
      const item = values();
      if (item) invitation(item, form, share.checked);
    };
    if (entry.id) {
      $('#delete-event').onclick = () => {
        $('#confirm-delete').hidden = false;
        $('.form-actions', form).hidden = true;
        $('#keep').focus();
      };
      $('#keep').onclick = () => {
        $('#confirm-delete').hidden = true;
        $('.form-actions', form).hidden = false;
        $('#delete-event').focus();
      };
      $('#remove').onclick = () => persist(entries.filter(e => e.id !== id), 'Encontro excluído.');
    }
  }

  function celebrate() {
    if (mobile.matches) {
      reveal($('#toast'), 180);
      return;
    }
    for (let i = 0; i < 10; i++) {
      const particle = document.createElement('i');
      particle.className = 'spark';
      const animation = animateOnce(particle, [
        { opacity: .9, transform: 'rotate(' + i * 36 + 'deg) translateY(12px)' },
        { opacity: 0, transform: 'rotate(' + i * 36 + 'deg) translateY(95px)' },
      ], 900);
      if (!animation) return;
      $('#toast').append(particle);
      animation.onfinish = () => particle.remove();
    }
  }
  function snapshot() {
    return { value: entries.map(item => ({ ...item })), dirty: unsaved };
  }
  function restore(value) {
    entries = value;
    unsaved = false;
    if (entries.length && !entries.some(e => e.date === iso(selected))) {
      const sorted = [...entries].sort(inOrder);
      const target = sorted.find(e => schedule(e).instant >= Date.now()) || sorted.at(-1);
      selected = dateOf(target.date);
    }
    render();
  }
  $('.agenda').insertAdjacentHTML('beforeend', backupButton());
  render();
  return { edit, snapshot, restore };
})();

const benefits = [
  ['Aprender jogando', 'Uma pergunta simples, como “o que você faz agora?”, basta para entrar na história.'],
  ['Voltar a reunir os amigos', 'Uma sessão dá ao grupo uma boa razão para reservar uma noite e sentar à mesma mesa.'],
  ['Experimentar outros papéis', 'Você escolhe se prefere investigar, conversar, guiar o grupo ou correr riscos.'],
  ['Dividir a criação', 'Uma ideia inesperada de outro jogador pode transformar o rumo de toda a aventura.'],
  ['Levar uma história para casa', 'Depois que os dados param, ainda sobra a lembrança de como vocês resolveram o impossível.'],
];
let firstVisit = true;
$('[data-panel="benefits"]').onclick = () => {
  openDialog(`<h2 id="dialog-title">Por que jogar?</h2>
    <ol class="benefits">${benefits.map(([title, body]) => `<li><div><strong>${title}</strong><p>${body}</p></div></li>`).join('')}</ol>
    <a class="btn wine" href="#biblioteca" data-chapter="guia">Aprender a jogar ${icon('book')}</a>`);
  if (firstVisit && !mobile.matches) $$('.benefits li').forEach((li, i) => reveal(li, 310, i * 60));
  firstVisit = false;
};

$('[data-panel="plans"]').onclick = () => {
  openDialog(`<h2 id="dialog-title">Planos de jogo</h2>
    <div class="plans">
      <p>Escolha um formato para conversar com o Bardo.</p>
      <section><h3>Sessão avulsa</h3><p>Uma aventura com começo e desfecho no mesmo encontro. Uma opção para experimentar o RPG ou reunir amigos em uma data especial.</p></section>
      <section><h3>Campanha mensal</h3><p>Uma história em capítulos. Combine a frequência das sessões, a duração e o tamanho do grupo antes de começar.</p></section>
      <p><strong>Valores e disponibilidade sob consulta.</strong> Confirme as condições atuais pelo Instagram.</p>
      ${contact}
    </div>`);
};
