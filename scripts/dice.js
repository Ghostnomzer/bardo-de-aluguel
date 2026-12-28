'use strict';

// Icosaedro regular. As faces opostas somam 21 e cada face conserva seu número durante o giro.
const dice = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
  const unit = v => v.map(n => n / Math.hypot(...v));
  const minus = (a, b) => a.map((n, i) => n - b[i]);
  const vertices = [];
  for (const i of [-1, 1]) for (const j of [-phi, phi]) {
    vertices.push([0, i, j], [i, j, 0], [j, 0, i]);
  }
  const faces = [];
  const adjacent = (a, b) => Math.abs(Math.hypot(...minus(a, b)) - 2) < .001;
  const order = [20, 7, 17, 3, 12, 5, 15, 11, 2, 13];
  for (const [i, a] of vertices.entries()) {
    for (const [j, b] of vertices.entries()) {
      if (j <= i || !adjacent(a, b)) continue;
      for (const [k, c] of vertices.entries()) {
        if (k <= j || !adjacent(b, c) || !adjacent(a, c)) continue;
        const normal = unit(a.map((v, axis) => v + b[axis] + c[axis]));
        const opposite = faces.find(f => dot(f.normal, normal) < -.999);
        const value = opposite ? 21 - opposite.value : order.shift();
        const down = unit(a.map((v, axis) => v - normal[axis] * dot(a, normal)));
        faces.push({ ids: [i, j, k], value, normal, down, right: cross(down, normal) });
      }
    }
  }

  const spin = (p, u, v, angle) => {
    const a = p[u], b = p[v];
    p[u] = a * Math.cos(angle) - b * Math.sin(angle);
    p[v] = a * Math.sin(angle) + b * Math.cos(angle);
  };
  function render(ctx, face, turn, jump, dx) {
    const rotate = v => {
      const p = [dot(v, face.right), dot(v, face.down), dot(v, face.normal)];
      spin(p, 1, 2, -5.4 * turn);
      spin(p, 0, 2, 7.1 * turn);
      spin(p, 0, 1, -2.9 * turn);
      return p;
    };
    ctx.setTransform(ctx.canvas.width / 200, 0, 0, ctx.canvas.height / 200, 0, 0);
    ctx.clearRect(0, 0, 200, 200);
    ctx.translate(100 + dx, 109 - jump);
    const project = p => p.slice(0, 2).map(n => n * 73 / (1 - p[2] / 3.35));
    const points = vertices.map(v => project(rotate(unit(v))));
    const surfaces = faces.map(f => ({ ...f, n: rotate(f.normal) }))
      .filter(f => f.n[2] > .79465 / 3.35)
      .sort((a, b) => a.n[2] - b.n[2]);
    ctx.lineJoin = 'round';
    for (const f of surfaces) {
      const pts = f.ids.map(i => points[i]);
      const [x, y, z] = f.n;
      const intensity = Math.max(0, dot(f.n, [-.54, -.69, .485]));
      const light = Math.round(16 + intensity * 32);
      const facet = ctx.createLinearGradient(pts[0][0], pts[0][1], (pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2);
      facet.addColorStop(0, 'hsl(353 82% ' + (light - 10) + '%)');
      facet.addColorStop(.6, 'hsl(358 80% ' + light + '%)');
      facet.addColorStop(1, 'hsl(8 88% ' + (light + 9) + '%)');
      ctx.beginPath();
      pts.forEach(([u, v], i) => i ? ctx.lineTo(u, v) : ctx.moveTo(u, v));
      ctx.closePath();
      ctx.fillStyle = facet;
      ctx.fill();
      ctx.strokeStyle = '#3a120c';
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.strokeStyle = intensity > .48 ? '#fff0be' : '#da9d58';
      ctx.lineWidth = 1.65;
      ctx.stroke();

      const center = f.n.map(v => v * .79465);
      const [cx, cy] = project(center);
      const basis = dir => {
        const axis = rotate(dir);
        const [u, v] = project(center.map((val, i) => val + axis[i] * .2));
        return [(u - cx) / 20, (v - cy) / 20];
      };
      ctx.save();
      ctx.clip();
      const shine = Math.pow(Math.max(0, dot([x, y, z], [-.34, -.48, .81])), 16);
      ctx.fillStyle = 'rgba(255,222,152,' + shine * .38 + ')';
      ctx.fill();
      ctx.transform(...basis(f.right), ...basis(f.down), cx, cy);
      ctx.fillStyle = z > .94 ? '#fff1bf' : '#f3cc84';
      ctx.strokeStyle = '#581a16';
      ctx.lineWidth = 2.25;
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.strokeText(String(f.value), 0, 8);
      ctx.fillText(String(f.value), 0, 8);
      if ([6, 9].includes(f.value)) ctx.fillRect(-6, 12, 12, 1.8);
      ctx.restore();
    }
  }

  function toss(host, result) {
    const canvas = $('canvas', host);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    host.classList.add('faceted');
    const target = faces.find(f => f.value === result);
    const light = mobile.matches;
    if (light && canvas.width > 320) canvas.width = canvas.height = 320;
    if (quiet()) {
      render(ctx, target, 0, 0, 0);
      return;
    }
    const finished = new Promise(resolve => {
      const start = performance.now();
      // A rolagem curta do celular desenha no máximo 15 quadros, só após um toque.
      let last = -Infinity;
      function tick(time) {
        if (!host.isConnected || !modal.open) return resolve();
        const t = quiet() ? 1 : Math.max(0, Math.min(1, (time - start) / (light ? 460 : 820)));
        if (light && t < 1 && time - last < 32) return requestAnimationFrame(tick);
        last = time;
        const bounce = t < .58 ? 24 * Math.sin(Math.PI * t / .58) :
          t < .87 ? 8 * Math.sin(Math.PI * (t - .58) / .29) : 1.7 * Math.sin(Math.PI * (t - .87) / .13);
        const rest = (1 - t) ** 2;
        render(ctx, target, rest * (light ? .51 : 1), bounce * (light ? .66 : 1), -13 * rest);
        if (!light) host.style.setProperty('--shadow', String(.88 - bounce / 43));
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      }
      tick(start);
    });
    return { finished };
  }
  return { toss };
})();
