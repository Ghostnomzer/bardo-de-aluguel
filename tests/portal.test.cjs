'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readFile } = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { chromium, firefox, webkit } = require('playwright');
const axe = require('axe-core');
const { serve } = require('./server.cjs');

let browser, server, site;
before(async () => {
  if (process.env.TEST_URL) site = new URL(process.env.TEST_URL).href;
  else {
    server = serve().listen(0, '127.0.0.1');
    await once(server, 'listening');
    site = 'http://127.0.0.1:' + server.address().port + '/';
  }
  const engine = { chromium, firefox, webkit }[process.env.BROWSER || 'chromium'];
  browser = await engine.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open(t, hash = '', width = 1366, options = {}, url = site) {
  const page = await browser.newPage({
    viewport: { width, height: 860 },
    locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
    ...options,
  });
  const errors = [];
  page.setDefaultTimeout(process.env.TEST_URL ? 35000 : 18000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ': ' + response.url());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(url + hash);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function download(page, selector) {
  const [result] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return readFile(await result.path(), 'utf8');
}

async function scan(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => (await axe.run()).violations
    .map(v => [v.id, v.nodes.map(n => n.target)]));
  assert.deepEqual(violations, []);
}

require('./backup.cjs')({ open, scan, download });

test('início, mudança de luz, pausa persistente e d20 por ação explícita', async t => {
  const page = await open(t);
  assert.equal(await page.locator('#modal').isVisible(), false);
  assert.equal(await page.locator('.daylight').count(), 0);
  await page.click('[data-light="day"]');
  await page.waitForSelector('.hero.day');
  assert.equal(await page.locator('.daylight img').evaluate(img => img.naturalWidth), 2160);
  await page.click('[data-light="dusk"]');
  await page.click('.hero .pause');
  await page.reload();
  await page.waitForSelector('html.static');
  assert.equal(await page.locator('.hero .pause').getAttribute('title'), 'Retomar animações');
  await page.click('.hero .pause');
  await page.click('.dice-btn');
  await page.waitForFunction(() => Number(document.querySelector('.die strong').textContent) > 0);
  const result = Number(await page.locator('.die strong').innerText());
  assert(result >= 1 && result <= 20);
  await page.click('#roll-again');
  await page.waitForFunction(() => document.querySelector('#rolls').textContent.length > 0);
  assert.match(await page.locator('#rolls').innerText(), new RegExp(String(result)));
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.matches('.dice-btn')), true);
});

test('menu por toque e teclado, movimento reduzido e larguras de 320 a 1920', async t => {
  const page = await open(t, '', 375, { reducedMotion: 'reduce' });
  assert(await page.locator('.hero .pause').isHidden());
  await page.click('.menu-toggle svg');
  await page.waitForSelector('#nav a');
  assert.equal(await page.evaluate(() => document.activeElement.hash), '#inicio');
  await page.keyboard.press('Escape');
  assert(await page.locator('#nav').isHidden());
  await page.click('.menu-toggle');
  await page.click('#nav a[href="#aventuras"]');
  assert(await page.locator('#nav').isHidden());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'aventuras');
  for (const width of [320, 355, 360, 390, 430, 540, 760, 768, 820, 950, 960, 1024, 1101, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const result = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      pages: document.querySelectorAll('#pages button').length,
      animations: document.getAnimations().length,
    }));
    assert.deepEqual(result, { overflow: 0, pages: width <= 760 ? 7 : width <= 1100 ? 6 : 5, animations: 0 }, 'largura ' + width);
  }
});

test('descanso do celular economiza movimento sem desativar a pausa manual', async t => {
  const page = await open(t, '', 390, { hasTouch: true, reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.keyboard.press('Shift');
  await page.clock.fastForward(31000);
  await page.waitForSelector('html.idle');
  const state = () => page.locator('.swifts').evaluate(el => getComputedStyle(el).animationPlayState);
  assert.equal(await state(), 'paused');
  await page.keyboard.press('Shift');
  assert.equal(await state(), 'running');
  await page.tap('#topbar .pause');
  await page.clock.fastForward(31000);
  await page.keyboard.press('Shift');
  assert(await page.locator('html.static').count());
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
});

test('carrossel manual, todas as paisagens, roteiros e retorno ao catálogo', async t => {
  const page = await open(t, '#aventuras', 1366, { reducedMotion: 'reduce' });
  await page.click('.gallery .next');
  await page.waitForSelector('#pages [data-index="1"][aria-current]');
  await page.click('.gallery .prev');
  await page.waitForSelector('#pages [data-index="0"][aria-current]');
  await page.click('.card:first-child');
  const titles = new Set();
  for (let i = 0; i < 7; i++) {
    await page.waitForSelector('.region-bg:last-child.ready');
    titles.add(await page.locator('#journey-title').innerText());
    assert.equal(await page.locator('#journey-pages a[aria-current]').count(), 1);
    assert.equal(await page.locator('.region-bg:last-child img').evaluate(img => img.naturalWidth), 1672);
    await page.click('#read-quest');
    assert.equal(await page.locator('.guide-body h3').count(), 3);
    if (i === 0) assert.match(await download(page, '#get-script'), /Pegadas de luz/);
    await page.keyboard.press('Escape');
    if (i < 6) await page.click('#following');
  }
  assert.equal(titles.size, 7);
  await page.click('.back');
  assert(await page.locator('#journey').isHidden());
  await page.waitForSelector('#pages [data-index="4"][aria-current]');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.region), 'vale');
  await page.goBack();
  assert.equal(await page.locator('#journey').getAttribute('data-region'), 'vale');
  await page.goForward();
  assert(await page.locator('#journey').isHidden());
});

test('grimório, ficha, rascunho, download, planta e bestiário', async t => {
  const page = await open(t, '', 390);
  await page.click('.hero-buttons [data-chapter="guia"]');
  for (let step = 1; step <= 3; step++) {
    await page.click('.lesson-actions .btn');
    assert.equal(await page.locator('.progress [aria-current]').getAttribute('data-step'), String(step));
    if (step === 2) {
      await page.click('.lesson [data-roll]');
      await page.waitForFunction(() => Number(document.querySelector('.die strong').textContent) > 0);
      const value = Number(await page.innerText('.die strong'));
      const outcome = value >= 11 ? 'com a mochila a salvo' : 'a correnteza leva a mochila';
      assert((await page.innerText('#result')).includes(outcome));
      await page.keyboard.press('Escape');
      assert((await page.innerText('#lesson-result')).includes(outcome));
    }
  }
  assert.match(await page.innerText('.lesson'), /Lia (cruza|alcança)/);
  await page.click('.lesson-actions [data-chapter="ficha"]');
  await page.fill('[name="name"]', 'Íris <aprendiz> & Cia');
  await page.fill('[name="notes"]', 'Uma ponte e dois sinos.');
  await page.click('.chapters [data-chapter="oficina"]');
  for (let i = 0; i < 4; i++) {
    await page.click('[data-room="' + i + '"]');
    assert((await page.locator('#room-note h4').innerText()).startsWith((i + 1) + '.'));
  }
  await page.click('.chapters [data-chapter="bestiario"]');
  await page.locator('[data-creature]').nth(1).click();
  assert.equal(await page.locator('[data-creature][aria-pressed=true]').count(), 1);
  assert.equal(await page.locator('#specimen h4').innerText(), 'Tartaruga-farol');
  await page.click('.chapters [data-chapter="ficha"]');
  assert.match(await page.inputValue('[name="name"]'), /<aprendiz>/);
  await page.click('#character [type="submit"]');
  await page.reload();
  await page.click('.chapters [data-chapter="ficha"]');
  assert.equal(await page.inputValue('[name="name"]'), 'Íris <aprendiz> & Cia');
  assert.doesNotMatch(await download(page, '#export-hero'), /Uma ponte e dois sinos/);
  await page.check('#include-hero-notes');
  assert.match(await download(page, '#export-hero'), /Uma ponte e dois sinos/);
  await page.click('#clear-hero');
  await page.click('#cancel-erase');
  await page.click('#clear-hero');
  await page.click('#erase');
  assert.equal(await page.inputValue('[name="name"]'), '');
});

test('agenda, ano bissexto, exportação iCalendar, edição, persistência e exclusão', async t => {
  const page = await open(t, '#aventura/corte', 390);
  await page.click('#plan-quest');
  assert.equal(await page.inputValue('[name="title"]'), 'A Coroa de Sal');
  await page.fill('[name="date"]', '2032-02-29');
  await page.fill('[name="time"]', '18:45');
  await page.fill('[name="notes"]', 'Água, sal; um sino.\n' + 'ç'.repeat(95));
  const privateICS = await download(page, '#export-event');
  assert(!privateICS.includes('DESCRIPTION:') && !privateICS.includes('Água'));
  await page.check('#include-event-notes');
  const ics = await download(page, '#export-event');
  assert.match(ics, /DTSTART:20320229T184500/);
  assert.match(ics, /DESCRIPTION:Água\\, sal\\; um sino\.\\n/);
  assert(ics.split('\r\n').every(line => Buffer.byteLength(line) <= 75));
  await page.click('#event-form [type="submit"]');
  await page.click('.back');
  await page.click('.menu-toggle');
  await page.click('#nav a[href="#eventos"]');
  assert.equal(await page.locator('#days button').count(), 29);
  await page.click('#prev-month');
  assert.equal(await page.locator('#days button').count(), 31);
  await page.click('#next-month');
  await page.click('#sessions button');
  await page.fill('[name="title"]', 'Mesa do mar');
  await page.click('#event-form [type="submit"]');
  await page.reload();
  await page.click('.menu-toggle');
  await page.click('#nav a[href="#taverna"]');
  assert.match(await page.locator('#notices').innerText(), /Mesa do mar/);
  await page.click('.notice:first-child');
  await page.click('#delete-event');
  await page.click('#keep');
  await page.click('#delete-event');
  await page.click('#remove');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('bardo.agenda')).length), 0);
  await page.click('#today');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#days [aria-pressed="true"]').count(), 1);
  await page.click('#add-event');
  await page.fill('[name="title"]', '   ');
  await page.click('#event-form [type="submit"]');
  assert(await page.locator('#event-form').isVisible());
  await page.keyboard.press('Escape');
});

test('planos sem ofertas históricas, cinco benefícios e 38 referências distintas', async t => {
  const page = await open(t, '#eventos', 1280);
  await page.click('[data-panel="benefits"]');
  assert.equal(await page.locator('.benefits li').count(), 5);
  await page.click('.close');
  await page.click('[data-panel="plans"]');
  assert.match(await page.locator('.plans').innerText(), /sob consulta/);
  await page.keyboard.press('Escape');
  await page.click('#nav [href="#sobre"]');
  const links = [];
  for (const year of await page.locator('#years button').all()) {
    await year.click();
    await page.click('#year-note button');
    links.push(...await page.locator('.archive-list a').evaluateAll(nodes => nodes.map(el => el.href)));
    await page.keyboard.press('Escape');
  }
  assert.equal(new Set(links).size, 38);
  assert(links.every(link => /^https:\/\/www\.instagram\.com\/p\/[\w-]{11}\/$/.test(link)));
});

test('mapa, sete rotas, atalhos e retorno ao destino selecionado', async t => {
  const page = await open(t, '', 1366, { reducedMotion: 'reduce' });
  await page.click('.map-link');
  await page.waitForSelector('#atlas-map');
  const pins = page.locator('.pin');
  assert.equal(await pins.count(), 7);
  const paths = new Set();
  for (const pin of await pins.all()) {
    const region = await pin.getAttribute('data-region');
    await pin.click();
    assert.equal(await pin.getAttribute('aria-pressed'), 'true');
    assert.equal(new URL(page.url()).hash, '#mapa/' + region);
    assert.equal(await page.locator('#destination a').getAttribute('href'), '#aventura/' + region);
    const preview = await page.locator('#destination img').evaluate(async img => {
      await img.decode();
      return [img.loading, img.naturalWidth, new URL(img.currentSrc).pathname.split('/').pop()];
    });
    assert.deepEqual(preview, ['eager', 760, region + '-mini.webp']);
    paths.add(await page.locator('.track-ink').getAttribute('d'));
  }
  assert.equal(paths.size, 7);
  assert.equal(await page.locator('#cards img[loading="lazy"]').count(), 7);
  await page.locator('.pin[aria-pressed=true]').press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.region), 'floresta');
  await page.click('.pin[data-region="forja"]');
  await page.reload();
  await page.waitForSelector('#destination [data-region="forja"]');
  await page.click('#destination a');
  await page.waitForSelector('.region-bg.ready');
  assert.equal(await page.locator('.back').getAttribute('href'), '#mapa/forja');
  await page.click('#plan-quest');
  assert.equal(await page.inputValue('[name="hours"]'), '4');
  await page.keyboard.press('Escape');
  await page.click('#following');
  await page.click('.back');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.region), 'masmorra');
  assert(await page.locator('#cards').isHidden());
  await page.click('.atlas-modes a[href="#aventuras"]');
  await page.waitForSelector('.card img');
  await page.locator('.card img').first().evaluate(img => img.decode());
  assert(await page.locator('#atlas-map').isHidden());
});

test('mapa responsivo sem rótulos sobrepostos e com alternativa estática', async t => {
  const page = await open(t, '#mapa/misterio', 390, { reducedMotion: 'reduce' });
  for (const [width, height] of [[320,568],[320,640],[355,700],[375,812],[390,844],[430,932],[540,720],[768,1024],[980,750],[1024,768],[1180,810],[1440,900],[1920,1080]]) {
    await page.setViewportSize({width,height});
    const issues = await page.evaluate(() => {
      const chart = document.querySelector('.chart').getBoundingClientRect();
      const positions = [...document.querySelectorAll('.pin, .origin')].map(el => {
        const pin = el.getBoundingClientRect();
        const label = el.querySelector('span')?.getBoundingClientRect() || pin;
        return [Math.min(pin.left,label.left),pin.top,Math.max(pin.right,label.right),label.bottom];
      });
      const bad = [];
      positions.forEach(([l,t,r,b], i) => {
        if (l < chart.left || r > chart.right || t < chart.top || b > chart.bottom) bad.push('limite ' + i);
        if (positions.slice(i+1).some(([x,y,s,u]) => x < r && s > l && t < u && b > y)) bad.push('sobreposição ' + i);
      });
      if (document.documentElement.scrollWidth > innerWidth) bad.push('largura');
      if (document.getAnimations().length) bad.push('animação');
      return bad;
    });
    assert.deepEqual(issues, [], 'tela ' + width + 'x' + height + ' ' + issues.join(' '));
  }
});

test('sete gravuras, pistas de mestre e ligação de cada criatura à sua aventura', async t => {
  const page = await open(t, '#bestiario/mar', 390, { reducedMotion: 'reduce' });
  assert.equal(await page.locator('#specimen').getAttribute('data-region'), 'mar');
  const plates = new Set();
  for (const button of await page.locator('[data-creature]').all()) {
    const id = await button.getAttribute('data-creature');
    await button.click();
    assert.equal(await page.locator('#specimen a').getAttribute('href'), '#aventura/' + id);
    assert.equal(await page.locator('#specimen h4').textContent(), await button.getAttribute('aria-label'));
    assert((await page.locator('#specimen .clue').textContent()).length > 60);
    const src = await page.locator('#specimen img').evaluate(async img => {
      await img.decode();
      return img.naturalWidth === 640 && img.alt ? img.src : null;
    });
    assert(src);
    plates.add(src);
  }
  assert.equal(plates.size, 7);
  await page.locator('[data-creature][aria-pressed=true]').press('ArrowRight');
  assert.equal(await page.locator('#specimen').getAttribute('data-region'), 'floresta');
  await page.click('#specimen a');
  await page.waitForSelector('.region-bg.ready');
  assert.equal(await page.locator('.back').getAttribute('href'), '#bestiario/floresta');
  await page.click('.back');
  await page.click('[data-creature="corte"]');
  await page.reload();
  await page.waitForSelector('#specimen[data-region="corte"]');
  await page.click('#specimen a');
  await page.click('.journey-links a[href^="#mapa"]');
  assert.equal(await page.locator('.pin[aria-pressed=true]').getAttribute('data-region'), 'corte');
  await page.goBack();
  await page.click('.journey-links a[href^="#bestiario"]');
  assert.equal(await page.locator('#specimen').getAttribute('data-region'), 'corte');
});

test('link direto sem baixar paisagens de outras seções nem copiar dados pessoais', async t => {
  const page = await open(t, '#aventura/forja', 390, { reducedMotion: 'reduce' });
  await page.waitForSelector('.region-bg.ready');
  const unrelated = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(entry => entry.name).filter(path => /\/(reino|taverna|mesa|vigia|gravura)(\.|-)/.test(new URL(path).pathname)));
  assert.deepEqual(unrelated, []);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.click('#share-quest');
  assert.equal(await page.inputValue('#share-url'), 'https://ghostnomzer.github.io/bardo-de-aluguel/#aventura/forja');
  await page.keyboard.press('Escape');
  await page.click('#read-quest');
  await page.click('.guide-body [data-chapter="oficina"]');
  assert(await page.locator('.workshop').isVisible());
});

test('convite não inclui notas pessoais e preserva os dados de edição', async t => {
  const page = await open(t, '#aventura/mar', 375, { reducedMotion: 'reduce' });
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async text => { window.copied = text; } },
  }));
  await page.click('#share-quest');
  assert.equal(await page.evaluate(() => window.copied), 'https://ghostnomzer.github.io/bardo-de-aluguel/#aventura/mar');
  await page.click('#plan-quest');
  await page.fill('[name="notes"]', 'Notas particulares do mestre');
  await page.fill('[name="date"]', '2031-10-18');
  await page.fill('[name="time"]', '20:35');
  await page.fill('[name="hours"]', '1');
  await page.click('#preview-invite');
  await page.click('#copy-invite');
  const invitation = await page.evaluate(() => window.copied);
  assert.match(invitation, /O Farol à Deriva/);
  assert.match(invitation, /18 de outubro de 2031, às 20:35/);
  assert.match(invitation, /Duração de 1 hora\n/);
  assert(invitation.endsWith('#aventura/mar'));
  assert(!invitation.includes('particulares'));
  assert.equal(await page.evaluate(() => localStorage.getItem('bardo.agenda')), null);
  await page.click('#back-invite');
  assert.equal(await page.inputValue('[name="notes"]'), 'Notas particulares do mestre');
  await page.fill('[name="title"]', 'Missão <secreta> & Cia');
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('bloqueado'); }; });
  await page.click('#preview-invite');
  await page.click('#copy-invite');
  const fallback = await page.inputValue('#manual-copy textarea');
  assert(fallback.includes('Missão <secreta> & Cia'));
  assert(!fallback.includes('particulares') && !fallback.includes('#aventura'));
  await page.click('#back-invite');
  await page.click('#event-form [type="submit"]');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('bardo.agenda'))[0].notes), 'Notas particulares do mestre');
});

test('busca no acervo por nome, ano e termos sem acento', async t => {
  const page = await open(t, '#sobre', 360, { reducedMotion: 'reduce' });
  await page.click('#search-archive');
  const records = page.locator('.archive-list a');
  assert.equal(await records.count(), 38);
  await page.fill('#archive-query', 'construindo 2022');
  assert.equal(await records.count(), 3);
  await page.fill('#archive-query', 'PURPURA');
  assert.equal(await records.count(), 1);
  assert.match(await records.first().textContent(), /Vale Púrpura/);
  await page.selectOption('#archive-year', '2023');
  assert.equal(await records.count(), 0);
  await page.click('#reset-search');
  assert.equal(await records.count(), 38);
  await records.last().scrollIntoViewIfNeeded();
  const close = await page.locator('dialog .close').boundingBox();
  assert(close.y > 0 && close.y < 300);
  await page.click('dialog .close');
  assert(await page.locator('dialog').isHidden());
});

async function characterPDF(page, button) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  const bytes = await readFile(await file.path());
  const pdf = bytes.toString('latin1');
  assert.equal(pdf.startsWith('%PDF-1.7'), true);
  assert.equal(pdf.endsWith('%%EOF\n'), true);
  assert.equal(pdf.includes('/MediaBox [0 0 595.28 841.89]'), true);
  const offset = Number(/startxref\n(\d+)\n%%EOF/.exec(pdf)[1]);
  const table = pdf.slice(offset).split('\n');
  assert.equal(table[0], 'xref');
  const count = Number(table[1].split(' ')[1]);
  for (let i = 1; i < count; i++) {
    const from = Number(table[i + 2].slice(0, 10));
    assert.equal(pdf.startsWith(i + ' 0 obj\n', from), true, 'endereço do objeto ' + i);
  }
  return {
    file: file.suggestedFilename(), pages: (pdf.match(/\/Type \/Page\b/g) || []).length,
    fields: (pdf.match(/\/Subtype \/Widget\b/g) || []).length,
    form: pdf.includes('/AcroForm '),
  };
}

test('ficha A4 em branco, prévia com zoom, tinta e PDF de várias folhas no celular', async t => {
  const page = await open(t, '#ficha', 320, { reducedMotion: 'reduce' });
  await page.waitForSelector('.sheet-sample svg');
  assert.equal(await page.locator('.chapters [aria-pressed=true]').getAttribute('data-chapter'), 'ficha');
  assert.equal(await page.evaluate(() => typeof window.bardoPDF), 'undefined');
  assert.deepEqual(await characterPDF(page, '#pdf-hero'), {
    file: 'ficha-de-personagem.pdf', fields: 10, pages: 1, form: true,
  });
  const title = 'Áurea <a vigia> & companhia';
  const journal = 'A lua surgiu entre os pinheiros.\n'.repeat(55) + 'Fim da sessão.';
  await page.fill('#character [name=name]', title);
  await page.fill('#character [name=player]', 'Mara');
  await page.fill('#character [name=campaign]', 'O Cervo de Vidro');
  await page.fill('#character [name=notes]', journal);
  await page.click('.sheet-session summary');
  await page.fill('#character [name=session]', '12');
  await page.fill('#character [name=playedOn]', '2033-05-13');
  await page.check('#character [name=ink][value=musgo]');
  assert.equal((await characterPDF(page, '#pdf-hero')).pages, 1);
  await page.click('#preview-hero');
  await page.waitForSelector('.sheet-viewport svg');
  assert.equal((await page.locator('.sheet-viewport').textContent()).includes('pinheiros'), false);
  await page.keyboard.press('Escape');
  await page.check('#include-hero-notes');
  await page.click('#preview-hero');
  const area = page.locator('.sheet-viewport');
  await area.waitFor();
  assert((await area.textContent()).includes(title));
  assert((await area.textContent()).includes('13/05/2033'));
  assert.equal(await area.locator('a').count(), 0);
  assert.equal(await area.locator('text').first().getAttribute('fill'), '#265340');
  await page.click('.sheet-zoom');
  assert.equal(await area.evaluate(el => el.scrollWidth > el.clientWidth), true);
  await page.click('.sheet-zoom');
  await page.click('.sheet-next');
  assert((await area.textContent()).includes('Diário de campanha'));
  await page.click('.sheet-next');
  assert((await area.textContent()).includes('Fim da sessão.'));
  assert.deepEqual(await characterPDF(page, '#preview-pdf'), {
    file: 'ficha-aurea-a-vigia-companhia.pdf', fields: 0, pages: 3, form: false,
  });
  await page.click('.sheet-blank');
  assert.equal((await area.textContent()).includes('Mara'), false);
  assert.equal(await page.locator('.sheet-pager').isHidden(), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.inputValue('#character textarea[name=notes]'), journal);
  assert.equal(await page.evaluate(() => localStorage.getItem('bardo.hero')), null);
  await page.click('#character [type=submit]');
  await page.reload();
  assert(!await page.isChecked('#include-hero-notes'));
  assert.equal(await page.inputValue('#character [name=player]'), 'Mara');
  assert.equal(await page.inputValue('#character [name=playedOn]'), '2033-05-13');
  assert.equal(await page.inputValue('#character [name=ink]:checked'), 'musgo');
  assert.equal(await page.inputValue('#character textarea[name=notes]'), journal);
});

test('a ficha preserva dados da versão anterior e imprime a prévia com segurança', async t => {
  const page = await open(t, '#biblioteca', 1024, { reducedMotion: 'reduce' });
  await page.evaluate(() => localStorage.setItem('bardo.hero', JSON.stringify({
    name: 'Lia', trade: 'Vigia da mata', skill: 'Rastrear', motive: 'Seguir o cervo',
    items: 'Lanterna e bússola', notes: '</text><img src=x onerror=alert(1)>',
  })));
  assert.equal(await page.evaluate(() => !!window.bardoGravuras || !!window.bardoTipos), false);
  await page.reload();
  await page.click('.chapters [data-chapter=ficha]');
  assert.equal(new URL(page.url()).hash, '#ficha');
  assert.equal(await page.inputValue('#character [name=player]'), '');
  assert.equal(await page.inputValue('#character [name=ink]:checked'), 'vinho');
  await page.check('#include-hero-notes');
  await page.click('#preview-hero');
  await page.waitForSelector('.sheet-viewport svg');
  assert.match(await page.locator('.sheet-viewport').textContent(), /Lanterna e bússola/);
  assert.equal(await page.locator('.sheet-viewport img').count(), 0);
  await scan(page);
  await page.click('.sheet-blank');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  assert.equal(await page.locator('#print-sheet .folio-page').count(), 1);
  assert.equal((await page.locator('#print-sheet').textContent()).includes('Lia'), false);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.keyboard.press('Escape');
  await page.click('.chapters [data-chapter=oficina]');
  assert.equal(new URL(page.url()).hash, '#biblioteca');
});

test('ficha pronta para impressão, com acentos e notas longas', async t => {
  const page = await open(t, '#biblioteca', 1280, { reducedMotion: 'reduce' });
  await page.click('.chapters [data-chapter="ficha"]');
  await page.fill('#character [name="name"]', 'Áurea <a vigia>');
  const note = 'Uma trilha entre os salgueiros.\n'.repeat(68);
  await page.fill('#character textarea[name=notes]', note);
  await page.evaluate(() => { window.print = () => window.dispatchEvent(new Event('beforeprint')); });
  await page.click('#print-hero');
  assert.equal(await page.locator('#print-sheet dd').last().textContent(), '');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.check('#include-hero-notes');
  await page.fill('#character textarea[name=notes]', 'Segredo');
  assert(!await page.isChecked('#include-hero-notes'));
  await page.fill('#character textarea[name=notes]', note);
  await page.check('#include-hero-notes');
  await page.click('#print-hero');
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('#print-sheet dd').first().textContent(), 'Áurea <a vigia>');
  assert.equal(await page.locator('#print-sheet dd').last().textContent(), note);
  assert(await page.locator('#print-sheet').isVisible());
  assert(await page.locator('#topbar').isHidden());
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: 'screen' });
  assert.equal(await page.locator('#print-sheet').count(), 0);
  assert.equal(await page.inputValue('#character textarea[name=notes]'), note);
});

test('auditoria de acessibilidade no portal, no celular e nas janelas', async t => {
  const page = await open(t, '', 1366, { reducedMotion: 'reduce' });
  await scan(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.click('.map-link');
  await scan(page);
  await page.click('.atlas-modes a[href="#aventuras"]');
  await page.click('.menu-toggle');
  await scan(page);
  await page.click('#nav [href="#biblioteca"]');
  for (const chapter of ['guia','ficha','oficina','bestiario']) {
    await page.click('.chapters [data-chapter="' + chapter + '"]');
    await scan(page);
  }
  await page.click('#add-event');
  await scan(page);
  await page.fill('[name="title"]', 'O Cervo de Vidro');
  await page.click('#preview-invite');
  await scan(page);
  await page.keyboard.press('Escape');
  await page.click('#search-archive');
  await scan(page);
  await page.keyboard.press('Escape');
  await page.click('.card:first-child');
  await scan(page);
  await page.click('#read-quest');
  await scan(page);
  await page.keyboard.press('Escape');
  await page.click('.dice-btn');
  await scan(page);
});

test('galeria preserva a aventura, permite ampliar e abre gravuras e planta', async t => {
  const page = await open(t, '#aventura/corte', 390, { reducedMotion: 'reduce', hasTouch: true });
  const frame = page.locator('.folio-stage:not([aria-busy]) .folio-page img');
  const width = () => frame.evaluate(img => img.naturalWidth);
  await page.tap('#view-landscape');
  assert.equal(await width(), 1672);
  assert.equal(await page.locator('#dialog-title').innerText(), 'A Coroa de Sal');
  await scan(page);
  await frame.tap({ position: { x: 30, y: 80 } });
  const zoomed = page.locator('.folio-stage.zoomed');
  assert(await zoomed.evaluate(stage => stage.scrollWidth > stage.clientWidth));
  await page.waitForFunction(() => document.querySelector('.folio-stage').scrollLeft < 10);
  await page.tap('#magnify');
  await page.keyboard.press('ArrowRight');
  assert.equal(await width(), 1672);
  assert.equal(await page.locator('#art-position').innerText(), 'Paisagem 5 de 7');
  await page.click('#modal .close');
  assert(await page.evaluate(() => document.activeElement.id === 'view-landscape'));
  assert.equal(new URL(page.url()).hash, '#aventura/corte');
  await page.click('.journey-links a[href^="#bestiario"]');
  await page.tap('.plate-zoom');
  assert.equal(await width(), 640);
  await page.click('#art-next');
  assert.equal(await width(), 640);
  assert.match(await page.locator('#art-position').innerText(), /Gravura \d de 7/);
  await page.keyboard.press('Escape');
  await page.click('.chapters [data-chapter="oficina"]');
  await page.tap('[data-view-art="mina"]');
  assert.equal(await width(), 1024);
  assert.equal(await page.locator('#art-next').count(), 0);
  await page.focus('.folio-stage');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.folio-stage.zoomed').count(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#modal').isVisible(), false);
});

test('as vinte faces do d20 têm resultado imediato com movimento reduzido', async t => {
  const page = await open(t, '', 390, { reducedMotion: 'reduce' });
  for (let n = 1; n <= 20; n++) {
    await page.evaluate(value => { Math.random = () => (value - .5) / 20; }, n);
    await page.click(n === 1 ? '.dice-btn' : '#roll-again');
    assert.equal(await page.locator('.die strong').textContent(), String(n));
    assert.match(await page.locator('#result').textContent(), new RegExp('\\b' + n + '\\b'));
  }
  assert(await page.locator('.die.faceted canvas').isVisible());
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
});

test('bandeira e efeitos do cenário respeitam diálogo, pausa e preferência do sistema', async t => {
  const page = await open(t);
  const running = () => page.waitForFunction(() => document.getAnimations().some(a =>
    a.animationName === 'pennon' && a.playState === 'running'));
  const stopped = () => page.waitForFunction(() => !document.getAnimations().some(a =>
    a.effect?.getTiming().iterations === Infinity && a.playState === 'running'));
  await running();
  // A camada das velas acompanha a imagem recortada, mesmo quando ela excede a tela.
  for (const [width, height] of [[820, 1140], [1024, 655], [1101, 768], [1366, 860]]) {
    await page.setViewportSize({ width, height });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(overflow, 0, 'cenário com movimento em ' + width + ' × ' + height);
  }
  await page.click('.dice-btn');
  await stopped();
  await page.keyboard.press('Escape');
  await running();
  await page.click('.hero .pause');
  await stopped();
  await page.click('.hero .pause');
  await running();
  await page.click('.hero-buttons .primary');
  await page.click('.card:first-child');
  await page.waitForSelector('.region-bg[data-region="floresta"].ready');
  await page.click('.back');
  await page.click('.card[href="#aventura/misterio"]');
  await page.waitForSelector('.region-bg[data-region="misterio"].ready');
  await page.waitForFunction(() => [...document.querySelectorAll('.fx')].some(el =>
    el.getAnimations({ subtree: true }).some(a => a.playState === 'running')));
  await page.click('#view-landscape');
  await stopped();
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stopped();
});

test('celular mantém a pausa ao navegar e suspende os efeitos sob janelas e menus', async t => {
  const page = await open(t, '', 390, { hasTouch: true, reducedMotion: 'no-preference' });
  const running = name => page.waitForFunction(name => document.getAnimations().some(a =>
    a.animationName === name && a.playState === 'running'), name);
  const calm = () => page.waitForFunction(() => !document.getAnimations().some(a =>
    a.effect?.getTiming().iterations === Infinity && a.playState === 'running'));
  await running('crossing');
  assert.equal(await page.locator('[data-pause]:visible').count(), 1);
  await page.tap('.menu-toggle');
  await calm();
  await page.tap('#nav a[href="#taverna"]');
  await running('lamplight');
  await page.tap('.tavern-roll');
  await calm();
  await page.waitForFunction(() => Number(document.querySelector('.die strong').textContent) > 0);
  assert.equal(await page.locator('.die canvas').evaluate(c => c.width), 320);
  await page.keyboard.press('Escape');
  await page.tap('#topbar .pause');
  await calm();
  await page.reload();
  await page.waitForSelector('html.static');
  await page.goto(site + '#aventura/forja');
  await page.waitForSelector('.region-bg.ready');
  await calm();
  assert.equal(await page.locator('#topbar .pause').getAttribute('aria-label'), 'Retomar animações');
  await page.tap('#topbar .pause');
  await running('lift-embers');
  await page.tap('#view-landscape');
  await calm();
  await page.keyboard.press('Escape');
  await running('lift-embers');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await calm();
  assert.equal(await page.locator('[data-pause]:visible').count(), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await running('lift-embers');
});

test('cada aventura no celular anima até dois detalhes e mantém a navegação visível', async t => {
  const page = await open(t, '#aventura/floresta', 390, { hasTouch: true, reducedMotion: 'no-preference' });
  for (const name of ['drift-leaf', 'ripples', 'lamplight', 'rise', 'lift-embers', 'sunbeam', 'orbit']) {
    await page.waitForFunction(name => document.querySelector('.region-bg:last-child .fx')?.getAnimations({ subtree: true })
      .some(a => a.animationName === name && a.playState === 'running'), name);
    const active = await page.evaluate(() => document.getAnimations().filter(a =>
      a.effect?.getTiming().iterations === Infinity && a.playState === 'running').length);
    assert(active > 0 && active <= 2, name + ' com ' + active + ' efeitos simultâneos');
    await page.tap('#following');
  }
  for (const width of [320, 355, 360, 375, 390, 412, 667, 820, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    const result = await page.evaluate(() => {
      const actions = document.querySelector('#topbar .actions').getBoundingClientRect();
      const brand = document.querySelector('#topbar .brand').getBoundingClientRect();
      const toolbar = document.querySelector('.journey-toolbar .actions').getBoundingClientRect();
      const back = document.querySelector('.journey-toolbar .back').getBoundingClientRect();
      const controls = [...document.querySelectorAll('[data-pause]')].filter(el => el.offsetWidth);
      return [document.documentElement.scrollWidth - innerWidth, actions.left >= brand.right,
        actions.right <= innerWidth, toolbar.left >= back.right, toolbar.right <= innerWidth,
        controls.length === 1 && controls[0].offsetWidth >= 44];
    });
    assert.deepEqual(result, [0, true, true, true, true, true], 'largura ' + width);
  }
});

test('um gesto horizontal troca de arte sem interceptar a rolagem, a borda ou a lupa', async t => {
  const page = await open(t, '#aventura/mar', 390, { hasTouch: true, reducedMotion: 'reduce' });
  const slide = (selector, from, to) => page.locator(selector).evaluate((el, [p, q]) => {
    const point = ([clientX, clientY]) => ({ clientX, clientY });
    for (const type of ['touchstart', 'touchend']) {
      const event = new Event(type, { bubbles: true });
      const touches = type === 'touchstart' ? [point(p)] : [];
      Object.assign(event, { touches, changedTouches: [point(q)] });
      el.dispatchEvent(event);
    }
  }, [from, to]);
  await page.waitForSelector('.region-bg.ready');
  await slide('#journey', [155, 250], [175, 100]);
  await slide('#journey', [8, 260], [222, 260]);
  assert.equal(new URL(page.url()).hash, '#aventura/mar');
  await slide('#journey', [310, 224], [97, 205]);
  assert.equal(new URL(page.url()).hash, '#aventura/misterio');
  await page.tap('#view-landscape');
  await page.waitForSelector('.folio-stage:not([aria-busy]) img');
  await slide('.folio-stage', [100, 345], [265, 340]);
  await page.waitForSelector('.folio-stage:not([aria-busy]) img');
  assert.equal(await page.locator('#art-position').innerText(), 'Paisagem 2 de 7');
  await page.tap('#magnify');
  await slide('.folio-stage', [310, 340], [100, 345]);
  assert.equal(await page.locator('#art-position').innerText(), 'Paisagem 2 de 7');
  assert.equal(new URL(page.url()).hash, '#aventura/misterio');
});

// Mede o reprodutor real, inclusive em WebKit sem AudioContext.
async function listenToPage(page) {
  await page.evaluate(() => {
    window.soundLog = { contexts: [], media: [], requests: [], loops: [] };
    const { contexts, media, requests, loops } = soundLog;
    const record = path => requests.push(path.split('/').at(-1).split('.')[0]);
    const original = window.fetch;
    window.fetch = function (path, ...args) {
      if (typeof path === 'string' && path.endsWith('.mp3')) record(path);
      return original.call(this, path, ...args);
    };
    const tag = window.AudioContext ? 'AudioContext' : 'webkitAudioContext';
    if (window[tag]) {
      window[tag] = class extends window[tag] {
        constructor(options) { super(options); contexts.push(this); }
        createBufferSource() {
          const node = super.createBufferSource();
          const start = node.start;
          node.start = function (...args) {
            loops.push([this.loop, this.loopEnd - this.loopStart, this.buffer.numberOfChannels]);
            return start.apply(this, args);
          };
          return node;
        }
      };
    }
    window.Audio = class extends window.Audio {
      constructor(...args) {
        super(...args);
        media.push(this);
        this.addEventListener('loadedmetadata', () => record(this.currentSrc));
      }
    };
  });
}

async function played(page, key) {
  await page.waitForFunction(name => {
    const toggle = document.querySelector('#sound-toggle');
    return toggle.getAttribute('aria-pressed') === 'true' && !toggle.hasAttribute('aria-busy') &&
      soundLog.requests.at(-1) === name && (soundLog.contexts.at(-1)?.state === 'running' ||
      soundLog.media.at(-1)?.paused === false);
  }, key);
}

test('som ambiente só após o toque, independente do movimento e suspenso em segundo plano', async t => {
  const page = await open(t, '', 390, { hasTouch: true, reducedMotion: 'reduce' });
  const toggle = page.locator('#sound-toggle');
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(item => item.name.includes('assets/audio/')).length), 0);
  await listenToPage(page);
  await toggle.tap();
  await played(page, 'crepusculo');
  await page.tap('[data-light=day]');
  await played(page, 'dia');
  for (const id of ['taverna', 'aventuras', 'biblioteca', 'eventos', 'sobre']) {
    await page.goto(site + '#' + id);
    await played(page, id);
  }
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.waitForFunction(() => soundLog.contexts.at(-1)?.state === 'suspended' || soundLog.media.at(-1)?.paused);
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await played(page, 'sobre');
  await toggle.focus();
  await page.keyboard.press('Space');
  await page.waitForFunction(() => soundLog.contexts.every(ctx => ctx.state === 'closed') &&
    soundLog.media.every(player => player.paused));
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  await page.goto(site + '#inicio');
  await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate(() => soundLog.requests),
    ['crepusculo', 'dia', 'taverna', 'aventuras', 'biblioteca', 'eventos', 'sobre']);
});

test('mapa, aventura e galeria compartilham o som do destino e liberam os controles', async t => {
  const page = await open(t, '#mapa/mar', 390, { hasTouch: true });
  await listenToPage(page);
  const beforeFocus = await page.evaluate(() => scrollY);
  await page.focus('#sound-toggle');
  await page.keyboard.press('Enter');
  await played(page, 'mar');
  assert(Math.abs((await page.evaluate(() => scrollY)) - beforeFocus) < 2);
  await page.tap('.pin[data-region="misterio"]');
  await played(page, 'misterio');
  await page.click('#destination a[href="#aventura/misterio"]');
  await page.waitForSelector('.region-bg.ready');
  await page.tap('#view-landscape');
  await page.waitForSelector('.folio-stage:not([aria-busy]) img');
  await page.tap('#art-next');
  await played(page, 'corte');
  assert.deepEqual(await page.evaluate(() => soundLog.requests), ['mar', 'misterio', 'corte']);
  await page.tap('#modal .sound');
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
  await page.tap('#modal .close');
  await page.tap('#sound-toggle');
  await played(page, 'misterio');
  await page.tap('#topbar .pause');
  for (const key of ['forja', 'masmorra', 'vale', 'floresta']) {
    await page.goto(site + '#aventura/' + key);
    await played(page, key);
  }
  const data = await page.evaluate(() => ({
    loops: soundLog.loops, native: soundLog.media.map(audio => audio.loop),
  }));
  assert(data.loops.length || data.native.length);
  for (const loop of data.loops) assert.deepEqual(loop, [true, 22, 1]);
  assert(data.native.every(Boolean));
  await page.tap('#sound-toggle');
  await page.reload();
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
});

test('a última escolha vence uma troca rápida, um pedido lento e o botão de silenciar', async t => {
  const page = await open(t, '#aventura/mar', 375, { hasTouch: true });
  await listenToPage(page);
  await page.tap('#sound-toggle');
  await played(page, 'mar');
  await page.evaluate(() => {
    for (let i = 0; i < 3; i++) document.querySelector('#following').click();
  });
  await played(page, 'forja');
  assert.deepEqual(await page.evaluate(() => soundLog.requests), ['mar', 'forja']);
  const webAudio = await page.evaluate(() => soundLog.contexts.length);
  if (webAudio) {
    await page.evaluate(() => {
      const original = window.fetch;
      window.fetch = async (...args) => {
        await new Promise(resolve => { window.releaseAudio = resolve; });
        return original(...args);
      };
    });
    await page.tap('#following');
    await page.waitForFunction(() => window.releaseAudio !== undefined);
  }
  await page.tap('#sound-toggle');
  if (webAudio) await page.evaluate(() => window.releaseAudio());
  await page.waitForTimeout(600);
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
  assert(await page.evaluate(() => !document.querySelector('#sound-toggle').hasAttribute('aria-busy') &&
    soundLog.contexts.every(ctx => ctx.state === 'closed') && soundLog.media.every(player => player.paused)));
});

test('cabeçalho com som e movimento mantém alvos de toque e espaço para a marca', async t => {
  const page = await open(t, '', 390, { hasTouch: true });
  for (const width of [320, 354, 360, 375, 390, 391, 404, 405, 412, 426, 430, 459, 460, 667, 950, 951, 1024, 1181, 1440]) {
    await page.setViewportSize({ width, height: 820 });
    assert(await page.evaluate(() => {
      const bounds = selector => document.querySelector(selector).getBoundingClientRect();
      const sound = bounds('#sound-toggle'), title = bounds('#topbar .brand span');
      const actions = bounds('#topbar .actions'), nav = bounds('#nav');
      return sound.width >= 44 && sound.height >= 44 && actions.right <= innerWidth &&
        actions.left >= title.right + 4 && (!nav.width || (nav.left >= title.right && nav.right <= actions.left));
    }), 'largura ' + width);
  }
});

test('abertura local direta sem servidor', { skip: Boolean(process.env.TEST_URL) }, async t => {
  const file = pathToFileURL(resolve(__dirname, '..', 'index.html')).href;
  const page = await open(t, '', 1280, {}, file);
  await page.click('.hero-buttons .primary');
  await page.click('.card:first-child');
  await page.waitForSelector('.region-bg.ready');
  assert.equal(await page.locator('#journey').getAttribute('data-region'), 'floresta');
});
