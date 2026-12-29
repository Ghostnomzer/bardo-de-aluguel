'use strict';

// A prévia, a impressão e o PDF usam as mesmas medidas, em pontos tipográficos.
const folio = (() => {
  const width = 595.28, height = 841.89, mid = width / 2;
  const inks = {
    vinho: ['Vinho', '#782f2b'], musgo: ['Musgo', '#265340'],
    mar: ['Mar', '#254c68'], grafite: ['Grafite', '#363432'],
  };
  const files = {
    bardoGravuras: 'assets/ficha/gravuras.js?v=8',
    bardoTipos: 'assets/ficha/tipos.js?v=8',
    bardoPDF: 'scripts/ficha-pdf.js?v=8',
  };
  const loading = new Map();
  function resource(name) {
    if (window[name]) return Promise.resolve();
    if (!loading.has(name)) {
      loading.set(name, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = files[name];
        script.onload = () => window[name] ? resolve() : script.onerror();
        script.onerror = () => {
          loading.delete(name);
          script.remove();
          reject(new Error('Não foi possível carregar a ficha.'));
        };
        document.head.append(script);
      }));
    }
    return loading.get(name);
  }
  const ready = () => Promise.all([resource('bardoTipos'), resource('bardoGravuras'), document.fonts.ready]);
  const font = (face, size) => face === 'title' ? '660 ' + size + 'px Cinzel, serif' : '470 ' + size + 'px Alegreya, serif';
  let fallback;
  function measure(str, size, face = 'body', track = 0) {
    const type = window.bardoTipos?.[face];
    let w = 0;
    for (const c of str) {
      const units = type?.widths[type.ids[c.codePointAt(0)]];
      if (units != null) w += units * size / 1000;
      else {
        fallback ||= document.createElement('canvas').getContext('2d');
        fallback.font = font(face, size);
        w += fallback.measureText(c).width;
      }
      w += track;
    }
    return w - (str ? track : 0);
  }

  // Preserva parágrafos, inclusive linhas em branco, e parte palavras muito longas.
  let segmenter;
  function split(word) {
    if (typeof Intl.Segmenter !== 'function') return [...word];
    segmenter ||= new Intl.Segmenter('pt-BR');
    return Array.from(segmenter.segment(word), item => item.segment);
  }
  function wrap(value, limit, size) {
    const clean = value.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    const rows = [];
    for (const part of clean.split('\n')) {
      let line = '', length = 0;
      for (const token of part.match(/\S+| +/gu) || []) {
        const n = measure(token, size);
        if (length + n > limit && line) {
          rows.push(line.trimEnd());
          line = '';
          length = 0;
          if (!token.trim()) continue;
        }
        if (n > limit) {
          for (const c of split(token)) {
            const cw = measure(c, size);
            if (length + cw > limit && line) {
              rows.push(line);
              line = '';
              length = 0;
            }
            line += c;
            length += cw;
          }
        } else {
          line += token;
          length += n;
        }
      }
      rows.push(line.trimEnd());
    }
    return rows;
  }

  function pages(values, labels) {
    const ink = Object.hasOwn(inks, values.ink) ? inks[values.ink][1] : inks.vinho[1];
    const gray = values.ink === 'grafite';
    const gold = gray ? '#706d68' : '#a67b39';
    const pale = gray ? '#afaeab' : '#cbb18d';
    const faint = gray ? '#e6e4df' : '#eee6d6';
    const dark = gray ? '#242323' : '#2d2019';
    const result = [];
    let page;
    const line = (points, color = gold, pen = .65, fill = '') =>
      page.shapes.push({ points, color, pen, fill });
    const rule = (x1, x2, y, color, pen) => line([x1, y, x2, y], color, pen);
    const diamond = (x, y, r, color = gold, h = r) =>
      line([x - r, y, x, y - h, x + r, y, x, y + h], color, 0, color);
    function text(str, x, y, size, face = 'body', color = dark, center = false, track = 0) {
      if (!str) return;
      const span = measure(str, size, face, track);
      page.words.push({ str, x: center ? x - span / 2 : x, y, size, face, color, track, span });
    }
    const mark = (key, x, y, side) => page.pictures.push({ key, x, y, side });
    function star(x, y, r) {
      diamond(x, y, r * .21, gold, r);
      diamond(x, y, r * .78, gold, r * .18);
      diamond(x, y, r * .22, ink);
    }
    function d20(cx, cy, r) {
      const pt = (i, radius, deg) => {
        const a = (deg + 60 * i) * Math.PI / 180;
        return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
      };
      const a = Array.from({length: 6}, (_, i) => pt(i, r, -90));
      const b = Array.from({length: 3}, (_, i) => pt(2 * i, r * .71, -90));
      line([...a.flat(), ...a[0]], ink, 1.25);
      for (let i = 0; i < 3; i++) {
        line([...a[i * 2], ...b[i], ...a[i * 2 + 1], ...b[(i + 1) % 3]], ink, .82);
        line([...b[i], ...b[(i + 1) % 3]], ink, .82);
      }
      star(cx, cy - 1, r * .23);
    }
    function ornament(y, x1, x2, center) {
      for (const dir of [-1, 1]) {
        const end = dir === -1 ? x1 : x2;
        rule(end, center + 16 * dir, y, gold, .65);
        diamond(end, y, 2.2, ink);
        diamond(center + 11 * dir, y, 2.1, gold);
        diamond(center + 25 * dir, y, 10, gold, 1.3);
      }
      star(center, y, 7);
    }

    function begin(extra) {
      page = { shapes: [], words: [], pictures: [], fields: [] };
      result.push(page);
      // Filetes interrompidos para acomodar as gravuras nos cantos opostos.
      for (const pad of [25, 29]) {
        const right = width - pad, bottom = height - pad;
        const color = pad === 25 ? ink : gold;
        const stroke = pad === 25 ? 1.15 : .65;
        line([pad, 135, pad, bottom - 10, pad + 10, bottom, 463, bottom], color, stroke);
        line([132, pad, right - 10, pad, right, pad + 10, right, height - 135], color, stroke);
      }
      for (const [x, y, dir] of [[width - 25, 25, -1], [25, height - 25, 1]]) {
        const dx = n => x + dir * n, dy = n => y - dir * n;
        line([dx(34), dy(8), dx(8), dy(8), dx(8), dy(34)], gold, .8);
        line([dx(23), dy(8), dx(8), dy(23)], ink, .75);
        diamond(dx(8), dy(8), 4, ink);
        star(dx(21), dy(21), 6);
      }
      for (const [x, y] of [[27, 135], [134, 27], [width - 27, height - 135], [461, height - 27]]) {
        diamond(x, y, 3.7, ink);
        diamond(x, y, 1.55, gold);
      }
      mark('helm', 22, 21, 108);
      mark('dragon', width - 130, height - 134, 112);
      mark('seal', mid - 23, 32, 46);
      for (const side of [-1, 1]) {
        rule(mid + 30 * side, mid + 96 * side, 55);
        diamond(mid + 35 * side, 55, 3, ink);
        star(mid + 104 * side, 55, 5.5);
      }
      d20(width - 83, 80, 25);
      star(width - 115, 71, 5);
      star(width - 54, 94, 4);
      text('BARDO DE ALUGUEL', mid, 94, 10.5, 'title', ink, true, 2.1);
      text(extra ? 'Diário de campanha' : 'Ficha de personagem', mid, 124, 23, 'title', dark, true, .2);
      ornament(139, 52, width - 52, mid);
    }

    const left = 51, right = width - left, full = right - left, col = full / 2 - 10;
    const bottom = 711;
    const field = (key, x, y, w, h, size, multi = true, caption = labels[key]?.[0]) =>
      page.fields.push({ key, caption, x, y, w, h, size, multi });
    function title(caption, x, y, w) {
      const size = 10.6;
      diamond(x + 3, y + 6.5, 2.8, gold, 4.2);
      text(caption, x + 12, y + 10, size, 'title', ink, false, .48);
      const end = x + 22 + measure(caption, size, 'title', .48);
      if (end < x + w - 10) rule(end, x + w, y + 6.5, pale, .6);
    }
    function block(key, x, y, w, data, rows, leading) {
      title(labels[key][0], x, y, w);
      const base = y + 15;
      const last = base + rows * leading;
      if (key === 'notes') {
        for (let i = 1; i * leading < w; i++) {
          line([x + i * leading, base + 3, x + i * leading, last + 3], faint, .38);
        }
      }
      for (let i = 0; i < rows; i++) {
        const yy = base + (i + 1) * leading;
        rule(x, x + w, yy + 3, pale, .55);
        text(data.lines[i], x + 3, yy - 1.2, data.size);
      }
      field(key, x - .5, base + 1.5, w + 1, rows * leading + 1, data.size, rows > 1);
      return last + 18;
    }
    function content(key, w, size, target) {
      let lines = wrap(values[key].trimEnd(), w - 8, size);
      while (lines.length > target && size > 11.5) {
        size -= .5;
        lines = wrap(values[key].trimEnd(), w - 8, size);
      }
      return { lines, size };
    }

    function continuation() {
      begin(true);
      const who = [values.name.trim(), values.campaign.trim()].filter(Boolean).join('  ·  ');
      if (!who) return 162;
      const id = wrap(who, full - 14, 13);
      const first = id.length > 1 ? id[0] + '…' : id[0];
      text(first, mid, 164, 13, 'body', ink, true);
      return 185;
    }

    begin(false);
    let top = 166;
    const inset = 11;
    const inner = col - inset;
    const pair = (a, b, w, minRows, size, leading) => {
      const first = content(a, w, size, minRows);
      const second = content(b, w, a === 'name' ? 15 : size, minRows);
      while (first.lines.length || second.lines.length) {
        if (top + 18 + minRows * leading > bottom) top = continuation();
        const capacity = Math.floor((bottom - top - 18) / leading);
        const rows = Math.min(capacity, Math.max(minRows, first.lines.length, second.lines.length));
        block(a, mid - 10 - w, top, w, { ...first, lines: first.lines.splice(0, rows) }, rows, leading);
        top = block(b, mid + 10, top, w, { ...second, lines: second.lines.splice(0, rows) }, rows, leading);
      }
    };
    pair('name', 'trade', inner, 1, 17.5, 23);
    const divider = top - 5;
    pair('player', 'campaign', inner, 1, 13.5, 20);
    const base = top - 4;
    line([left, 160, left + 6, 154, right - 6, 154, right, 160,
      right, base - 6, right - 6, base, left + 6, base, left, base - 6, left, 160], gold, .8);
    line([mid, 163, mid, base - 9], pale, .65);
    diamond(mid, divider, 3, ink, 4.5);
    top += 14;
    pair('skill', 'motive', col, 3, 13.5, 20);
    function fullWidth(key, data, minRows) {
      while (data.lines.length) {
        if (top + 18 + minRows * 20 > bottom) top = continuation();
        const capacity = Math.floor((bottom - top - 18) / 20);
        const rows = key === 'notes' ? capacity : Math.min(capacity, Math.max(minRows, data.lines.length));
        top = block(key, left, top, full, { ...data, lines: data.lines.splice(0, rows) }, rows, 20);
      }
    }
    fullWidth('items', content('items', full, 13.5, 3), 3);
    fullWidth('notes', { lines: wrap(values.notes.trimEnd(), full - 8, 13), size: 13 }, 2);

    const num = n => String(n).padStart(2, '0');
    result.forEach((current, i) => {
      page = current;
      ornament(732, left, 450, 250.5);
      text('Sessão', left + 3, 763, 10.5, 'title', ink, false, .5);
      rule(102, 168, 766, pale);
      text(values.session, 106, 762.5, 12);
      field('session', 102, 746, 66, 20, 12, false, 'Sessão');
      text('Data', 191, 763, 10.5, 'title', ink, false, .5);
      rule(229, 321, 766, pale);
      text(values.playedOn, 234, 762.5, 12);
      field('date', 229, 746, 92, 20, 12, false, 'Data da sessão');
      text('Folha ' + num(i + 1) + ' / ' + num(result.length), 395, 763, 10.5, 'title', ink, true, .65);
      for (const side of [-1, 1]) {
        rule(250 + side * 14, 250 + side * 150, 790, pale, .55);
        diamond(250 + side * 10, 790, 2);
      }
      star(250, 790, 5.5);
    });
    return result;
  }

  function svg(page) {
    const n = x => +x.toFixed(2);
    const pictures = page.pictures.map(({ key, x, y, side }) => {
      const src = window.bardoGravuras?.[key].src || (key === 'seal' ? 'assets/icons/selo.svg' : '');
      return src ? '<image x="' + n(x) + '" y="' + n(y) + '" width="' + side + '" height="' + side + '" href="' + src + '"/>' : '';
    });
    const paths = page.shapes.map(({ points, color, pen, fill }) =>
      '<polyline points="' + points.map(n).join(' ') + '" fill="' + (fill || 'none') + '" stroke="' + color + '" stroke-width="' + pen + '"/>');
    const words = page.words.map(({ str, x, y, size, face, color, track }) =>
      '<text x="' + n(x) + '" y="' + n(y) + '" fill="' + color + '" style="font:' + font(face, size) +
      ';letter-spacing:' + track + 'px;font-kerning:none;font-variant-ligatures:none;white-space:pre">' + escapeText(str) + '</text>');
    return '<svg class="folio-page" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height +
      '" stroke-linejoin="round" stroke-linecap="round">' + pictures.concat(paths, words).join('') + '</svg>';
  }

  async function pdf(values, labels) {
    await Promise.all([ready(), resource('bardoPDF')]);
    const blank = Object.keys(labels).every(key => !values[key].trim());
    const documentPages = pages(values, labels);
    const data = await window.bardoPDF({ width, height, pages: documentPages, blank, name: values.name.trim(), font });
    download(filename(values.name, 'pdf'), 'application/pdf', data);
  }

  function filename(name, extension) {
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').slice(0, 65).replace(/^-|-$/g, '');
    return 'ficha-' + (slug || 'de-personagem') + '.' + extension;
  }
  return { inks, ready, pages, svg, pdf, filename };
})();
