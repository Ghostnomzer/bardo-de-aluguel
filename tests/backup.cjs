'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const hero = {
  name: 'Lia <da mata>', trade: 'Vigia', player: 'Íris', campaign: 'A Coroa de Sal',
  skill: '\nMapas\nRastros', motive: 'Seguir o rio', items: 'Lanterna e corda', session: '02',
  playedOn: '2032-02-29', notes: 'Carta particular da vigia.', ink: 'musgo',
};
const entry = {
  id: 'mesa-um', title: 'Sal & mar', date: '2032-02-29', time: '22:45', hours: '3',
  timeZone: 'America/Sao_Paulo', notes: 'Local secreto, sala 2.',
};
const agenda = [entry, { ...entry, id: 'mesa-dois', title: 'O Cervo de Vidro', timeZone: 'Europe/Lisbon', notes: '' }];
const meta = { format: 'bardo-de-aluguel', version: 2, exportedAt: '2031-08-02T12:15:03.000Z', includesNotes: true };
const backup = { ...meta, hero, agenda };
const file = input => ({
  name: 'cópia-ç.json', mimeType: 'application/json',
  buffer: Buffer.from(typeof input === 'string' ? input : JSON.stringify(input)),
});
const memory = page => page.evaluate(() => Object.fromEntries(
  ['hero', 'agenda', 'safety', 'restoring'].map(k => [k, localStorage.getItem('bardo.' + k)])));
const small = { reducedMotion: 'reduce' };

async function seed(page) {
  await page.evaluate(data => {
    localStorage.setItem('bardo.hero', JSON.stringify(data.hero));
    localStorage.setItem('bardo.agenda', JSON.stringify(data.agenda));
  }, backup);
  await page.reload();
}
async function preview(page, data) {
  await page.setInputFiles('#backup-file', file(data));
  await page.waitForSelector('#restore-json');
}
async function confirm(page) {
  if (await page.locator('#allow-replace').isVisible()) await page.check('#allow-replace');
  await page.click('#restore-json');
  await page.click('#finish-restore');
}

module.exports = function register({ open, scan, download }) {
  test('backup JSON no celular preserva a ficha, a agenda, os fusos e a privacidade', async t => {
    const page = await open(t, '#ficha', 320, small);
    await seed(page);
    await page.click('#leaf [data-backup]');
    await scan(page);
    const plain = JSON.parse(await download(page, '#export-json'));
    assert.equal(plain.includesNotes, false);
    assert.equal(plain.hero.notes, '');
    assert(plain.agenda.every(e => e.notes === ''));
    assert(!JSON.stringify(plain).includes('particular'));
    await page.check('#include-backup-notes');
    const full = JSON.parse(await download(page, '#export-json'));
    assert.equal(full.format, meta.format);
    assert.equal(full.version, 2);
    assert.equal(full.includesNotes, true);
    assert.deepEqual(full.hero, hero);
    assert.deepEqual(full.agenda, agenda);
    await page.uncheck('[data-part=hero]');
    assert(!await page.isChecked('#include-backup-notes'));
    const onlyEvents = JSON.parse(await download(page, '#export-json'));
    assert(!Object.hasOwn(onlyEvents, 'hero'));
    await page.evaluate(() => {
      localStorage.removeItem('bardo.hero');
      localStorage.removeItem('bardo.agenda');
    });
    await page.reload();
    await page.click('.agenda [data-backup]');
    await preview(page, full);
    assert.equal((await memory(page)).hero, null);
    assert.equal(await page.locator('#allow-replace').isVisible(), false);
    assert.equal(await page.locator('.backup-private p').last().isVisible(), false);
    await page.click('.backup-more summary');
    assert((await page.innerText('.backup-more')).includes('Íris'));
    await scan(page);
    assert(await page.evaluate(() => ['#modal', '#modal-content', '#backup-panel'].every(selector => {
      const el = document.querySelector(selector);
      return el.scrollWidth <= el.clientWidth + 1;
    })));
    await confirm(page);
    const restored = await memory(page);
    assert.equal(restored.restoring, null);
    assert.deepEqual(JSON.parse(restored.hero), hero);
    assert.deepEqual(JSON.parse(restored.agenda), agenda);
    assert.equal(await page.inputValue('#character [name=name]'), hero.name);
    assert.equal(await page.locator('#sessions button').count(), 2);
    await page.reload();
    assert.equal(await page.inputValue('#character [name=skill]'), hero.skill);
    await page.click('#leaf [data-backup]');
    await page.check('#include-backup-notes');
    const roundtrip = JSON.parse(await download(page, '#export-json'));
    assert.deepEqual(roundtrip.hero, full.hero);
    assert.deepEqual(roundtrip.agenda, full.agenda);
  });

  test('backup JSON exige confirmação, permite cancelar e separa cópia salva e rascunho', async t => {
    const page = await open(t, '#ficha', 1180, small);
    await seed(page);
    const before = await memory(page);
    await page.fill('#character [name=name]', 'Lia, rascunho');
    const revised = { ...backup, hero: { ...hero, name: 'Nilo' }, agenda: [] };
    await page.click('#leaf [data-backup]');
    await preview(page, revised);
    assert.match(await page.innerText('.backup-impact'), /rascunho/);
    assert(await page.isDisabled('#restore-json'));
    await page.check('#allow-replace');
    await page.uncheck('[data-part=agenda]');
    assert(await page.isDisabled('#restore-json'));
    await page.click('#cancel-restore');
    assert.deepEqual(await memory(page), before);
    assert.equal(await page.inputValue('#character [name=name]'), 'Lia, rascunho');
    await page.click('#leaf [data-backup]');
    await preview(page, revised);
    await page.uncheck('[data-part=agenda]');
    await confirm(page);
    assert.equal(await page.inputValue('#character [name=name]'), 'Nilo');
    const changed = await memory(page);
    assert.equal(changed.agenda, before.agenda);
    assert.deepEqual(JSON.parse(changed.safety).saved.hero, hero);
    assert.equal(JSON.parse(changed.safety).drafts.hero.name, 'Lia, rascunho');
    await page.reload();
    await page.click('#leaf [data-backup]');
    await page.click('[data-recover=saved]');
    await page.waitForSelector('#restore-json');
    assert(await page.isDisabled('#restore-json'));
    await confirm(page);
    assert.deepEqual(JSON.parse((await memory(page)).hero), hero);
    assert.equal(await page.inputValue('#character [name=name]'), hero.name);
  });

  test('backup JSON migra v1, preserva a ficha na troca de agenda e aceita lista vazia expressa', async t => {
    const page = await open(t, '#eventos', 390, small);
    const { name, trade, skill, motive, items, notes } = hero;
    const legacy = {
      format: meta.format, version: 1, hero: { name, trade, skill, motive, items, notes },
      agenda: [{ id: 'antigo', title: 'Aventura de ontem', date: '2031-06-20', time: '18:00', hours: 2, notes: '' }],
    };
    await page.click('.agenda [data-backup]');
    await preview(page, legacy);
    assert.match(await page.innerText('#backup-panel'), /Cópia antiga/);
    await confirm(page);
    const old = await memory(page);
    assert.equal(JSON.parse(old.hero).ink, 'vinho');
    assert.equal(JSON.parse(old.hero).player, '');
    assert.equal(JSON.parse(old.agenda)[0].timeZone, '');
    assert.equal(JSON.parse(old.agenda)[0].hours, '2');
    await page.click('.agenda [data-backup]');
    await preview(page, { ...meta, agenda: [] });
    assert(await page.isDisabled('#restore-json'));
    await confirm(page);
    const after = await memory(page);
    assert.equal(after.hero, old.hero);
    assert.deepEqual(JSON.parse(after.agenda), []);
    assert.deepEqual(JSON.parse(after.safety).saved.agenda, JSON.parse(old.agenda));
    assert.equal(await page.locator('#sessions button').count(), 0);
    await page.reload();
    await page.click('.agenda [data-backup]');
    await page.click('[data-recover=saved]');
    await confirm(page);
    assert.match(await page.innerText('#sessions'), /Aventura de ontem/);
  });

  test('backup JSON recusa estrutura, versão, dados e datas inválidos antes de escrever', async t => {
    const page = await open(t, '#eventos', 390, small);
    await seed(page);
    const before = await memory(page);
    await page.click('.agenda [data-backup]');
    const invalid = [
      '{', '', '[]', JSON.stringify({ ...meta, version: 0 }), JSON.stringify({ ...backup, version: 42 }),
      JSON.stringify({ ...backup, agenda: [entry, { ...entry, id: 'outro', date: '2031-02-29' }] }),
      JSON.stringify({ ...backup, agenda: [entry, entry] }),
      JSON.stringify({ ...backup, includesNotes: false }),
      JSON.stringify({ ...backup, hero: { ...hero, name: '   ' } }),
      '{"format":"bardo-de-aluguel","version":1,"__proto__":{"bad":true},"agenda":[]}',
    ];
    for (const source of invalid) {
      await page.setInputFiles('#backup-file', file(source));
      await page.waitForFunction(() => document.querySelector('.backup-error')?.textContent.includes('Nada foi alterado'));
      assert.equal(await page.locator('#restore-json').count(), 0);
      assert.deepEqual(await memory(page), before);
    }
    const bad = await page.evaluate(async valid => {
      const badFiles = [{ ...valid, format: 'outro' }, { ...valid, exportedAt: '2025-02-29T00:00:00.000Z' },
        { ...valid, includesNotes: 1 }, { ...valid, hero: { ...valid.hero, session: '8a' } }, { ...valid, agenda: null }, { ...valid, hero: {} }];
      for (const [key, value] of Object.entries(valid.hero)) {
        badFiles.push({ ...valid, hero: { ...valid.hero, [key]: {} } });
        badFiles.push({ ...valid, hero: { ...valid.hero, [key]: value + 'z'.repeat(3100) } });
      }
      for (const change of [
        { time: '24:00' }, { timeZone: 'Mars/Olympus' }, { title: 'x\rATTENDEE:xxx' },
        { date: '1999-02-29' }, { date: '1899-01-01' }, { hours: '1.5' }, { hours: '25' },
        { id: '<a>' }, { id: '' }, { notes: 'x'.repeat(801) }, { created: 42 }, { title: '  ' },
        { timeZone: null }, { date: '2025-03-09', time: '02:15', timeZone: 'America/New_York' },
      ]) badFiles.push({ ...valid, agenda: [{ ...valid.agenda[0], ...change }] });
      let accepted = 0;
      for (const candidate of badFiles) {
        try { backupData.decode(candidate); accepted++; } catch {}
      }
      for (const bytes of [new Uint8Array([0xff,0x7b]), new Uint8Array(4 * 1024 * 1024 + 1)]) {
        try { await backupData.fromFile(new File([bytes], 'inválido.json')); accepted++; } catch {}
      }
      return accepted;
    }, backup);
    assert.equal(bad, 0);
    await preview(page, { ...backup, hero: { ...hero, name: '<img src=x onerror=alert(0)>' } });
    assert.equal(await page.locator('#backup-panel img').count(), 0);
    assert.deepEqual(await memory(page), before);
    await page.keyboard.press('Escape');
    assert.deepEqual(await memory(page), before);
  });

  test('backup JSON conserva os dois registros e a cópia anterior se faltar espaço', async t => {
    const page = await open(t, '#ficha', 390, small);
    await seed(page);
    await page.evaluate(() => {
      localStorage.setItem('bardo.safety', JSON.stringify({ saved: null, drafts: null }));
      const write = Storage.prototype.setItem;
      window.writes = [];
      Storage.prototype.setItem = function (key, value) {
        window.writes.push(key);
        if (key === window.deny) throw new DOMException('Sem espaço', 'QuotaExceededError');
        return write.call(this, key, value);
      };
    });
    const before = await memory(page);
    await page.click('#leaf [data-backup]');
    await preview(page, { ...backup, hero: { ...hero, name: 'Nilo' }, agenda: [] });
    for (const key of ['restoring', 'safety', 'hero', 'agenda']) {
      await page.evaluate(key => { window.deny = 'bardo.' + key; window.writes = []; }, key);
      await page.check('#allow-replace');
      await page.click('#restore-json');
      assert.match(await page.innerText('.backup-error'), /anteriores foram mantidos/);
      assert.deepEqual(await memory(page), before, key);
      assert.equal(await page.inputValue('#character [name=name]'), hero.name);
      assert(await page.isDisabled('#restore-json'));
      if (key === 'agenda') assert.deepEqual((await page.evaluate(() => window.writes)).slice(0, 4),
        ['bardo.restoring','bardo.safety','bardo.hero','bardo.agenda']);
    }
    await page.reload();
    assert.deepEqual(await memory(page), before);
  });

  test('backup JSON recupera interrupção e evita sobrescrever edição de outra aba', async t => {
    const page = await open(t, '#ficha', 800, small);
    await seed(page);
    const before = await memory(page);
    await page.evaluate(old => {
      localStorage.setItem('bardo.restoring', JSON.stringify({ hero: old.hero, agenda: old.agenda, safety: null }));
      localStorage.setItem('bardo.hero', '{"name":"Gravação parcial"}');
      localStorage.setItem('bardo.agenda', '[]');
    }, before);
    await page.reload();
    assert.deepEqual(await memory(page), before);
    assert.equal(await page.inputValue('#character [name=name]'), hero.name);
    await page.click('#leaf [data-backup]');
    await preview(page, { ...backup, agenda: [] });
    await page.evaluate(item => localStorage.setItem('bardo.agenda', JSON.stringify([item])), entry);
    const concurrent = await memory(page);
    await page.check('#allow-replace');
    await page.click('#restore-json');
    assert.match(await page.innerText('.backup-error'), /outra aba/);
    assert.deepEqual(await memory(page), concurrent);
  });

  test('backup JSON pagina a prévia, recupera notas e apaga só a cópia com confirmação', async t => {
    const page = await open(t, '#eventos', 360, small);
    await seed(page);
    const meetings = Array.from({ length: 6 }, (_, i) => ({
      ...entry, id: 'linha-' + i, title: 'Encontro ' + (i + 1), notes: '\nSegredo\n' + i,
    }));
    await page.click('.agenda [data-backup]');
    await preview(page, { ...meta, agenda: meetings });
    assert.equal(await page.locator('.backup-events li').count(), 4);
    await page.click('.backup-pager button:last-child');
    assert.equal(await page.locator('.backup-events li').count(), 2);
    assert.match(await page.innerText('.backup-events'), /Encontro 6/);
    await confirm(page);
    const after = await memory(page);
    assert.deepEqual(JSON.parse(after.agenda), meetings);
    await page.click('#sessions button:first-child');
    assert.equal(await page.inputValue('#event-form [name=notes]'), meetings[0].notes);
    await page.keyboard.press('Escape');
    await page.click('.agenda [data-backup]');
    await page.click('#forget-copy');
    await page.click('#keep-copy');
    assert.deepEqual(await memory(page), after);
    await page.click('#forget-copy');
    await page.click('#delete-copy');
    assert.deepEqual(await memory(page), { ...after, safety: null });
    assert.equal(await page.locator('[data-recover]').count(), 0);
  });

  test('backup JSON suporta bloqueio do armazenamento durante a reversão e recupera ao recarregar', async t => {
    const page = await open(t, '#ficha', 880, small);
    await seed(page);
    const before = await memory(page);
    await page.click('#leaf [data-backup]');
    await preview(page, { ...backup, hero: { ...hero, name: 'Outro personagem' }, agenda: [] });
    await page.evaluate(() => {
      const set = Storage.prototype.setItem;
      let unavailable = false;
      Storage.prototype.setItem = function (key, data) {
        unavailable ||= key === 'bardo.agenda';
        if (unavailable) throw new DOMException('Indisponível', 'SecurityError');
        set.call(this, key, data);
      };
    });
    await page.check('#allow-replace');
    await page.click('#restore-json');
    assert.match(await page.innerText('.backup-error'), /recuperação/);
    assert.equal(await page.inputValue('#character [name=name]'), hero.name);
    assert.equal(JSON.parse((await memory(page)).restoring).hero, before.hero);
    await page.reload();
    assert.deepEqual(await memory(page), before);
    assert.equal(await page.inputValue('#character [name=name]'), hero.name);
  });

  test('backup JSON protege o rascunho sem nome e devolve o foco pelo teclado', async t => {
    const page = await open(t, '#ficha', 320, small);
    await page.fill('#character [name=notes]', 'Pista a investigar');
    await page.focus('#leaf [data-backup]');
    await page.keyboard.press('Enter');
    await page.click('#export-json');
    assert.match(await page.innerText('.backup-error'), /nome de personagem/);
    await preview(page, { ...meta, hero: { ...hero, notes: '' }, includesNotes: false });
    assert.match(await page.innerText('.backup-impact'), /ficarão vazios/);
    assert(await page.isDisabled('#restore-json'));
    await confirm(page);
    await page.waitForFunction(() => document.activeElement.matches('#leaf [data-backup]'));
    const safety = JSON.parse((await memory(page)).safety);
    assert.equal(safety.saved, null);
    assert.equal(safety.drafts.hero.notes, 'Pista a investigar');
    await page.reload();
    await page.click('#leaf [data-backup]');
    await page.click('[data-recover=drafts]');
    await page.waitForSelector('#restore-json');
    await confirm(page);
    assert.equal(await page.inputValue('#character [name=name]'), '');
    assert.equal(await page.inputValue('#character [name=notes]'), 'Pista a investigar');
    assert(!await page.isChecked('#include-hero-notes'));
    assert.equal(JSON.parse((await memory(page)).safety).saved.hero.name, hero.name);
  });

  test('backup JSON bloqueia substituição se a aba não conseguiu ler os dados originais', async t => {
    const page = await open(t, '#ficha', 880, small);
    await seed(page);
    const before = await memory(page);
    await page.addInitScript(() => {
      const get = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (key === 'bardo.hero' && !window.allowed) throw new DOMException('Indisponível', 'SecurityError');
        return get.call(this, key);
      };
    });
    await page.reload();
    await page.evaluate(() => { window.allowed = true; });
    await page.click('#leaf [data-backup]');
    await preview(page, { ...meta, hero: { ...hero, name: 'Outra ficha' } });
    await page.click('#restore-json');
    assert.match(await page.innerText('.backup-error'), /recarregue/);
    assert.deepEqual(await memory(page), before);
  });

  test('fusos no ICS respeitam saltos de data e frações de hora', async t => {
    const page = await open(t, '#eventos', 390, small);
    const cases = [
      ['Pacific/Apia', '2011-12-30', '11:00', null],
      ['Australia/Lord_Howe', '2025-10-05', '02:15', null],
      ['Europe/Lisbon', '2025-03-30', '01:30', null],
      ['Europe/Lisbon', '2025-10-26', '01:30', '20251026T003000Z'],
      ['Asia/Kathmandu', '2025-06-30', '01:30', '20250629T194500Z'],
      ['America/New_York', '2025-11-02', '01:30', '20251102T053000Z'],
      ['America/Sao_Paulo', '2032-02-29', '22:45', '20320301T014500Z'],
    ];
    const results = await page.evaluate(rows => rows.map(([timeZone, date, time]) => {
      const value = meetingClock.resolve({ timeZone, date, time });
      return value.error?.includes('não existe') ? null : value.stamp;
    }), cases);
    assert.deepEqual(results, cases.map(row => row[3]));
  });

  test('fusos no ICS, virada de dia, horário de verão e consentimento das notas', async t => {
    const page = await open(t, '#eventos', 360, small);
    await page.click('#add-event');
    await page.fill('#event-form [name=title]', 'A Coroa de Sal');
    await page.fill('#event-form [name=date]', entry.date);
    await page.fill('#event-form [name=time]', entry.time);
    await page.selectOption('#event-form [name=timeZone]', entry.timeZone);
    await page.fill('#event-form [name=notes]', 'Sigilo, sal; lua.\nMesa 2');
    const base = await download(page, '#export-event');
    assert.match(base, /DTSTART:20320301T014500Z\r\n/);
    assert(!base.includes('DESCRIPTION:') && !base.includes('Sigilo'));
    assert.match(await page.innerText('#zone-hint'), /UTC−03:00/);
    await page.check('#include-event-notes');
    const extra = await download(page, '#export-event');
    assert.match(extra, /DESCRIPTION:Sigilo\\, sal\\; lua\.\\nMesa 2/);
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard',
      { value: { writeText: async text => { window.shared = text; } }, configurable: true }));
    await page.click('#preview-invite');
    await page.click('#copy-invite');
    assert.match(await page.evaluate(() => window.shared), /Sigilo, sal; lua/);
    assert.match(await page.evaluate(() => window.shared), /UTC−03:00/);
    await page.click('#back-invite');
    await page.fill('#event-form [name=notes]', 'Novos planos');
    assert(!await page.isChecked('#include-event-notes'));
    await page.selectOption('select[name=timeZone]', 'America/New_York');
    await page.fill('#event-form [name=date]', '2025-03-09');
    await page.fill('#event-form [name=time]', '02:30');
    assert.match(await page.innerText('#zone-hint'), /não existe/);
    await page.click('#event-form [type=submit]');
    assert.equal((await memory(page)).agenda, null);
    await page.fill('#event-form [name=date]', '2025-11-02');
    await page.fill('#event-form [name=time]', '01:30');
    assert.match(await page.innerText('#zone-hint'), /primeira ocorrência/);
    assert.match(await download(page, '#export-event'), /DTSTART:20251102T053000Z/);
    await page.selectOption('select[name=timeZone]', 'Asia/Kolkata');
    assert.match(await download(page, '#export-event'), /DTSTART:20251101T200000Z/);
    await page.check('#include-event-notes');
    await page.click('#event-form [type=submit]');
    const saved = JSON.parse((await memory(page)).agenda)[0];
    assert.equal(saved.timeZone, 'Asia/Kolkata');
    assert.equal(saved.notes, 'Novos planos');
    assert.deepEqual(Object.keys(saved).sort(), Object.keys(entry).sort());
    await page.click('#sessions button');
    assert.equal(await page.inputValue('select[name=timeZone]'), 'Asia/Kolkata');
    assert(!await page.isChecked('#include-event-notes'));
  });
};
