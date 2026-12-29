'use strict';

// Formato portátil. Somente os dois blocos conhecidos atravessam a fronteira
// do arquivo. A cópia local de segurança tem seu próprio invólucro.
const backupData = (() => {
  const format = 'bardo-de-aluguel';
  const version = 2;
  const maxBytes = 4 * 1024 * 1024;
  const maxEvents = 2000;
  const keys = ['hero', 'agenda'];
  const has = (object, key) => Object.hasOwn(object, key);
  const fail = message => { throw new Error(message); };

  function shape(value, allowed, label) {
    if (value === null || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).some(key => !allowed.includes(key))) {
      fail(label + ' com formato ou campos desconhecidos.');
    }
  }
  function string(value, max, label, multi = false) {
    if (typeof value !== 'string' || value.length > max || (!multi && /[\r\n\t]/.test(value)) ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(value)) {
      fail('Campo “' + label + '” inválido ou ausente. Use até ' + max + ' caracteres.');
    }
    return value.replace(/\r\n?/g, '\n');
  }

  function hero(input, legacy, draft) {
    const { limits, fields, defaultHero } = library;
    shape(input, Object.keys(defaultHero), 'Ficha');
    const result = {};
    for (const [key, max] of Object.entries(limits)) {
      const optional = legacy && ['player', 'campaign', 'session', 'playedOn'].includes(key);
      const value = optional && !has(input, key) ? '' : input[key];
      result[key] = string(value, max, fields[key][0], ['skill', 'motive', 'items', 'notes'].includes(key));
    }
    if (!draft && !result.name.trim()) fail('A ficha precisa de um nome de personagem.');
    if (result.session && !/^\d{1,5}$/.test(result.session) && !draft) fail('O número da sessão deve ter até cinco algarismos.');
    if (result.playedOn && !calendarDate(result.playedOn)) fail('A data da sessão da ficha não existe.');
    result.ink = legacy && !has(input, 'ink') ? defaultHero.ink : input.ink;
    if (typeof result.ink !== 'string' || !has(folio.inks, result.ink)) fail('Cor de tinta da ficha desconhecida.');
    return result;
  }

  function agenda(input, legacy) {
    if (!Array.isArray(input) || input.length > maxEvents) fail('A agenda deve ser uma lista de até 2.000 encontros.');
    const ids = new Set();
    return input.map((item, i) => {
      const where = 'Encontro ' + (i + 1);
      shape(item, ['id', 'title', 'date', 'time', 'timeZone', 'hours', 'notes'], where);
      const { id, date, time } = item;
      if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(id) || ids.has(id)) {
        fail(where + ' com identificador inválido ou repetido.');
      }
      ids.add(id);
      const title = string(item.title, 80, where + ' · Nome');
      if (!title.trim()) fail(where + ' sem nome de sessão.');
      const hours = legacy && Number.isInteger(item.hours) ? String(item.hours) : item.hours;
      if (typeof hours !== 'string' || !/^(?:[1-9]|1\d|2[0-4])$/.test(hours)) {
        fail(where + ' precisa durar entre 1 e 24 horas inteiras.');
      }
      const notes = string(item.notes, 800, where + ' · Texto das anotações', true);
      const timeZone = legacy && !has(item, 'timeZone') ? '' : item.timeZone;
      const when = meetingClock.resolve({ date, time, timeZone });
      if (when.error) fail(where + '. ' + when.error);
      return { id, title, date, time, timeZone, hours, notes };
    });
  }

  function decode(input, draft = false) {
    shape(input, ['format', 'version', 'exportedAt', 'includesNotes', ...keys], 'Arquivo');
    if (input.format !== format) fail('Escolha um backup JSON do Bardo de Aluguel.');
    if (![1, version].includes(input.version)) fail('Versão incompatível. São aceitos backups das versões 1 e 2.');
    const legacy = input.version === 1;
    if (!legacy || has(input, 'exportedAt')) {
      const stamp = input.exportedAt;
      if (typeof stamp !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(stamp) ||
          !Number.isFinite(Date.parse(stamp)) || new Date(stamp).toISOString() !== stamp) {
        fail('A data de criação do arquivo é inválida.');
      }
    }
    const includesNotes = legacy && !has(input, 'includesNotes') ? true : input.includesNotes;
    if (typeof includesNotes !== 'boolean') fail('A indicação de anotações privadas é inválida.');
    if (!keys.some(key => has(input, key))) fail('O arquivo não contém ficha nem agenda.');
    const clean = { format, version: input.version, exportedAt: input.exportedAt, includesNotes };
    if (has(input, 'hero')) clean.hero = hero(input.hero, legacy, draft);
    if (has(input, 'agenda')) clean.agenda = agenda(input.agenda, legacy);
    if (!includesNotes && (clean.hero?.notes || clean.agenda?.some(item => item.notes))) {
      fail('O arquivo declara que não inclui anotações, mas contém texto privado.');
    }
    return clean;
  }

  function create(data, includesNotes, draft = false) {
    const trimNotes = item => ({ ...item, notes: includesNotes ? item.notes : '' });
    const output = { format, version, exportedAt: new Date().toISOString(), includesNotes };
    if (has(data, 'hero')) output.hero = trimNotes(data.hero);
    if (has(data, 'agenda')) output.agenda = data.agenda.map(trimNotes);
    return decode(output, draft);
  }
  async function fromFile(file) {
    if (!file || file.size === 0) fail('O arquivo está vazio. Escolha um backup JSON.');
    if (file.size > maxBytes) fail('O arquivo excede o limite de 4 MB.');
    let json;
    try {
      const source = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      json = JSON.parse(source);
    } catch {
      fail('Não foi possível ler o JSON. Escolha um arquivo completo em UTF-8.');
    }
    return decode(json);
  }
  function meaningful(character) {
    return Object.keys(library.defaultHero).some(key => character[key] !== library.defaultHero[key]);
  }
  function current() {
    return { hero: library.snapshot(), agenda: planner.snapshot() };
  }

  // A cópia anterior e as alterações que só existiam na aba ficam separadas.
  function safety(before, active) {
    const saved = {}, drafts = {};
    if (has(before, 'hero')) {
      const old = JSON.parse(before.hero);
      if (old && meaningful({ ...library.defaultHero, ...old })) {
        saved.hero = hero({ ...library.defaultHero, ...old }, true, true);
      }
      if (active.hero.dirty && meaningful(active.hero.value)) drafts.hero = active.hero.value;
    }
    if (has(before, 'agenda')) {
      const old = JSON.parse(before.agenda);
      if (old?.length) saved.agenda = agenda(old, true);
      if (active.agenda.dirty && (old?.length || active.agenda.value.length)) drafts.agenda = active.agenda.value;
    }
    if (!Object.keys(saved).length && !Object.keys(drafts).length) return null;
    return {
      saved: Object.keys(saved).length ? create(saved, true, true) : null,
      drafts: Object.keys(drafts).length ? create(drafts, true, true) : null,
    };
  }
  return { current, meaningful, create, decode, fromFile, safety, maxBytes };
})();

// Um único diálogo atende o grimório e a agenda. Nenhuma mudança é aplicada
// durante a leitura do arquivo ou ao navegar pela prévia.
(() => {
  const { current, meaningful } = backupData;
  const plural = n => n + (n === 1 ? ' encontro' : ' encontros');
  const date = iso => iso.split('-').reverse().join('/');
  const time = iso => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const check = (key, title, note = '') => `
    <label class="backup-choice">
      <input type="checkbox" data-part="${key}" checked>
      <span>${escapeText(title)}${note ? '<small>' + escapeText(note) + '</small>' : ''}</span>
    </label>`;

  function heroPreview(value) {
    const fields = Object.entries(library.fields).filter(([key]) => key !== 'notes' && value[key]);
    return `<details class="backup-more">
      <summary>Conferir ficha</summary>
      <dl>${fields.map(([key, [label]]) => `<div><dt>${label}</dt><dd>${escapeText(key === 'playedOn' ? date(value[key]) : value[key])}</dd></div>`).join('')}
        <div><dt>Cor da tinta</dt><dd>${folio.inks[value.ink][0]}</dd></div>
      </dl>${privateText(value.notes)}
    </details>`;
  }
  function privateText(notes) {
    return notes ? '<details class="backup-private"><summary>Ver anotações privadas</summary><p>' +
      escapeText(notes) + '</p></details>' : '';
  }
  function eventPreview(root, items) {
    const take = 4;
    let page = 0;
    const area = $('.backup-events', root);
    if (!area || !items.length) return;
    area.innerHTML = '<ol></ol>' + (items.length > take ? `
      <div class="backup-pager">
        <button aria-label="Encontros anteriores">${icon('left')}</button>
        <span role="status"></span>
        <button aria-label="Próximos encontros">${icon('right')}</button>
      </div>` : '');
    const [prev, next] = $$('button', area);
    function draw() {
      const first = page * take;
      const rows = items.slice(first, first + take);
      $('ol', area).innerHTML = rows.map(item => `
        <li><strong>${escapeText(item.title)}</strong>
        <small>${date(item.date)} · ${item.time} · ${item.hours} h · ${escapeText(meetingClock.resolve(item).label)}</small>
        ${privateText(item.notes)}</li>`).join('');
      if (prev) {
        prev.disabled = !page;
        next.disabled = first + take >= items.length;
        $('.backup-pager span', area).textContent = (first + 1) + ' a ' + (first + rows.length) + ' de ' + items.length;
      }
    }
    if (prev) {
      prev.onclick = () => { page--; draw(); if (prev.disabled) next.focus(); };
      next.onclick = () => { page++; draw(); if (next.disabled) prev.focus(); };
    }
    draw();
  }

  function start(opener) {
    const active = current();
    const hasHero = meaningful(active.hero.value);
    const hasAgenda = active.agenda.value.length > 0;
    const storedHero = { ...library.defaultHero, ...records.original('hero') };
    const storedCount = records.original('agenda')?.length || 0;
    const origin = opener.closest('#leaf') ? '#leaf' : '.agenda';
    openDialog('<div id="backup-panel"></div>');
    const panel = $('#backup-panel');
    let previous = read('safety', null);
    modal.addEventListener('close', () => {
      // Ao refazer a ficha, o botão original sai do DOM. Em alguns navegadores
      // o foco ainda está dentro do diálogo quando o evento close é disparado.
      const focus = document.activeElement;
      if (!modal.open && (focus === document.body || modal.contains(focus))) {
        const target = opener.isConnected ? opener : $(origin + ' [data-backup]');
        target?.focus();
      }
    }, { once: true });
    const choose = () => $$('[data-part]:checked', panel).map(el => el.dataset.part);
    const button = id => $('#' + id, panel);

    function screen(title, body) {
      panel.innerHTML = `
        <h2 id="dialog-title" tabindex="-1">${title}</h2>
        <div class="register-rule" aria-hidden="true">${icon('book')}</div>
        ${body}
        <p role="alert" class="backup-error"></p>
        <p role="status" class="backup-message"></p>`;
      content.scrollTop = 0;
      $('#dialog-title', panel).focus({ preventScroll: true });
    }
    function status(message = '', error = false) {
      const alert = $('.backup-error', panel);
      alert.textContent = error ? message : '';
      $('.backup-message', panel).textContent = error ? '' : message;
      if (message) (error ? alert : $('.backup-message', panel)).scrollIntoView({ block: 'nearest' });
    }
    function close() { modal.close(); }

    function home() {
      const copies = [['saved', 'Dados salvos'], ['drafts', 'Rascunho da aba']].filter(([key]) => previous?.[key]);
      screen('Backup da mesa', `
        ${hasHero || hasAgenda ? `<fieldset class="backup-group">
          <legend>Salvar uma cópia</legend>
          ${hasHero ? check('hero', 'Ficha de ' + (String(active.hero.value.name).trim() || 'personagem'), active.hero.dirty ? 'Inclui alterações ainda não salvas' : '') : ''}
          ${hasAgenda ? check('agenda', 'Agenda · ' + plural(active.agenda.value.length), active.agenda.dirty ? 'Inclui alterações desta aba' : '') : ''}
          <label class="backup-choice backup-notes" hidden>
            <input type="checkbox" id="include-backup-notes" autocomplete="off"><span>Incluir anotações privadas</span>
          </label>
          <p id="backup-privacy" class="privacy"></p>
          <button class="btn wine" id="export-json">${icon('download')}Baixar JSON</button>
        </fieldset>` : '<p class="empty-backup">Ainda não há uma ficha ou um encontro para exportar. Você pode restaurar uma cópia neste aparelho.</p>'}
        <div class="restore-group">
          <h3>Restaurar dados</h3>
          <p>Confira o conteúdo antes de substituir qualquer dado. O arquivo fica no seu aparelho.</p>
          <input hidden type="file" accept=".json,application/json" id="backup-file">
          <button class="restore-file" id="import-json">${icon('book')}Escolher arquivo JSON</button>
        </div>
        ${copies.length ? `<section class="recovery">
          <h3>Última cópia de segurança</h3>
          ${copies.map(([key, label]) => `<button class="text-link" data-recover="${key}">${icon('left')} ${label} · ${escapeText(time(previous[key].exportedAt))}</button>`).join('')}
          <button class="text-link forget-copy" id="forget-copy">Apagar cópia de segurança</button>
        </section>` : ''}`);

      if (button('export-json')) {
        const opt = button('include-backup-notes');
        const settings = () => {
          const part = choose();
          const containsNotes = part.some(key => key === 'hero' ? String(active.hero.value.notes).trim() :
            active.agenda.value.some(e => String(e.notes).trim()));
          opt.closest('label').hidden = !containsNotes;
          if (!containsNotes) opt.checked = false;
          button('backup-privacy').textContent = !part.length ? 'Selecione a ficha ou a agenda para exportar.' :
            opt.checked ? 'A cópia terá suas anotações privadas. Guarde o arquivo em um lugar seguro.' :
            containsNotes ? 'As anotações ficarão de fora. Marque a opção para ter uma cópia completa.' :
            'Abra este JSON em outro aparelho para recuperar seus dados.';
          button('export-json').disabled = !part.length;
          status();
        };
        $('.backup-group', panel).onchange = e => {
          if (e.target !== opt) opt.checked = false;
          settings();
        };
        settings();
        button('export-json').onclick = () => {
          try {
            const data = Object.fromEntries(choose().map(key => [key, active[key].value]));
            const doc = backupData.create(data, opt.checked);
            const text = JSON.stringify(doc, null, 2);
            if (new Blob([text]).size > backupData.maxBytes) throw new Error('A cópia excede 4 MB. Exporte a ficha e a agenda separadamente.');
            download('bardo-' + (choose().length === 2 ? 'mesa' : data.hero ? 'ficha' : 'agenda') +
              '-' + doc.exportedAt.slice(0, 10) + '.json', 'application/json;charset=utf-8', text);
            status('Cópia JSON gerada ' + (opt.checked ? 'com' : 'sem') + ' anotações privadas.');
          } catch (e) { status(e.message, true); }
        };
      }
      if (button('forget-copy')) button('forget-copy').onclick = () => {
        screen('Apagar a cópia de segurança?', `
          <p>Esta ação apaga os dados anteriores e rascunhos guardados na última restauração. A ficha atual, a agenda e os arquivos baixados continuam disponíveis.</p>
          <div class="form-actions">
            <button class="btn wine" id="keep-copy">Manter cópia</button>
            <button class="text-link" id="delete-copy">Confirmar exclusão</button>
          </div>`);
        button('keep-copy').onclick = home;
        button('delete-copy').onclick = () => {
          if (!records.forgetSafety()) {
            status('Não foi possível excluir a cópia. Confira as permissões ou reabra esta janela.', true);
            return;
          }
          previous = null;
          home();
          status('Cópia de segurança apagada.');
        };
      };
      const input = button('backup-file');
      button('import-json').onclick = () => input.click();
      input.onchange = async () => {
        const file = input.files[0];
        if (!file) return;
        input.value = '';
        button('import-json').disabled = true;
        status('Conferindo o arquivo…');
        const activePanel = () => modal.open && panel.isConnected && panel.contains(input);
        try {
          const doc = await backupData.fromFile(file);
          if (activePanel()) preview(doc, file.name);
        } catch (e) {
          if (activePanel()) status(e.message + ' Nada foi alterado.', true);
        } finally {
          if (activePanel()) button('import-json').disabled = false;
        }
      };
      for (const link of $$('[data-recover]', panel)) {
        link.onclick = () => {
          try { preview(backupData.decode(previous[link.dataset.recover], true), 'Cópia de segurança local'); }
          catch (e) { status(e.message + ' A cópia local não foi aplicada.', true); }
        };
      }
    }

    function preview(doc, source) {
      screen('Conferir restauração', `
        <p class="backup-origin">${escapeText(source)} · Versão ${doc.version}${doc.exportedAt ? ' · ' + time(doc.exportedAt) : ''}</p>
        ${doc.version === 1 ? '<p class="privacy">Cópia antiga. Campos ausentes usam os valores originais do grimório e os encontros sem fuso mantêm a hora local.</p>' : ''}
        <fieldset class="backup-group">
          <legend>Escolha o que restaurar</legend>
          ${doc.hero ? check('hero', 'Ficha de ' + (doc.hero.name.trim() || 'personagem'),
            [doc.hero.trade, doc.hero.campaign].filter(Boolean).join(' · ')) + heroPreview(doc.hero) : ''}
          ${doc.agenda ? check('agenda', 'Agenda · ' + plural(doc.agenda.length)) + '<div class="backup-events"></div>' : ''}
        </fieldset>
        <div class="backup-impact" aria-live="polite"></div>
        <label class="backup-choice confirm-replace">
          <input type="checkbox" id="allow-replace" autocomplete="off">
          <span>Confirmo a substituição dos dados indicados acima.</span>
        </label>
        <div class="form-actions">
          <button id="restore-json" class="btn wine">${icon('save')}Restaurar seleção</button>
          <button id="cancel-restore" class="text-link">Cancelar</button>
        </div>
        <button id="change-file" class="text-link">${icon('left')}Voltar aos arquivos</button>`);
      eventPreview(panel, doc.agenda);
      const allow = button('allow-replace');
      const apply = button('restore-json');
      function update() {
        const selected = choose();
        const list = [];
        if (selected.includes('hero')) {
          if (meaningful(storedHero)) list.push('A ficha salva de ' + (String(storedHero.name).trim() || 'personagem'));
          if (active.hero.dirty && hasHero) list.push('O rascunho de ' + (String(active.hero.value.name).trim() || 'personagem'));
        }
        if (selected.includes('agenda') && (hasAgenda || storedCount)) {
          list.push('Toda a agenda atual (' + plural(storedCount) + ')' + (active.agenda.dirty ? ' e as alterações desta aba' : ''));
        }
        const replace = list.length > 0;
        allow.closest('label').hidden = !replace;
        apply.disabled = !selected.length || (replace && !allow.checked);
        const impact = $('.backup-impact', panel);
        impact.classList.toggle('will-replace', replace);
        impact.innerHTML = !selected.length ? 'Selecione o que deseja restaurar.' :
          (replace ? '<strong>O que será substituído</strong><ul>' + list.map(t => '<li>' + escapeText(t) + '</li>').join('') +
            '</ul><p>A versão atual, incluindo anotações privadas, ficará neste navegador no lugar da última cópia de segurança.</p>' :
            '<p>A seleção será salva neste navegador. Os demais dados ficarão intactos.</p>') +
          (!doc.includesNotes ? '<p>Esta cópia não contém anotações. Os campos de notas da seleção ficarão vazios.</p>' : '');
        status();
      }
      $('.backup-group', panel).onchange = () => { allow.checked = false; update(); };
      allow.onchange = update;
      button('cancel-restore').onclick = close;
      button('change-file').onclick = home;
      update();
      apply.onclick = () => {
        update();
        if (apply.disabled) return;
        const next = Object.fromEntries(choose().map(key => [key, doc[key]]));
        let safety;
        const problem = records.restore(next, before => {
          safety = backupData.safety(before, active);
          return safety;
        });
        if (problem) {
          allow.checked = false;
          update();
          status(problem, true);
          return;
        }
        if (next.hero) library.restore(next.hero);
        if (next.agenda) planner.restore(next.agenda);
        const names = [next.hero && ('a ficha de ' + (next.hero.name.trim() || 'personagem')),
          next.agenda && ('a agenda com ' + plural(next.agenda.length))].filter(Boolean);
        screen('Dados restaurados', `
          <p>Você recuperou ${escapeText(names.join(' e '))} neste navegador.</p>
          ${safety ? '<p class="privacy">Para recuperar os dados anteriores, abra Backup e restauração e escolha a última cópia de segurança.</p>' : ''}
          <div class="form-actions"><button class="btn wine" id="finish-restore">Concluir</button></div>`);
        button('finish-restore').onclick = close;
        status('Restauração concluída.');
      };
    }
    home();
  }
  document.addEventListener('click', event => {
    const opener = event.target.closest('[data-backup]');
    if (opener) start(opener);
  });
})();
