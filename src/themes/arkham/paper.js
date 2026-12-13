import { rnd, rand, TAU } from '../../lib/util.js';
import { mkCanvas } from '../../lib/canvas.js';

// O papel da ficha do investigador: antigo e amarelado, pintado num <canvas> na primeira vez que a
// ficha abre (nada para baixar). São três desenhos: o grão (as fibras e os pontinhos, miúdo), as
// manchas do tempo (largas e quase apagadas) e a marca de uma xícara. O grão e as manchas se repetem
// sem emenda; o tamanho deles na tela, um diferente do outro para a repetição não aparecer, e as
// bordas escurecidas ficam no theme.css, junto com as cores da tinta.

// os desenhos são lidos de volta para virar imagem: assim ficam fora da placa de vídeo, e é mais rápido
const READ = { willReadFrequently: true };

// Um quadrado que emenda em si mesmo: o que passa de uma borda aparece também na borda oposta.
function tile(size, paint) {
  const c = mkCanvas(size, size), x = c.getContext('2d', READ);
  const at = (px, py, reach, draw) => {
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const cx = px + dx, cy = py + dy;
        if (cx + reach < 0 || cx - reach > size || cy + reach < 0 || cy - reach > size) continue;
        x.setTransform(1, 0, 0, 1, cx, cy);
        draw();
      }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
  };
  paint(x, at);
  return c;
}

// uma mancha redonda que some devagar para fora
function blot(x, at, px, py, r, rgb, alpha) {
  const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(.55, `rgba(${rgb},${alpha * .6})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  at(px, py, r, () => { x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); });
}

const grain = () => tile(512, (x, at) => {
  const S = 512, any = () => rand(0, S);
  x.fillStyle = '#f4ecd8';
  x.fillRect(0, 0, S, S);
  x.lineCap = 'round';
  for (let i = 0; i < 420; i++) {   // as fibras
    const a = rand(0, TAU), l = rand(6, 34), bend = rand(-7, 7), dark = rnd() < .6;
    x.lineWidth = rand(.6, 1.5);
    x.strokeStyle = dark ? `rgba(120,84,36,${rand(.05, .17)})` : `rgba(255,252,238,${rand(.12, .34)})`;
    at(any(), any(), 48, () => {
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(Math.cos(a) * l / 2 - Math.sin(a) * bend, Math.sin(a) * l / 2 + Math.cos(a) * bend, Math.cos(a) * l, Math.sin(a) * l);
      x.stroke();
    });
  }
  for (let i = 0; i < 150; i++) {   // os pontinhos
    const r = rand(.5, 1.5);
    x.fillStyle = `rgba(104,66,24,${rand(.08, .32)})`;
    at(any(), any(), 3, () => { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); });
  }
  x.fillStyle = x.createPattern(noise(), 'repeat');
  x.fillRect(0, 0, S, S);
});

// o grão fino, ponto por ponto: num quadrado pequeno, que se repete (no papel inteiro, demoraria mais
// do que todo o resto)
function noise() {
  const N = 128, c = mkCanvas(N, N), x = c.getContext('2d', READ), d = x.createImageData(N, N), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const n = Math.random() + Math.random() - 1;
    px[i] = px[i + 1] = px[i + 2] = n > 0 ? 255 : 60;
    px[i + 3] = Math.abs(n) * 20;
  }
  x.putImageData(d, 0, 0);
  return c;
}

const stains = () => tile(200, (x, at) => {
  const any = () => rand(0, 200);
  for (let i = 0; i < 20; i++) blot(x, at, any(), any(), rand(20, 62), '158,112,48', rand(.03, .09));
  for (let i = 0; i < 9; i++) blot(x, at, any(), any(), rand(24, 55), '255,251,238', rand(.12, .26));
  for (let i = 0; i < 4; i++) {   // marcas de umidade: um contorno torto, um pouco mais escuro
    const r = rand(12, 32), steps = 40, waves = [2, 3, 5].map(n => [n, rand(.03, .12), rand(0, TAU)]);
    const path = new Path2D();
    for (let s = 0; s <= steps; s++) {
      const a = s / steps * TAU, k = r * (1 + waves.reduce((sum, [n, size, p]) => sum + size * Math.sin(a * n + p), 0));
      path.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    at(any(), any(), r * 1.5, () => {
      x.fillStyle = 'rgba(150,102,40,.035)'; x.fill(path);
      x.strokeStyle = 'rgba(128,82,28,.1)'; x.lineWidth = .8; x.stroke(path);
    });
  }
});

// a marca do fundo de uma xícara: um anel falhado, mais forte de um lado
function ring() {
  const S = 264, c = mkCanvas(S, S), x = c.getContext('2d', READ), R = 112;
  x.translate(S / 2, S / 2);
  for (let i = 0; i < 260; i++) {
    const a = rand(0, TAU), side = .35 + .65 * (Math.sin(a + .6) * .5 + .5);
    x.strokeStyle = `rgba(116,72,24,${rand(.03, .11) * side})`;
    x.lineWidth = rand(1, 4.5);
    x.beginPath();
    x.arc(rand(-1.2, 1.2), rand(-1.2, 1.2), R + rand(-4, 4), a, a + rand(.15, 1.1));
    x.stroke();
  }
  return c;
}

// Os três desenhos, prontos para o CSS: { grain, stains, ring }, cada um um url(...).
export function paper() {
  const url = (canvas, ...type) => `url("${canvas.toDataURL(...type)}")`;
  return { grain: url(grain(), 'image/jpeg', .88), stains: url(stains()), ring: url(ring()) };
}
