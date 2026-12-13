import { A4, createPdf, readFont } from '../../lib/pdf.js';
import { ERAS, IDENTITY, CHARACTERISTICS, half, fifth, derived, combat, points, skillRows, sheetCounters, valueOf, baseText, pct } from './sheet.js';
import { counters as COUNTERS } from './rules.js';

// A ficha do investigador em PDF, para ler fora do app e imprimir: uma folha A4 clara, com as letras e
// as tintas da ficha na tela. O papel antigo aparece na tela e fica de fora na impressão (nos leitores
// que sabem disso), para não gastar tinta. O app não abre o PDF de volta: para isso existe o arquivo em
// Markdown (sheet-file.js).

const INK = '#2a1c11', DIM = '#574227', PALE = '#644f2e', RED = '#7a2817';   // as tintas do theme.css
const LINE = '#bdab8b', STRONG = '#8a7452', BOX = '#fffdf4';
const MARGIN = 36, LEFT = MARGIN, RIGHT = A4.width - MARGIN, WIDTH = RIGHT - LEFT;

// As letras da ficha (as mesmas da tela, de uso livre), que vão dentro do PDF. São buscadas na primeira
// vez que um PDF é feito e ficam guardadas no aparelho (sw.js). Sem internet nessa primeira vez, o PDF
// sai com a Courier, que todo leitor tem.
const FACES = { title: ['im-fell-english-sc', 400], type: ['special-elite', 400], number: ['cinzel', 700] };
const loaded = {};
function loadFace(id) {
  const [name, weight] = FACES[id];
  return loaded[id] ||= fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${name}@5.3.1/files/${name}-latin-${weight}-normal.woff`,
    { signal: AbortSignal.timeout?.(8000) })
    .then(async r => { if (!r.ok) throw new Error(String(r.status)); return readFont(await r.arrayBuffer()); })
    .catch(() => { delete loaded[id]; return null; });
}

// record: { name, sheet, counters }, como guardado no aparelho. paper: de onde vem o papel (uma função
// async que dá um JPEG, { data, width, height }; sem ele, o fundo fica branco). Devolve o arquivo pronto
// (um Blob).
export async function toPdf({ name, sheet, counters = {} }, { paper, face = loadFace, now = new Date() } = {}) {
  const [title, type, number, back] = await Promise.all([face('title'), face('type'), face('number'), paper?.().catch(() => null)]);
  const pdf = createPdf({ ...A4, title: `${name} - ficha do investigador`, creator: 'BadLuck' });
  const F = {
    title: pdf.font(title, { name: 'IMFellEnglishSC' }),
    type: pdf.font(type, { name: 'SpecialElite' }),
    number: pdf.font(number, { name: 'Cinzel-Bold', bold: true })
  };
  const p = pdf.page();
  if (back) p.image(pdf.image(back), 0, 0, A4.width, A4.height, pdf.screenLayer('Papel antigo'));

  // os tipos de texto da ficha
  const small = (text, x, y, more) => p.text(text, x, y, { font: F.type, size: 6.8, color: DIM, ...more });
  const figure = (text, x, y, size, more) => p.text(text, x, y, { font: F.number, size, color: INK, align: 'center', middle: true, ...more });
  const heading = (text, x, y, right, note) => {
    p.text(text, x, y, { font: F.title, size: 13, color: RED, spacing: .7 });
    if (note) small(note, right, y, { align: 'right', size: 7.2 });
    p.line(x, y + 5, right, y + 5, { color: STRONG, line: .7 });
  };
  const box = (x, y, w, h) => p.rect(x, y, w, h, { fill: BOX, alpha: .5, stroke: LINE });
  const field = (x, y, w, h, value) => {
    p.rect(x, y, w, h, { fill: BOX, alpha: .65, stroke: STRONG, line: .75 });
    if (value !== null && value !== undefined) figure(String(value), x + w / 2, y + h / 2, 14, { max: w - 6 });
  };

  // ---- o alto: o nome, a época e a identificação
  const era = ERAS.find(e => e.id === sheet.era) || ERAS[0];
  p.text(name, LEFT, 62, { font: F.title, size: 28, color: INK, max: 320, least: .5 });
  p.text(era.title, RIGHT, 48, { font: F.title, size: 13, color: RED, align: 'right', spacing: .5, max: 190 });
  small('Chamado de Cthulhu, 7ª edição', RIGHT, 61, { align: 'right', size: 7.4 });
  p.line(LEFT, 72, RIGHT, 72, { color: STRONG, line: 1.5 });
  p.line(LEFT, 75, RIGHT, 75, { color: STRONG, line: .5 });
  const columns = [['player', 'residence'], ['occupation', 'birthplace'], ['age', 'sex']], wide = [208, 208, WIDTH - 208 * 2 - 28];
  columns.forEach((ids, i) => ids.forEach((id, j) => {
    const x = LEFT + wide.slice(0, i).reduce((a, b) => a + b + 14, 0), y = 85 + j * 30, w = wide[i], value = sheet.info[id] || '';
    small(IDENTITY.find(f => f.id === id).name, x, y + 6);
    // um texto comprido demais para uma linha vai em duas, menores
    const [first, ...rest] = F.type.wrap(value, 8, w);
    if (!rest.length) p.text(value, x, y + 20, { font: F.type, size: 11, color: INK, max: w });
    else {
      p.text(first, x, y + 14.6, { font: F.type, size: 8, color: INK });
      p.text(rest.join(' '), x, y + 22.4, { font: F.type, size: 8, color: INK, max: w, least: .9 });
    }
    p.line(x, y + 24.5, x + w, y + 24.5, { color: LINE, line: .7 });
  }));

  // ---- as características, com a metade e o quinto, e os valores
  const top = 178, tall = 43, step = tall + 6, third = 100, pools = LEFT + third * 3 + 12 + 18, d = derived(sheet);
  const head = (short, full, x, y, w) => {
    const used = p.text(short, x + 6, y + 11.5, { font: F.number, size: 9.5, color: RED });
    if (full) small(full, x + 11 + used, y + 11.2, { max: w - used - 16 });
  };
  heading('Características', LEFT, top - 12, pools - 18, 'o valor, a metade e o quinto');
  CHARACTERISTICS.forEach((c, i) => {
    const x = LEFT + (i % 3) * (third + 6), y = top + Math.floor(i / 3) * step, v = sheet.chars[c.id];
    box(x, y, third, tall);
    head(c.short, c.name, x, y, third);
    field(x + 6, y + 16.5, 52, 21, v);
    if (Number.isInteger(v)) {
      figure(String(half(v)), x + third - 10, y + 21.8, 9, { align: 'right', color: DIM });
      figure(String(fifth(v)), x + third - 10, y + 33, 9, { align: 'right', color: DIM });
    }
  });
  const mov = [LEFT + 2 * (third + 6), top + 2 * step];
  box(...mov, third, tall);
  head('MOV', 'Movimento', ...mov, third);
  figure(String(d.move ?? '—'), mov[0] + 32, mov[1] + 27, 15);

  heading('Valores', pools, top - 12, RIGHT);
  const made = sheetCounters(sheet), halfBox = (RIGHT - pools - 6) / 2;
  COUNTERS.forEach((c, i) => {
    const x = pools + (i % 2) * (halfBox + 6), y = top + Math.floor(i / 2) * step, max = made[c.id]?.max ?? counters[c.id]?.max;
    box(x, y, halfBox, tall);
    head(c.short, c.short === c.name ? '' : c.name, x, y, halfBox);
    field(x + 6, y + 16.5, 46, 21, counters[c.id]?.cur);
    const start = c.id === 'san' ? d.sanStart : null;
    if (max) p.text(`de ${max}`, x + 57, y + (start === null ? 27 : 23), { font: F.type, size: 9, color: DIM, middle: true });
    if (start !== null) small(`inicial ${start}`, x + 57, y + 34, { size: 6.2, middle: true, max: halfBox - 60 });
  });
  const fight = (RIGHT - pools - 12) / 3;
  combat(sheet).forEach(([label, v], i) => {
    const x = pools + i * (fight + 6), y = top + 2 * step;
    box(x, y, fight, tall);
    small(label, x + fight / 2, y + 12, { align: 'center', max: fight - 8 });
    figure(String(v ?? '—'), x + fight / 2, y + 27, 13, { max: fight - 10, least: .5 });
  });

  // ---- as perícias, em duas colunas, de cima para baixo como na ficha de papel; com muitas perícias
  // a mais, as linhas ficam mais baixas para caberem todas
  const start = 354, rows = skillRows(sheet).filter(r => !r.extra?.custom || r.extra.name), count = Math.ceil(rows.length / 2);
  const high = Math.min(17.4, (794 - start - 10) / count), size = Math.min(11, high * .7);
  const colWidth = (WIDTH - 22) / 2, [atValue, atHalf, atFifth] = [64, 35, 10].map(v => colWidth - v), sum = points(sheet);
  heading('Perícias', LEFT, start - 10, RIGHT,
    sum.total ? `Pontos distribuídos: ${sum.spent} de ${sum.total} (ocupação ${sum.occupation ?? 0}, interesse pessoal ${sum.personal ?? 0})` : '');
  for (const x of [LEFT, LEFT + colWidth + 22]) {
    [['valor', atValue], ['metade', atHalf], ['quinto', atFifth]].forEach(([label, at]) => small(label, x + at, start + 5, { align: 'center', size: 5.8 }));
  }
  rows.forEach(({ skill, extra, entry, base, name: label }, i) => {
    const x = LEFT + (i < count ? 0 : colWidth + 22), y = start + 10 + (i % count) * high, mid = y + high / 2, side = Math.min(8, high * .55);
    const v = valueOf(entry, base), own = Number.isInteger(entry?.value);
    const initial = (skill ? baseText(skill) : pct(extra.base)).replace('½', 'metade da');
    if (!skill?.noCheck) {
      p.rect(x, mid - side / 2, side, side, { fill: BOX, alpha: .65, stroke: STRONG, line: .65 });
      if (entry?.check) {
        const [a, b, c, e] = [x + 1.5, x + side - 1.5, mid - side / 2 + 1.5, mid + side / 2 - 1.5];
        p.line(a, c, b, e, { color: RED, line: 1.2, round: true });
        p.line(b, c, a, e, { color: RED, line: 1.2, round: true });
      }
    }
    const tiny = { font: F.type, size: size * .6, color: DIM, middle: true }, tail = F.type.width(F.type.codes(initial), tiny.size) + 4;
    const used = p.text(label, x + 13, mid, { font: F.title, size, color: INK, middle: true, max: atValue - 13 - 13 - tail });
    p.text(initial, x + 13 + used + 4, mid + size * .05, tiny);
    if (v !== null) {
      const color = own ? INK : PALE;
      figure(String(v), x + atValue, mid, size * 1.02, { color });
      figure(String(half(v)), x + atHalf, mid, size * .76, { color });
      figure(String(fifth(v)), x + atFifth, mid, size * .76, { color });
    }
    p.line(x, y + high, x + colWidth, y + high, { color: LINE, line: .45 });
  });

  // ---- o pé da página
  small('Números mais claros: o valor inicial, sem pontos. Caixinha marcada: perícia usada com sucesso, para a evolução.', LEFT, 816, { max: WIDTH - 110 });
  small(`BadLuck · ${now.toLocaleDateString('pt-BR')}`, RIGHT, 816, { align: 'right' });
  return pdf.blob(now);
}
