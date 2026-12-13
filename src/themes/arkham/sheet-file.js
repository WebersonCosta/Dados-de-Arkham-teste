import {
  ERAS, IDENTITY, CHARACTERISTICS, SKILLS, EXTRAS, OCCUPATION, MAX_EXTRAS, MAX_SKILL, MAX_SPEC,
  half, fifth, derived, skillRows, points, baseOf, valueOf, emptySheet, cleanSheet, cleanText
} from './sheet.js';
import { counters as COUNTERS } from './rules.js';

// A ficha do investigador num arquivo Markdown: para guardar, ler fora do app (as tabelas aparecem
// arrumadas em qualquer visualizador de Markdown, e dá para ler até no bloco de notas) e abrir de
// novo no app, em qualquer aparelho. Ao abrir, o app acha cada tabela pelo título da primeira coluna
// e cada coluna pelo título dela, então dá para mudar um número num editor de texto.

const MAX_NAME = 30;   // o mesmo limite do nome na mesa
const CHECK = /^(x|✓|✔|sim|s|yes|true|1)$/i;

const cell = v => String(v ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const line = cells => `| ${cells.map(cell).join(' | ')} |`;
const trio = v => (Number.isInteger(v) ? [v, half(v), fifth(v)] : ['', '', '']);
const label = c => (c.short === c.name ? c.name : `${c.short} (${c.name})`);

// record: { name, sheet, counters }, como guardado no aparelho.
export function toMarkdown({ name, sheet, counters = {} }) {
  const era = ERAS.find(e => e.id === sheet.era) || ERAS[0];
  const d = derived(sheet), p = points(sheet);
  const out = [`# ${cell(name)}`, '',
    `${era.title}: ficha de Chamado de Cthulhu (7ª edição) feita no app BadLuck. Para usar no app, ` +
    'abra este arquivo pelo botão "Ficha". Os números podem ser mudados aqui mesmo.', ''];
  const table = (head, align, rows) => out.push(line(head), line(align), ...rows.map(line), '');
  const num = ['---', '---:', '---:', '---:', '---:', ':---:'];

  out.push('## Identificação', '');
  table(['Campo', 'Valor'], ['---', '---'], [['Nome', name], ['Época', era.name], ...IDENTITY.map(f => [f.name, sheet.info[f.id] || ''])]);

  out.push('## Características', '');
  table(['Característica', 'Valor', 'Metade', 'Quinto'], num.slice(0, 4), CHARACTERISTICS.map(c => [label(c), ...trio(sheet.chars[c.id])]));

  out.push('## Valores derivados', '');
  table(['Valor', 'Máximo', 'Atual'], num.slice(0, 3), COUNTERS.map(c => [label(c), counters[c.id]?.max ?? '', counters[c.id]?.cur ?? '']));
  table(['Outros', 'Valor'], ['---', '---'], [
    ['SAN inicial', d.sanStart ?? ''], ['Movimento', d.move ?? ''], ['Dano Extra', d.damage ?? ''], ['Corpo', d.build ?? '']
  ]);

  out.push('## Perícias', '');
  table(['Perícia', 'Valor', 'Metade', 'Quinto', 'Inicial', 'Melhoria'], num, skillRows(sheet)
    .filter(r => !r.extra?.custom || r.extra.name)
    .map(r => [r.name, ...trio(valueOf(r.entry, r.base)), r.base ?? '', r.entry?.check ? 'x' : '']));

  out.push('## Pontos de perícia', '');
  table(['Pontos', 'Valor'], ['---', '---:'], [
    [`Ocupação (${p.formula.name})`, p.occupation ?? ''], ['Interesse pessoal (INT × 2)', p.personal ?? ''],
    ['Total', p.total], ['Distribuídos', p.spent]
  ]);
  return out.join('\n');
}

// O nome sugerido para o arquivo (type: 'md' ou 'pdf').
export const fileName = (name, type = 'md') => `${cleanText(name.replace(/[\\/:*?"<>|]+/g, ' ')) || 'investigador'} - ficha.${type}`;

const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const int = s => { const m = /^\s*(\d{1,4})\s*%?\s*$/.exec(s ?? ''); return m ? Number(m[1]) : null; };
const first = s => norm(s).split(/[\s(]/)[0];
const byLabel = (list, text) => list.find(c => first(text) === norm(c.short) || norm(text) === norm(c.name) || first(text) === norm(c.name));

// O texto de um arquivo → { name, sheet, counters }; erro se não parece uma ficha. counters: os
// valores da tabela "Valores derivados" ({ id: { max, cur } }), como estão no arquivo.
export function fromMarkdown(text) {
  const tables = [];
  let title = '', table = null;
  for (const raw of String(text).replace(/^﻿/, '').split(/\r?\n/)) {
    const row = raw.trim();
    if (!title && /^#\s+\S/.test(row)) title = row.replace(/^#\s+/, '');
    if (!row.startsWith('|')) { table = null; continue; }
    const cells = row.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
    if (!table) tables.push(table = { head: cells.map(norm), rows: [] });
    else if (!cells.every(c => /^:?-+:?$/.test(c))) table.rows.push(cells);
  }
  const find = test => tables.find(t => test(t.head)) || { head: [], rows: [] };
  const col = (t, name) => t.head.indexOf(name);
  const sheet = emptySheet(), counters = {};
  let name = cleanText(title, MAX_NAME), found = 0;

  const who = find(h => h[0] === 'campo');
  for (const [key, value = ''] of who.rows) {
    const k = norm(key);
    if (k === 'nome') name = cleanText(value, MAX_NAME) || name;
    else if (k === 'epoca') sheet.era = ERAS.find(e => norm(value) === norm(e.name) || norm(value).includes(e.id))?.id || sheet.era;
    else {
      const f = IDENTITY.find(f => norm(f.name) === k);
      if (f) sheet.info[f.id] = value;
    }
    found++;
  }

  const chars = find(h => h[0] === 'caracteristica');
  for (const r of chars.rows) {
    const c = byLabel(CHARACTERISTICS, r[0]), v = int(r[col(chars, 'valor')]);
    if (c && v !== null) { sheet.chars[c.id] = v; found++; }
  }

  const pools = find(h => h.includes('maximo') && h.includes('atual'));
  for (const r of pools.rows) {
    const c = byLabel(COUNTERS, r[0]), max = int(r[col(pools, 'maximo')]), cur = int(r[col(pools, 'atual')]);
    if (c && max !== null) { counters[c.id] = { max, cur: cur ?? max }; found++; }
  }

  const skills = find(h => h[0] === 'pericia');
  const [vi, bi, ci] = ['valor', 'inicial', 'melhoria'].map(n => col(skills, n));
  for (const r of skills.rows) {
    if (placeSkill(sheet, r[0], int(r[vi]), bi < 0 ? null : int(r[bi]), ci >= 0 && CHECK.test(r[ci] || ''))) found++;
  }

  const pts = find(h => h[0] === 'pontos');
  for (const r of pts.rows) {
    const m = /^ocupacao\s*\((.+)\)$/.exec(norm(r[0]));
    const f = m && OCCUPATION.find(f => norm(f.name) === m[1].trim());
    if (!f) continue;
    sheet.occupation = { formula: f.id };
    if (f.id === 'other' && int(r[col(pts, 'valor')]) !== null) sheet.occupation.points = int(r[col(pts, 'valor')]);
  }

  if (!found) throw new Error('Não parece uma ficha');
  return { name, sheet: cleanSheet(sheet), counters };
}

// Uma linha da tabela de perícias, no lugar certo da ficha: na perícia impressa com esse nome; na
// linha impressa de uma perícia com especialidade ("Ciência (Química)"), se ela ainda está livre; ou
// numa linha a mais, com o valor inicial da lista do livro (ou o da coluna "Inicial", se o nome não
// é da lista). O valor igual ao inicial fica sem nada escrito, como na ficha nova.
function placeSkill(sheet, text, value, base, check) {
  text = cleanText(text, MAX_SKILL + MAX_SPEC + 3);
  if (!text) return false;
  const n = norm(text), m = /^(.*?)\s*\((.+)\)$/.exec(text);
  const entry = b => ({ ...(value !== null && value !== b ? { value } : {}), ...(check ? { check: true } : {}) });
  const put = (skill, e) => {
    if (Object.keys(e).length) sheet.skills[skill.id] = e;
    return true;
  };
  const extra = e => {
    if (sheet.extra.length < MAX_EXTRAS) sheet.extra.push(e);
    return true;
  };
  const free = s => !sheet.skills[s.id]?.spec && !Number.isInteger(sheet.skills[s.id]?.value);

  const printed = SKILLS.find(s => norm(s.name) === n);
  if (printed && !sheet.skills[printed.id]) return put(printed, entry(baseOf(printed, sheet.chars)));
  const split = m && SKILLS.find(s => s.split && norm(s.stem || s.name) === norm(m[1]) && n !== norm(s.name));
  if (split && free(split)) return put(split, { ...entry(split.base), spec: cleanText(m[2], MAX_SPEC) });
  const known = EXTRAS.find(e => !e.custom && !e.split && norm(e.name) === n);
  if (known) return extra({ name: known.name, base: known.base, ...entry(known.base) });
  const plain = EXTRAS.find(e => e.split && norm(e.name) === n);
  const spec = m && EXTRAS.find(e => e.split && norm(e.stem || e.name) === norm(m[1]));
  const kind = plain || spec;
  if (kind) {
    return extra({ name: kind.name, base: kind.base, split: true, ...(kind.stem ? { stem: kind.stem } : {}),
      ...(plain ? {} : { spec: cleanText(m[2], MAX_SPEC) }), ...entry(kind.base) });
  }
  const b = base ?? 1;
  return extra({ name: cleanText(text, MAX_SKILL), base: b, custom: true, ...entry(b) });
}
