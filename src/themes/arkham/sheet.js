// A ficha do investigador de Call of Cthulhu (7ª edição), no tema Arkham: o que ela tem e as contas
// que ela faz, sem tela (a tela é src/character-sheet.js; o arquivo em Markdown, sheet-file.js). Os
// nomes seguem as fichas do livro (Chamado de Cthulhu, edição brasileira); os valores iniciais
// seguem a "Lista de Perícias" do livro, que vale mais que as fichas impressas (as duas têm erros de
// impressão em alguns valores, como Natação e, na moderna, História e Psicologia).
//
// Os valores que mudam no jogo (PV, SAN, Sorte e PM) não ficam na ficha: são os contadores da mesa
// (counters, em rules.js), guardados ao lado dela. A ficha diz o máximo de cada um e o valor com que
// ele começa; a Sorte, como na ficha de papel, é escrita direto (ela é o próprio valor atual).

export const ERAS = [
  { id: '1920', name: 'Década de 1920', title: 'Investigador dos anos 1920' },
  { id: 'moderna', name: 'Era Moderna', title: 'Investigador da Era Moderna' }
];

// O nome do investigador fica fora daqui: é ele que liga a ficha aos valores da mesa
// (saved.characters, pela chave do nome). wide: o campo ocupa a linha toda.
export const IDENTITY = [
  { id: 'player', name: 'Jogador', wide: true },
  { id: 'occupation', name: 'Ocupação', wide: true },
  { id: 'age', name: 'Idade', number: true },
  { id: 'sex', name: 'Sexo' },
  { id: 'residence', name: 'Residência', wide: true },
  { id: 'birthplace', name: 'Local de nascimento', wide: true }
];

// Na ordem da ficha do livro, três por linha; a nona casa é a Taxa de Movimento, calculada.
export const CHARACTERISTICS = [
  { id: 'str', short: 'FOR', name: 'Força' },
  { id: 'dex', short: 'DES', name: 'Destreza' },
  { id: 'int', short: 'INT', name: 'Inteligência' },
  { id: 'con', short: 'CON', name: 'Constituição' },
  { id: 'app', short: 'APA', name: 'Aparência' },
  { id: 'pow', short: 'POD', name: 'Poder' },
  { id: 'siz', short: 'TAM', name: 'Tamanho' },
  { id: 'edu', short: 'EDU', name: 'Educação' }
];

const ART = ['Atuação', 'Belas Artes', 'Falsificação', 'Fotografia'];
const SCIENCE = ['Astronomia', 'Biologia', 'Botânica', 'Ciência Forense', 'Criptografia', 'Engenharia', 'Farmácia',
  'Física', 'Geologia', 'Matemática', 'Meteorologia', 'Química', 'Zoologia'];

// As perícias da ficha, na ordem da ficha do livro. base: o valor inicial ('dex' é a metade da DES,
// do Esquivar; 'edu' é a EDU, da Língua Nativa). only: a perícia só existe nessa época (o Ω da lista
// do livro). printed: as épocas cuja ficha a traz impressa (Cavalgar vale nas duas, mas a ficha
// moderna não a imprime: lá ela entra como perícia a mais). split: tem especialidade, escrita ao lado
// (stem: como o nome fica com ela, "Língua (Latim)"; specs: as sugestões). noCheck: sem a marcação de
// melhoria. noPoints: fora da conta dos pontos (o Mythos de Cthulhu não se compra ao criar o
// investigador; o Nível de Crédito se compra com os pontos de ocupação).
export const SKILLS = [
  { id: 'anthropology', name: 'Antropologia', base: 1 },
  { id: 'handgun', name: 'Armas de Fogo (Pistolas)', base: 20 },
  { id: 'rifle', name: 'Armas de Fogo (Rifles/Espingardas)', base: 25 },
  { id: 'archaeology', name: 'Arqueologia', base: 1 },
  { id: 'throw', name: 'Arremessar', base: 20 },
  { id: 'art', name: 'Arte e Ofício', base: 5, split: true, specs: ART },
  { id: 'appraise', name: 'Avaliação', base: 5 },
  { id: 'ride', name: 'Cavalgar', base: 5, printed: ['1920'] },
  { id: 'charm', name: 'Charme', base: 15 },
  { id: 'locksmith', name: 'Chaveiro', base: 1 },
  { id: 'science', name: 'Ciência', base: 1, split: true, specs: SCIENCE },
  { id: 'electrical', name: 'Consertos Elétricos', base: 10 },
  { id: 'mechanical', name: 'Consertos Mecânicos', base: 10 },
  { id: 'accounting', name: 'Contabilidade', base: 5 },
  { id: 'law', name: 'Direito', base: 5 },
  { id: 'drive', name: 'Dirigir Automóveis', base: 20 },
  { id: 'disguise', name: 'Disfarce', base: 5 },
  { id: 'electronics', name: 'Eletrônica', base: 1, only: 'moderna' },
  { id: 'spot', name: 'Encontrar', base: 25 },
  { id: 'climb', name: 'Escalar', base: 20 },
  { id: 'listen', name: 'Escutar', base: 20 },
  { id: 'dodge', name: 'Esquivar', base: 'dex' },
  { id: 'stealth', name: 'Furtividade', base: 20 },
  { id: 'history', name: 'História', base: 5 },
  { id: 'intimidate', name: 'Intimidação', base: 15 },
  { id: 'fastTalk', name: 'Lábia', base: 5 },
  { id: 'ownLanguage', name: 'Língua (Nativa)', base: 'edu' },
  { id: 'otherLanguage', name: 'Língua (Outra)', base: 1, split: true, stem: 'Língua' },
  { id: 'brawl', name: 'Lutar (Briga)', base: 25 },
  { id: 'medicine', name: 'Medicina', base: 1 },
  { id: 'mythos', name: 'Mythos de Cthulhu', base: 0, noCheck: true, noPoints: true },
  { id: 'naturalWorld', name: 'Mundo Natural', base: 10 },
  { id: 'swim', name: 'Natação', base: 20 },
  { id: 'navigate', name: 'Navegação', base: 10 },
  { id: 'credit', name: 'Nível de Crédito', base: 0, noCheck: true },
  { id: 'occult', name: 'Ocultismo', base: 5 },
  { id: 'machinery', name: 'Operar Maquinário Pesado', base: 1 },
  { id: 'persuade', name: 'Persuasão', base: 10 },
  { id: 'pilot', name: 'Pilotar', base: 1, split: true },
  { id: 'sleight', name: 'Prestidigitação', base: 10 },
  { id: 'firstAid', name: 'Primeiros Socorros', base: 30 },
  { id: 'psychoanalysis', name: 'Psicanálise', base: 1 },
  { id: 'psychology', name: 'Psicologia', base: 10 },
  { id: 'track', name: 'Rastrear', base: 10 },
  { id: 'jump', name: 'Saltar', base: 20 },
  { id: 'survival', name: 'Sobrevivência', base: 10, split: true },
  { id: 'library', name: 'Usar Bibliotecas', base: 20 },
  { id: 'computer', name: 'Usar Computadores', base: 5, only: 'moderna' }
];

// As perícias a mais (as linhas em branco da ficha de papel), que a lista do livro traz e a ficha
// não imprime, já com o valor inicial. split: a especialidade é escrita na linha; custom: o nome é
// escrito à mão; era: só nessa época. label: como aparece na lista de escolher.
const named = (group, list, full = s => s) => list.map(([s, base]) => ({ group, label: s, name: full(s), base }));
export const EXTRAS = [
  ...named('Lutar', [['Chicotes', 5], ['Espadas', 20], ['Garrote', 15], ['Lanças', 20], ['Machados', 15], ['Manguais', 10],
    ['Motosserras', 10]], s => `Lutar (${s})`),
  ...named('Armas de Fogo', [['Arcos', 15], ['Armas Pesadas', 10], ['Lança-Chamas', 10], ['Metralhadoras', 10],
    ['Submetralhadoras', 15]], s => `Armas de Fogo (${s})`),
  ...named('Arte e Ofício', ART.map(s => [s, 5]), s => `Arte e Ofício (${s})`),
  { group: 'Arte e Ofício', label: 'Outra arte ou ofício…', name: 'Arte e Ofício', base: 5, split: true },
  ...named('Ciência', SCIENCE.map(s => [s, 1]), s => `Ciência (${s})`),
  { group: 'Ciência', label: 'Outra ciência…', name: 'Ciência', base: 1, split: true },
  { group: 'Com especialidade', label: 'Língua (Outra)…', name: 'Língua (Outra)', base: 1, split: true, stem: 'Língua' },
  { group: 'Com especialidade', label: 'Pilotar…', name: 'Pilotar', base: 1, split: true },
  { group: 'Com especialidade', label: 'Sobrevivência…', name: 'Sobrevivência', base: 10, split: true },
  { group: 'Com especialidade', label: 'Conhecimento… (incomum)', name: 'Conhecimento', base: 1, split: true },
  ...named('Incomuns', [['Artilharia', 1], ['Demolições', 1], ['Hipnose', 1], ['Leitura Labial', 1], ['Mergulho', 1],
    ['Treinar Animais', 5]]),
  { group: 'Outras', label: 'Cavalgar', name: 'Cavalgar', base: 5, era: 'moderna' },
  { group: 'Outras', label: 'Outra perícia…', name: '', base: 1, custom: true }
].map(e => ({ ...e, label: `${e.label} · ${pct(e.base)}` }));

// Pontos de ocupação: cada ocupação do livro dá EDU × 4, ou EDU × 2 mais outra característica × 2.
// "Outro valor" é para escrever à mão (uma regra da casa, por exemplo).
export const OCCUPATION = [
  { id: 'edu4', name: 'EDU × 4', with: 'edu' },
  { id: 'app', name: 'EDU × 2 + APA × 2', with: 'app' },
  { id: 'dex', name: 'EDU × 2 + DES × 2', with: 'dex' },
  { id: 'str', name: 'EDU × 2 + FOR × 2', with: 'str' },
  { id: 'pow', name: 'EDU × 2 + POD × 2', with: 'pow' },
  { id: 'other', name: 'Outro valor' }
];

export const MAX_VALUE = 999;     // características e perícias
export const MAX_EXTRAS = 40;     // perícias a mais
export const MAX_POINTS = 9999;   // pontos de ocupação escritos à mão
export const MAX_SPEC = 30;       // a especialidade, como "Ciência Forense"
export const MAX_SKILL = 40;      // o nome de uma perícia escrita à mão
const MAX_TEXT = 60;

// Metade e quinto, para baixo (os valores difícil e extremo; a ficha do livro faz igual).
export const half = v => Math.floor(v / 2);
export const fifth = v => Math.floor(v / 5);
export function pct(v) { return `${String(v).padStart(2, '0')}%`; }

// A perícia existe nesta época? A ficha desta época a traz impressa?
export const inEra = (skill, era) => !skill.only || skill.only === era;
export const printedIn = (skill, era) => inEra(skill, era) && (!skill.printed || skill.printed.includes(era));
// As perícias da ficha nesta época: as impressas, mais as que valem nela e já têm algo escrito
// (Cavalgar, numa ficha que passou da década de 1920 para a era moderna).
export const skillsFor = (era, skills = {}) => SKILLS.filter(s => printedIn(s, era) || (inEra(s, era) && skills[s.id]));
export const extrasFor = era => EXTRAS.filter(e => !e.era || e.era === era);

// O valor inicial de uma perícia; null quando depende de uma característica ainda vazia.
export function baseOf(skill, chars = {}) {
  if (skill.base === 'dex') return Number.isInteger(chars.dex) ? half(chars.dex) : null;
  if (skill.base === 'edu') return Number.isInteger(chars.edu) ? chars.edu : null;
  return skill.base;
}
export const baseText = skill => (skill.base === 'dex' ? '½ DES' : skill.base === 'edu' ? 'EDU' : pct(skill.base));

// O nome com a especialidade: "Arte e Ofício (Fotografia)", "Língua (Latim)".
export const nameWith = (skill, spec) => (skill.split && spec ? `${skill.stem || skill.name} (${spec})` : skill.name);
export const extraName = e => nameWith(e, e.spec) || 'Perícia sem nome';

// O valor de uma perícia: o escrito, ou o inicial enquanto nada foi escrito.
export const valueOf = (entry, base) => (Number.isInteger(entry?.value) ? entry.value : base);

// Dano Extra e Corpo, pela soma de FOR e TAM. A partir de 205, cada 80 a mais soma 1d6 e 1 de Corpo.
export function damageBonus(sum) {
  if (sum <= 64) return { damage: '−2', build: -2 };
  if (sum <= 84) return { damage: '−1', build: -1 };
  if (sum <= 124) return { damage: 'Nenhum', build: 0 };
  if (sum <= 164) return { damage: '+1d4', build: 1 };
  if (sum <= 204) return { damage: '+1d6', build: 2 };
  const dice = Math.floor((sum - 205) / 80) + 2;
  return { damage: `+${dice}d6`, build: dice + 1 };
}

// Taxa de Movimento: 7 se FOR e DES são menores que TAM, 9 se as duas são maiores, 8 nos outros
// casos; a partir dos 40 anos, 1 a menos por década (até 5 a menos, dos 80 em diante).
export function movement(str, dex, siz, age) {
  const mov = str < siz && dex < siz ? 7 : str > siz && dex > siz ? 9 : 8;
  return Number.isInteger(age) && age >= 40 ? mov - Math.min(5, Math.floor((age - 30) / 10)) : mov;
}

// A idade escrita, como número (ou null).
export const ageOf = sheet => (/^\d{1,3}$/.test(sheet.info?.age || '') ? Number(sheet.info.age) : null);

// Os valores que saem das características; null onde falta alguma.
export function derived(sheet) {
  const c = sheet.chars || {}, has = (...ids) => ids.every(id => Number.isInteger(c[id]));
  const mythos = valueOf(sheet.skills?.mythos, 0);
  const bonus = has('str', 'siz') ? damageBonus(c.str + c.siz) : null;
  return {
    hp: has('con', 'siz') ? Math.floor((c.con + c.siz) / 10) : null,
    mp: has('pow') ? fifth(c.pow) : null,
    sanStart: has('pow') ? Math.min(c.pow, 99) : null,
    sanMax: Math.max(0, 99 - mythos),
    damage: bonus?.damage ?? null,
    build: bonus?.build ?? null,
    move: has('str', 'dex', 'siz') ? movement(c.str, c.dex, c.siz, ageOf(sheet)) : null
  };
}

// O quadro de combate da ficha (as armas vêm no próximo degrau): [nome, valor] (valor null: falta uma
// característica).
export function combat(sheet) {
  const d = derived(sheet), dodge = SKILLS.find(s => s.id === 'dodge');
  return [['Dano Extra', d.damage], ['Corpo', d.build], ['Esquivar', valueOf(sheet.skills?.dodge, baseOf(dodge, sheet.chars))]];
}

// Os valores da mesa (PV, SAN, Sorte e PM) que a ficha define: { max, start }, o máximo e o valor
// com que cada um começa (start null: a Sorte começa no que for escrito). A SAN começa no POD e vai
// até 99 menos o Mythos de Cthulhu; a Sorte vai até 99. null no lugar de tudo: falta uma
// característica, e o valor fica como está.
export function sheetCounters(sheet) {
  const d = derived(sheet);
  return {
    hp: d.hp >= 1 ? { max: d.hp, start: d.hp } : null,
    san: d.sanStart !== null && d.sanMax >= 1 ? { max: d.sanMax, start: Math.min(d.sanStart, d.sanMax) } : null,
    luck: { max: 99, start: null },
    mp: d.mp >= 1 ? { max: d.mp, start: d.mp } : null
  };
}

// Os valores da mesa depois de uma mudança na ficha. O máximo vem da ficha. O valor atual continua
// onde estava (sem passar do máximo), a não ser que ainda esteja onde a ficha o começou, ou cheio
// quando ele começa cheio (PV e PM): aí ele acompanha a ficha, como quem ainda está criando o
// investigador e corrige um número. counters: { id: { max, cur } }; before e after: sheetCounters
// antes e depois da mudança (before null: nada a comparar).
export function followSheet(counters = {}, before, after) {
  const next = { ...counters };
  for (const [id, a] of Object.entries(after)) {
    if (!a) continue;
    const b = before?.[id], now = counters[id];
    if (!now) {
      if (a.start !== null) next[id] = { max: a.max, cur: a.start };
      continue;
    }
    const fresh = (b && b.start !== null && now.cur === b.start && now.max === b.max) || (now.cur === now.max && a.start === a.max);
    next[id] = { max: a.max, cur: fresh && a.start !== null ? a.start : Math.min(now.cur, a.max) };
  }
  return next;
}

// As linhas de perícia da ficha nesta época, as impressas e as a mais: { skill | extra, entry, base, name }.
export function skillRows(sheet) {
  const rows = skillsFor(sheet.era, sheet.skills).map(skill => {
    const entry = sheet.skills[skill.id];
    return { skill, entry, base: baseOf(skill, sheet.chars), name: nameWith(skill, entry?.spec) };
  });
  for (const extra of sheet.extra) rows.push({ extra, entry: extra, base: extra.base, name: extraName(extra) });
  return rows;
}

// Os pontos de perícia: os de ocupação (pela fórmula escolhida), os de interesse pessoal (INT × 2) e
// os distribuídos, que são o que as perícias têm acima do valor inicial.
export function points(sheet) {
  const c = sheet.chars, formula = OCCUPATION.find(f => f.id === sheet.occupation.formula) || OCCUPATION[0];
  let occupation = null;
  if (formula.id === 'other') occupation = Number.isInteger(sheet.occupation.points) ? sheet.occupation.points : null;
  else if (Number.isInteger(c.edu) && Number.isInteger(c[formula.with])) occupation = c.edu * 2 + c[formula.with] * 2;
  const personal = Number.isInteger(c.int) ? c.int * 2 : null;
  let spent = 0;
  for (const { skill, entry, base } of skillRows(sheet)) {
    if (skill?.noPoints || base === null || !Number.isInteger(entry?.value)) continue;
    spent += Math.max(0, entry.value - base);
  }
  return { formula, occupation, personal, total: (occupation ?? 0) + (personal ?? 0), spent };
}

/* ---------------------------------------------------------------- a ficha guardada */
// { v, era, info: { player… }, chars: { str… }, skills: { id: { value, check, spec } },
//   extra: [{ id, name, base, value, check, split, stem, spec, custom }], occupation: { formula, points } }
export const emptySheet = (era = ERAS[0].id) => ({ v: 1, era, info: {}, chars: {}, skills: {}, extra: [], occupation: { formula: OCCUPATION[0].id } });

const isValue = v => Number.isInteger(v) && v >= 0 && v <= MAX_VALUE;
export const cleanText = (v, max = MAX_TEXT) => (typeof v === 'string' ? Array.from(v.replace(/\s+/g, ' ').trim()).slice(0, max).join('').trim() : '');

// Uma perícia a mais, nova, a partir de um modelo da lista (EXTRAS); null se já são muitas.
export function addExtra(sheet, template) {
  if (sheet.extra.length >= MAX_EXTRAS) return null;
  const extra = { id: freeId(new Set(sheet.extra.map(e => e.id))), name: template.name, base: template.base };
  if (template.custom) extra.custom = true;
  if (template.split) extra.split = true;
  if (template.stem) extra.stem = template.stem;
  sheet.extra.push(extra);
  return extra;
}
function freeId(used) {
  for (let n = 1; ; n++) if (!used.has(`x${n}`)) return `x${n}`;
}

// O que veio de fora (guardado no aparelho ou lido de um arquivo), só com o que vale.
export function cleanSheet(input) {
  const sheet = emptySheet(ERAS.some(e => e.id === input?.era) ? input.era : ERAS[0].id);
  if (!input || typeof input !== 'object') return sheet;
  for (const f of IDENTITY) {
    const v = cleanText(input.info?.[f.id]);
    if (v && (!f.number || /^\d{1,3}$/.test(v))) sheet.info[f.id] = v;
  }
  for (const c of CHARACTERISTICS) if (isValue(input.chars?.[c.id])) sheet.chars[c.id] = input.chars[c.id];
  for (const skill of SKILLS) {
    const entry = cleanEntry(input.skills?.[skill.id], skill);
    if (entry) sheet.skills[skill.id] = entry;
  }
  const used = new Set();
  for (const e of Array.isArray(input.extra) ? input.extra : []) {
    if (sheet.extra.length >= MAX_EXTRAS) break;
    if (!e || typeof e !== 'object' || !isValue(e.base)) continue;
    const extra = { id: '', name: cleanText(e.name, MAX_SKILL), base: e.base };
    if (e.custom === true) extra.custom = true;
    else if (!extra.name) continue;
    if (e.split === true) extra.split = true;
    if (cleanText(e.stem, MAX_SKILL)) extra.stem = cleanText(e.stem, MAX_SKILL);
    Object.assign(extra, cleanEntry(e, extra));
    if (typeof e.id === 'string' && /^x\d{1,4}$/.test(e.id) && !used.has(e.id)) used.add(extra.id = e.id);
    sheet.extra.push(extra);
  }
  for (const extra of sheet.extra) if (!extra.id) used.add(extra.id = freeId(used));
  const formula = OCCUPATION.some(f => f.id === input.occupation?.formula) ? input.occupation.formula : OCCUPATION[0].id;
  sheet.occupation = { formula };
  const p = input.occupation?.points;
  if (formula === 'other' && Number.isInteger(p) && p >= 0 && p <= MAX_POINTS) sheet.occupation.points = p;
  return sheet;
}

function cleanEntry(e, skill) {
  if (!e || typeof e !== 'object') return null;
  const entry = {};
  if (isValue(e.value)) entry.value = e.value;
  if (e.check === true && !skill.noCheck) entry.check = true;
  if (skill.split && cleanText(e.spec, MAX_SPEC)) entry.spec = cleanText(e.spec, MAX_SPEC);
  return Object.keys(entry).length ? entry : null;
}
