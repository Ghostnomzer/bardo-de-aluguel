'use strict';

// Exportador local para as operações gráficas de ficha.js. Os números de objeto
// e os deslocamentos do PDF são contados em bytes. Todo texto é codificado em
// hexadecimal, inclusive os metadados e os rótulos de acessibilidade.
window.bardoPDF = function ({ width, height, pages, blank, name, font }) {
  const objects = [''];
  const add = (body = '') => objects.push(body) - 1;
  const ref = id => id + ' 0 R';
  const num = value => +value.toFixed(3);
  const hex = (n, len = 4) => n.toString(16).padStart(len, '0');
  const unicode = str => str.split('').map(c => hex(c.charCodeAt(0))).join('');
  const literal = str => '<FEFF' + unicode(str) + '>';
  const rgb = color => color.slice(1).match(/../g).map(v => num(parseInt(v, 16) / 255)).join(' ');
  const stream = (content, detail = '') =>
    add('<< /Length ' + content.length + ' ' + detail + ' >>\nstream\n' + content + '\nendstream');
  const catalog = add(), tree = add();
  const title = name ? 'Ficha de ' + name : 'Ficha de personagem';
  const info = add('<< /Title ' + literal(title) + ' /Author (Bardo de Aluguel) >>');

  function characterMap(list, digits) {
    const map = ['/CIDInit /ProcSet findresource begin', '12 dict begin', 'begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
      '/CMapName /Bardo-UCS def', '/CMapType 2 def', '1 begincodespacerange',
      '<' + '0'.repeat(digits) + '> <' + 'F'.repeat(digits) + '>', 'endcodespacerange'];
    for (let i = 0; i < list.length; i += 100) {
      const part = list.slice(i, i + 100);
      map.push(part.length + ' beginbfchar');
      for (const [id, source] of part) map.push('<' + hex(id, digits) + '> <' + unicode(source) + '>');
      map.push('endbfchar');
    }
    map.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
    return stream(map.join('\n'));
  }

  function embed(type) {
    const file = stream(atob(type.data), '/Filter /FlateDecode /Length1 ' + type.len);
    const [asc, desc, cap] = type.metrics;
    const descriptor = add('<< /Type /FontDescriptor /FontName /' + type.name +
      ' /Flags 6 /FontBBox [' + type.box.join(' ') + '] /ItalicAngle 0 /Ascent ' + asc +
      ' /Descent ' + desc + ' /CapHeight ' + cap + ' /StemV 90 /FontFile2 ' + ref(file) + ' >>');
    const cid = add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /' + type.name +
      ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >>' +
      ' /FontDescriptor ' + ref(descriptor) + ' /CIDToGIDMap /Identity /W [0 [' + type.widths.join(' ') + ']] >>');
    const map = new Map();
    for (const [code, id] of Object.entries(type.ids)) {
      if (!map.has(id)) map.set(id, String.fromCodePoint(+code));
    }
    return add('<< /Type /Font /Subtype /Type0 /BaseFont /' + type.name +
      ' /Encoding /Identity-H /DescendantFonts [' + ref(cid) + '] /ToUnicode ' +
      ref(characterMap([...map], 4)) + ' >>');
  }
  const fonts = { title: embed(window.bardoTipos.title), body: embed(window.bardoTipos.body) };

  // Sinais e símbolos que não estão nas duas fontes latinas do portal são
  // incorporados, sob demanda, a partir do desenho do navegador. O mapa
  // Unicode conserva o conteúdo ao selecionar ou copiar o texto.
  const extra = new Map();
  const groups = [];
  function newGlyph(c) {
    if (extra.has(c)) return extra.get(c);
    const index = Math.floor(extra.size / 250);
    const group = groups[index] ||= [];
    const id = group.length + 1;
    const em = 64;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = font('body', em);
    const advance = Math.round(1000 * ctx.measureText(c).width / em);
    const w = canvas.width = Math.ceil((advance + 500) * em / 8000) * 8;
    const h = canvas.height = 96;
    ctx.font = font('body', em);
    ctx.fillText(c, 16, 70);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    let mask = '';
    for (let i = 0; i < w * h; i += 8) {
      let bits = 0;
      for (let j = 0; j < 8; j++) if (pixels[(i + j) * 4 + 3] >= 110) bits |= 128 >> j;
      mask += hex(bits, 2);
    }
    const icon = stream(advance + ' 0 d0\nq ' + num(w * 1000 / em) + ' 0 0 1500 -250 -406.25 cm\n' +
      'BI /W ' + w + ' /H ' + h + ' /BPC 1 /IM true /D [1 0] /F /AHx ID\n' + mask + '>\nEI Q');
    group.push({ id, c, advance, icon });
    const code = { fontKey: 'extra' + index, value: hex(id, 2) };
    extra.set(c, code);
    return code;
  }
  function finishExtra(group, index) {
    const ids = group.map(glyph => '/s' + glyph.id);
    const chars = group.map((glyph, i) => ids[i] + ' ' + ref(glyph.icon));
    fonts['extra' + index] = add('<< /Type /Font /Subtype /Type3 /FontBBox [-250 -407 2500 1094]' +
      ' /FontMatrix [0.001 0 0 0.001 0 0] /Resources << >> /CharProcs << ' + chars.join(' ') + ' >>' +
      ' /Encoding << /Type /Encoding /Differences [1 ' + ids.join(' ') + '] >> /FirstChar 1 /LastChar ' + group.length +
      ' /Widths [' + group.map(g => g.advance).join(' ') + '] /ToUnicode ' +
      ref(characterMap(group.map(g => [g.id, g.c]), 2)) + ' >>');
  }
  function typeset({ str, x, y, size, face, color, track }) {
    const runs = [];
    const type = window.bardoTipos[face];
    for (const c of str) {
      const gid = type.ids[c.codePointAt(0)];
      const glyph = gid == null ? newGlyph(c) : { fontKey: face, value: hex(gid) };
      if (runs.at(-1)?.fontKey === glyph.fontKey) runs.at(-1).value += glyph.value;
      else runs.push({ ...glyph });
    }
    const show = runs.map(r => '/' + r.fontKey + ' ' + size + ' Tf <' + r.value + '> Tj').join(' ');
    return 'BT ' + rgb(color) + ' rg ' + track + ' Tc ' + num(x) + ' ' + num(height - y) + ' Td ' + show + ' ET';
  }

  const images = Object.entries(window.bardoGravuras).map(([key, item]) => {
    const data = atob(item.src.split(',')[1]);
    const id = stream(data, '/Type /XObject /Subtype /Image /Width ' + item.side + ' /Height ' + item.side +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode');
    return '/' + key + ' ' + ref(id);
  });
  const resources = add();
  const form = [];
  function widget({ key, caption, x, y, w, h, size, multi }, parent) {
    const rect = [x, height - y - h, x + w, height - y].map(num);
    const ap = stream('q Q', '/Type /XObject /Subtype /Form /BBox [0 0 ' + num(w) + ' ' + num(h) + '] /Resources << >>');
    // DoNotScroll evita que uma anotação fique oculta ao imprimir. O leitor
    // repinta o fundo dos campos multilinha quando o usuário digita sobre a pauta.
    const opts = multi ? 8392704 : 8388608;
    const background = multi ? ' /MK << /BG [1 1 1] >>' : '';
    const da = '/TiRo ' + (multi ? 12 : Math.min(15, size)) + ' Tf 0.16 0.12 0.10 rg';
    return ref(add('<< /Type /Annot /Subtype /Widget /FT /Tx /F 4 /Ff ' + opts +
      ' /T (' + key + ') /TU ' + literal(caption) + ' /V () /DA (' + da + ')' +
      background + ' /Rect [' + rect.join(' ') + '] /P ' + ref(parent) + ' /Border [0 0 0] /AP << /N ' + ref(ap) + ' >> >>'));
  }
  const kids = pages.map(page => {
    const id = add();
    const commands = ['1 J 1 j'];
    for (const { key, x, y, side } of page.pictures) {
      commands.push('q ' + side + ' 0 0 ' + side + ' ' + num(x) + ' ' + num(height - y - side) + ' cm /' + key + ' Do Q');
    }
    for (const { points, color, pen, fill } of page.shapes) {
      let path = fill ? rgb(fill) + ' rg' : rgb(color) + ' RG ' + pen + ' w';
      for (let i = 0; i < points.length; i += 2) {
        path += ' ' + num(points[i]) + ' ' + num(height - points[i + 1]) + (i ? ' l' : ' m');
      }
      commands.push(path + (fill ? ' f' : ' S'));
    }
    commands.push(...page.words.map(typeset));
    const data = stream(commands.join('\n'));
    // A ficha vazia é preenchível. A personalizada conserva as quebras de
    // linha, o texto pesquisável e a paginação, sem campos que cubram a escrita.
    const fields = blank ? page.fields.map(item => widget(item, id)) : [];
    form.push(...fields);
    objects[id] = '<< /Type /Page /Parent ' + ref(tree) + ' /Resources ' + ref(resources) +
      ' /MediaBox [0 0 ' + width + ' ' + height + '] /Contents ' + ref(data) +
      (blank ? ' /Annots [' + fields.join(' ') + '] /Tabs /R' : '') + ' >>';
    return ref(id);
  });
  groups.forEach(finishExtra);
  objects[resources] = '<< /Font << ' + Object.entries(fonts).map(([key, id]) => '/' + key + ' ' + ref(id)).join(' ') +
    ' >> /XObject << ' + images.join(' ') + ' >> >>';
  let acro = '';
  if (blank) {
    const roman = add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>');
    acro = ' /AcroForm ' + ref(add('<< /Fields [' + form.join(' ') + '] /DR << /Font << /TiRo ' + ref(roman) +
      ' >> >> /DA (/TiRo 11 Tf 0 g) >>'));
  }
  objects[catalog] = '<< /Type /Catalog /Pages ' + ref(tree) + ' /Lang (pt-BR) /ViewerPreferences << /DisplayDocTitle true >>' + acro + ' >>';
  objects[tree] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.join(' ') + '] >>';

  let doc = '%PDF-1.7\n%\xE2\xE3\xCF\xD3\n';
  const xref = ['xref', '0 ' + objects.length, '0000000000 65535 f '];
  for (let i = 1; i < objects.length; i++) {
    xref.push(String(doc.length).padStart(10, '0') + ' 00000 n ');
    doc += i + ' 0 obj\n' + objects[i] + '\nendobj\n';
  }
  doc += xref.join('\n') + '\ntrailer\n<< /Size ' + objects.length + ' /Root ' + ref(catalog) +
    ' /Info ' + ref(info) + ' >>\nstartxref\n' + doc.length + '\n%%EOF\n';
  const bytes = new Uint8Array(doc.length);
  for (let i = 0; i < doc.length; i++) bytes[i] = doc.charCodeAt(i);
  return bytes;
};
