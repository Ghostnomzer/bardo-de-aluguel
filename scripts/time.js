'use strict';

// O calendário mantém a data e a hora da mesa. Para encontros remotos,
// o arquivo ICS usa o instante correspondente em UTC (RFC 5545, 3.3.5).
const meetingClock = (() => {
  const names = {
    'America/Sao_Paulo': 'Brasília / São Paulo', 'America/Manaus': 'Manaus',
    'America/Rio_Branco': 'Rio Branco', 'America/Noronha': 'Fernando de Noronha',
    'America/Fortaleza': 'Fortaleza', 'America/Belem': 'Belém', 'America/Cuiaba': 'Cuiabá',
    'America/Bahia': 'Salvador', 'America/Recife': 'Recife', 'Europe/Lisbon': 'Lisboa',
    'America/New_York': 'Nova York', 'America/Los_Angeles': 'Los Angeles',
    'Europe/London': 'Londres', 'Europe/Paris': 'Paris', 'Asia/Tokyo': 'Tóquio',
    'Asia/Kolkata': 'Nova Délhi', 'Australia/Sydney': 'Sydney', UTC: 'UTC',
  };
  let zones;
  const cache = new Map();
  const name = zone => Object.hasOwn(names, zone) ? names[zone] : zone.replaceAll('_', ' ');
  function formatter(zone) {
    if (cache.has(zone)) return cache.get(zone);
    if (typeof zone !== 'string' || zone.length > 80 ||
        !/^(?:UTC|[A-Za-z_]+(?:\/[A-Za-z0-9_+\-]+){1,2})$/.test(zone)) return null;
    try {
      const f = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
      });
      if (cache.size >= 48) cache.delete(cache.keys().next().value);
      cache.set(zone, f);
      return f;
    } catch { return null; }
  }

  function options(current = '') {
    zones ||= Intl.supportedValuesOf?.('timeZone') || [];
    const option = (id, label) => '<option value="' + escapeText(id) + '"' +
      (id === current ? ' selected' : '') + '>' + escapeText(label) + '</option>';
    const common = Object.keys(names);
    const others = zones.filter(zone => !common.includes(zone));
    if (current && formatter(current) && !common.includes(current) && !others.includes(current)) others.push(current);
    return option('', 'Hora local, sem conversão') +
      '<optgroup label="Fusos frequentes">' + common.map(id => option(id, name(id))).join('') + '</optgroup>' +
      (others.length ? '<optgroup label="Outros fusos">' + others.map(id => option(id, name(id))).join('') + '</optgroup>' : '');
  }

  function wallTime(f, instant) {
    const parts = {};
    for (const part of f.formatToParts(instant)) if (part.type !== 'literal') parts[part.type] = Number(part.value);
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second);
  }
  function resolve(item) {
    if (!calendarDate(item.date, 1900) || typeof item.time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.time)) {
      return { error: 'Confira a data e a hora do encontro.' };
    }
    const iso = item.date + 'T' + item.time + ':00';
    if (item.timeZone === '') return { instant: Date.parse(iso), label: 'hora local', stamp: iso.replace(/[-:]/g, '') };
    const f = formatter(item.timeZone);
    if (!f) return { error: 'Escolha um fuso horário válido.' };
    const civil = Date.parse(iso + 'Z');
    // Compare os deslocamentos dos dois lados de uma possível mudança de
    // horário. A validação de volta também cobre fusos com frações de hora.
    const offsets = new Set([-36, 0, 36].map(hours => {
      const instant = civil + hours * 3600000;
      return wallTime(f, instant) - instant;
    }));
    const valid = Array.from(offsets, delta => civil - delta)
      .filter(instant => wallTime(f, instant) === civil).sort((a, b) => a - b);
    if (!valid.length) return { error: 'Essa hora não existe no fuso escolhido nessa data. Escolha outro horário.' };
    const instant = valid[0];
    const utc = new Date(instant);
    if (utc.getUTCFullYear() > 9999) return { error: 'O encontro ultrapassa o ano 9999 em UTC. Escolha outra hora.' };
    const diff = Math.round((civil - instant) / 60000);
    const pad = n => String(n).padStart(2, '0');
    const offset = 'UTC' + (diff < 0 ? '−' : '+') + pad(Math.floor(Math.abs(diff) / 60)) + ':' + pad(Math.abs(diff) % 60);
    const label = item.timeZone === 'UTC' ? 'UTC' : name(item.timeZone) + ' (' + offset + ')';
    return { instant, label, repeated: valid.length > 1, stamp: utc.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z' };
  }
  return { name, options, resolve };
})();
