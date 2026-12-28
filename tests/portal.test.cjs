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
  server = serve().listen(0, '127.0.0.1');
  await once(server, 'listening');
  site = 'http://127.0.0.1:' + server.address().port + '/';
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
  page.setDefaultTimeout(9000);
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
  }
  await page.click('.lesson-actions [data-chapter="ficha"]');
  await page.fill('[name="name"]', 'Íris <aprendiz> & Cia');
  await page.fill('[name="notes"]', 'Uma ponte e dois sinos.');
  await page.click('.chapters [data-chapter="oficina"]');
  for (let i = 0; i < 4; i++) {
    await page.click('[data-room="' + i + '"]');
    assert((await page.locator('#room-note h4').innerText()).startsWith((i + 1) + '.'));
  }
  await page.click('.chapters [data-chapter="bestiario"]');
  await page.locator('summary').nth(1).click();
  assert.equal(await page.locator('.beasts details[open]').count(), 1);
  await page.click('.chapters [data-chapter="ficha"]');
  assert.match(await page.inputValue('[name="name"]'), /<aprendiz>/);
  await page.click('#character [type="submit"]');
  await page.reload();
  await page.click('.chapters [data-chapter="ficha"]');
  assert.equal(await page.inputValue('[name="name"]'), 'Íris <aprendiz> & Cia');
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

test('auditoria de acessibilidade no portal, no celular e nas janelas', async t => {
  const page = await open(t, '', 1366, { reducedMotion: 'reduce' });
  await scan(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.click('.menu-toggle');
  await scan(page);
  await page.click('#nav [href="#biblioteca"]');
  for (const chapter of ['guia','ficha','oficina','bestiario']) {
    await page.click('.chapters [data-chapter="' + chapter + '"]');
    await scan(page);
  }
  await page.click('#add-event');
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

test('abertura local direta sem servidor', async t => {
  const file = pathToFileURL(resolve(__dirname, '..', 'index.html')).href;
  const page = await open(t, '', 1280, {}, file);
  await page.click('.hero-buttons .primary');
  await page.click('.card:first-child');
  await page.waitForSelector('.region-bg.ready');
  assert.equal(await page.locator('#journey').getAttribute('data-region'), 'floresta');
});
