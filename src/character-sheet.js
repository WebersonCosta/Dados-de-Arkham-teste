import { characterKey, cleanCounters } from './core/counters.js';
import { closeOnBackdrop } from './lib/util.js';

// A ficha do investigador: um formulário com as contas já feitas, aberto pelo botão "Ficha", no alto
// da tela, dentro e fora de uma mesa. O que a ficha tem e as contas são do tema (no Arkham,
// src/themes/arkham/sheet.js, o arquivo em Markdown, sheet-file.js, e o PDF, sheet-pdf.js); aqui fica
// a tela.
//
// Cada ficha fica guardada no aparelho junto com os valores da mesa do mesmo investigador:
// saved.characters[chave do nome] = { name, counters, sheet }, o mesmo lugar que room-counters.js usa.
// A ficha dá os máximos de PV, SAN, Sorte e PM; o valor atual de cada um é o contador da mesa, que a
// ficha mostra e deixa mudar. Na mesa, os valores do investigador com que a pessoa entrou vão para a
// mesa como pelo botão perto da bandeja; a ficha em si nunca sai do aparelho, a não ser num arquivo
// salvo de propósito.

const MAX_NAME = 30;          // o mesmo limite do nome na mesa (room-panel.js)
const SAVE_WAIT = 500;        // escrevendo, a ficha é guardada no máximo nesse ritmo
const MESSAGE_TIME = 5000;
const MAX_FILE = 300000;      // um arquivo maior que isso não é uma ficha
// iPhone e iPad (que diz ser um Mac, mas tem tela de toque): lá, um arquivo se salva pelo compartilhar
const APPLE_TOUCH = navigator.maxTouchPoints > 1 && /^(iP|Mac)/.test(navigator.platform);
const onScreen = () => new Promise(done => requestAnimationFrame(() => setTimeout(done)));   // o que mudou já aparece na tela

// rules: a ficha do tema (theme.sheet); list: os contadores do tema ({ id, short, name }); saved/save:
// o que a mesa guarda no aparelho (room-panel.js); playing(): o nome do investigador na mesa (null
// fora dela, e para o Guardião); onCounters(chave): os valores daquele investigador mudaram pela ficha.
export function createCharacterSheet({ rules, list, saved, save, unlock, playing, onCounters }) {
  const $ = id => document.getElementById(id);
  const panel = $('charSheet'), card = $('charCard'), body = $('charBody'), message = $('charMsg'), fileInput = $('charFile');
  const ids = list.map(c => c.id);
  if (!saved.characters || typeof saved.characters !== 'object') saved.characters = {};

  let key = '';          // a ficha à vista: a chave do nome em saved.characters ('' = ficha nova, ainda sem nome)
  let draft = null;      // a ficha nova: { name, sheet, counters }, guardada só quando ganha um nome
  let sheet = null;      // a ficha à vista (a guardada, ou a nova)
  let synced = null;     // rules.sheetCounters(sheet) da última vez que os valores da mesa acompanharam a ficha
  let dirty = false;     // a ficha à vista mudou desde que abriu: só então um investigador sem ficha ganha uma
  let saveTimer = 0, messageTimer = 0, painted = false;
  let making = false, waited = false;   // um PDF sendo feito; o iPhone já pediu um segundo toque
  let top = null, actionsBox = null;
  const updates = [];    // o que se refaz a cada número escrito: metade, quinto, os valores calculados…

  const record = () => (key && saved.characters[key] && typeof saved.characters[key] === 'object' ? saved.characters[key] : null);
  const holder = () => record() || draft;                     // quem guarda os valores da mesa desta ficha
  const values = () => cleanCounters(ids, holder()?.counters);
  const playingKey = () => (playing() ? characterKey(playing()) : '');
  const nameOf = k => saved.characters[k]?.name || k;

  /* ------------------------------------------------------------ elementos */
  function h(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (/^(data-|aria-)/.test(k) || k === 'role' || k === 'list' || k === 'autocapitalize') {
        if (v !== false) e.setAttribute(k, v === true ? '' : v);
      } else e[k] = v;
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid);
    return e;
  }
  const note = text => h('p', { class: 'table-note', text });
  const section = (title, ...kids) => h('section', { class: 'cs-section' }, h('h2', { class: 'cs-title', text: title }), ...kids);
  const number = (k, value, label, placeholder = '') => h('input', {
    class: 'cs-num', 'data-k': k, value: Number.isInteger(value) ? String(value) : '', inputMode: 'numeric', pattern: '[0-9]*',
    maxLength: 3, autocomplete: 'off', enterKeyHint: 'next', placeholder, 'aria-label': label
  });
  const text = (k, value, label, props = {}) => h('input', {
    class: 'cs-text', 'data-k': k, value: value || '', autocomplete: 'off', spellcheck: false, autocapitalize: 'sentences',
    enterKeyHint: 'next', 'aria-label': label, ...props
  });
  // a metade e o quinto, um em cima do outro, ao lado do valor (como na ficha de papel)
  function halves() {
    const a = h('i'), b = h('i'), el = h('span', { class: 'cs-hf', 'aria-hidden': 'true' }, a, b);
    return { el, set(v) { a.textContent = Number.isInteger(v) ? rules.half(v) : ''; b.textContent = Number.isInteger(v) ? rules.fifth(v) : ''; } };
  }

  /* ------------------------------------------------------------ a tela */
  function build(keep = false) {
    const scroll = card.scrollTop;
    updates.length = 0;
    body.replaceChildren(top = head(), identity(), characteristics(), pools(), skills(), actionsBox = actions());
    refresh();
    card.scrollTop = keep ? scroll : 0;
  }
  const refresh = () => { for (const f of updates) f(); };
  // o alto (qual ficha e a época) e o fim (os botões) mudam quando a ficha ganha ou troca de nome
  function renderEnds() {
    top.replaceWith(top = head());
    actionsBox.replaceWith(actionsBox = actions());
  }

  function head() {
    const pick = h('select', { class: 'cs-pick', 'data-k': 'pick', 'aria-label': 'Escolher a ficha' });
    const mine = playingKey();
    const keys = Object.keys(saved.characters)
      .filter(k => saved.characters[k] && typeof saved.characters[k] === 'object' && (saved.characters[k].sheet || k === key || k === mine))
      .sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'pt-BR'));
    for (const k of keys) pick.append(h('option', { value: k, text: nameOf(k) + (k === mine ? ' · na mesa' : '') }));
    pick.append(h('option', { value: '', text: '＋ Ficha nova' }));
    pick.value = key;
    const era = rules.ERAS.find(e => e.id === sheet.era) || rules.ERAS[0];
    return h('div', { class: 'cs-top' },
      h('label', { class: 'field' }, h('span', { text: 'Ficha de' }), pick),
      h('div', { class: 'cs-eras', role: 'group', 'aria-label': 'Época' },
        rules.ERAS.map(e => h('button', { type: 'button', class: 'toggle cs-era', 'data-era': e.id, 'aria-pressed': String(e === era), text: e.name }))),
      h('p', { class: 'cs-era-title', text: era.title }),
      key && key === mine ? note(`Na mesa como ${nameOf(key)}: o PV, a SAN, a Sorte e o PM desta ficha são os da mesa.`)
        : !key ? note('Ficha nova: escreva o nome do investigador para ela ficar guardada neste aparelho.') : null);
  }

  function identity() {
    const rec = record(), locked = !!key && key === playingKey();
    const name = text('name', rec ? rec.name : draft.name, 'Nome do investigador',
      { maxLength: MAX_NAME, autocapitalize: 'words', readOnly: locked, placeholder: 'Nome do investigador' });
    const field = (label, input, wide, hint) =>
      h('label', { class: `field${wide ? ' is-wide' : ''}` }, h('span', { text: label }), input, hint ? h('small', { class: 'cs-hint', text: hint }) : null);
    return section('Identificação', h('div', { class: 'cs-fields' },
      field('Nome', name, true, locked ? 'É o nome da mesa: para trocar, saia dela.' : ''),
      rules.IDENTITY.map(f => field(f.name, f.number
        ? number(`info:${f.id}`, Number(sheet.info[f.id] ?? NaN), f.name)
        : text(`info:${f.id}`, sheet.info[f.id], f.name, { maxLength: 60 }), f.wide))));
  }

  function characteristics() {
    const grid = h('div', { class: 'cs-chars' });
    for (const c of rules.CHARACTERISTICS) {
      const hf = halves();
      updates.push(() => hf.set(sheet.chars[c.id]));
      grid.append(h('label', { class: 'cs-char' },
        h('span', { class: 'cs-char-head' }, h('b', { text: c.short }), h('small', { text: c.name })),
        h('span', { class: 'cs-char-line' }, number(`char:${c.id}`, sheet.chars[c.id], c.name), hf.el)));
    }
    const move = h('b', { class: 'cs-fixed' });
    updates.push(() => { move.textContent = rules.derived(sheet).move ?? '—'; });
    grid.append(h('div', { class: 'cs-char is-fixed' },
      h('span', { class: 'cs-char-head' }, h('b', { text: 'MOV' }), h('small', { text: 'Movimento' })),
      h('span', { class: 'cs-char-line' }, move)));
    return section('Características', grid, note('Ao lado de cada valor, a metade e o quinto. O Movimento sai da FOR, da DES, do TAM e da idade.'));
  }

  // PV, SAN, Sorte e PM: o valor atual (o da mesa) e o máximo, que sai da ficha.
  function pools() {
    const grid = h('div', { class: 'cs-pools' });
    for (const c of list) {
      const input = number(`cur:${c.id}`, null, `${c.name}, valor atual`), max = h('span', { class: 'cs-max' }), sub = h('small', { class: 'cs-sub' });
      updates.push(() => {
        const now = values()[c.id], made = rules.sheetCounters(sheet)[c.id], limit = made?.max ?? now?.max ?? null;
        max.textContent = limit === null ? '' : `de ${limit}`;
        input.disabled = limit === null;
        input.placeholder = made?.start != null ? String(made.start) : '—';
        if (document.activeElement !== input) input.value = now ? String(now.cur) : '';
        if (c.id === 'san') {
          const start = rules.derived(sheet).sanStart;
          sub.textContent = start === null ? '' : `inicial ${start}`;
        }
      });
      grid.append(h('label', { class: 'cs-pool' },
        h('span', { class: 'cs-char-head' }, h('b', { text: c.short }), c.short !== c.name ? h('small', { text: c.name }) : null),
        h('span', { class: 'cs-pool-line' }, input, max), sub));
    }
    const stats = h('div', { class: 'cs-stats' });
    const cells = rules.combat(sheet).map(([name]) => {
      const v = h('b');
      stats.append(h('span', { class: 'cs-stat' }, h('small', { text: name }), v));
      return v;
    });
    updates.push(() => rules.combat(sheet).forEach(([, v], i) => { cells[i].textContent = v ?? '—'; }));
    return section('Valores', grid,
      note('O máximo sai das características (a SAN máxima é 99 menos o Mythos de Cthulhu). Escreva a Sorte rolada; o resto começa sozinho, e o atual muda no jogo.'),
      h('h2', { class: 'cs-title', text: 'Combate' }), stats);
  }

  function skills() {
    const formula = h('select', { class: 'cs-formula', 'data-k': 'occ:formula', 'aria-label': 'Fórmula dos pontos de ocupação' },
      rules.OCCUPATION.map(f => h('option', { value: f.id, text: f.name })));
    formula.value = sheet.occupation.formula;
    const own = number('occ:points', sheet.occupation.points, 'Pontos de ocupação');
    own.maxLength = 4;
    const occupation = h('b'), personal = h('b'), spent = h('b'), left = h('span', { class: 'cs-left' });
    updates.push(() => {
      const p = rules.points(sheet), other = p.formula.id === 'other', rest = p.total - p.spent;
      own.hidden = !other;
      occupation.hidden = other;
      occupation.textContent = p.occupation ?? '—';
      personal.textContent = p.personal ?? '—';
      spent.textContent = `${p.spent} / ${p.total}`;
      left.textContent = rest >= 0 ? `sobram ${rest}` : `passou ${-rest}`;
      left.classList.toggle('is-over', rest < 0);
    });
    const pointsBox = h('div', { class: 'cs-points' },
      h('span', { class: 'cs-points-name' }, 'Ocupação', formula), h('span', { class: 'cs-points-value' }, own, occupation),
      h('span', { class: 'cs-points-name', text: 'Interesse pessoal (INT\u00a0×\u00a02)' }), h('span', { class: 'cs-points-value' }, personal),
      h('span', { class: 'cs-points-name', text: 'Distribuídos' }), h('span', { class: 'cs-points-value' }, spent, left));

    const rows = h('div', { class: 'cs-skills' }, rules.skillRows(sheet).map(skillRow));
    const add = h('select', { class: 'cs-add', 'data-k': 'add', 'aria-label': 'Adicionar perícia' }, h('option', { value: '', text: '＋ Adicionar perícia' }));
    const groups = new Map();
    rules.EXTRAS.forEach((e, i) => {
      if (e.era && e.era !== sheet.era) return;
      if (!groups.has(e.group)) add.append(groups.set(e.group, h('optgroup', { label: e.group })).get(e.group));
      groups.get(e.group).append(h('option', { value: String(i), text: e.label }));
    });
    return section('Perícias',
      note('Em branco, a perícia fica com o valor inicial. Os pontos distribuídos são o que passa do inicial (o Mythos de Cthulhu não conta). A caixinha marca a perícia usada com sucesso, para a evolução.'),
      pointsBox, rows, add);
  }

  function skillRow({ skill, extra, entry }) {
    const item = skill || extra, k = skill ? `skill:${skill.id}` : `extra:${extra.id}`;
    const entryOf = () => (skill ? sheet.skills[skill.id] : extra);
    const baseOf = () => (skill ? rules.baseOf(skill, sheet.chars) : extra.base);
    const title = rules.nameWith(item, entry?.spec) || 'perícia';
    const check = item.noCheck ? h('span') : h('input', {
      type: 'checkbox', class: 'cs-check', 'data-k': `${k}:check`, checked: !!entry?.check, 'aria-label': `${title}: usada com sucesso`
    });
    let name;
    if (extra?.custom) {
      name = h('span', { class: 'cs-skill-name' },
        text(`${k}:name`, extra.name, 'Nome da perícia', { maxLength: rules.MAX_SKILL, placeholder: 'nome da perícia' }));
    } else {
      name = h('span', { class: 'cs-skill-name' },
        h('span', { class: 'cs-skill-label' }, item.split ? item.stem || item.name : item.name, ' ',
          h('small', { text: skill ? rules.baseText(skill) : rules.pct(extra.base) })),
        item.split ? text(`${k}:spec`, entry?.spec, `${item.stem || item.name}: especialidade`, {
          class: 'cs-text cs-spec', maxLength: rules.MAX_SPEC, placeholder: 'especialidade', list: skill?.specs ? `cs-specs-${skill.id}` : undefined
        }) : null);
    }
    const value = number(`${k}:value`, entry?.value, `${title}: valor`), hf = halves();
    updates.push(() => {
      const base = baseOf();
      value.placeholder = base === null ? '—' : String(base);
      hf.set(rules.valueOf(entryOf(), base));
    });
    const remove = extra ? h('button', { type: 'button', class: 'cs-remove', 'data-remove': extra.id, 'aria-label': `Tirar ${title}`, text: '×' }) : h('span');
    return h('div', { class: `cs-skill${extra ? ' is-extra' : ''}` }, check, name, value, hf.el, remove);
  }

  function actions() {
    const rec = record();
    return h('div', { class: 'cs-section cs-actions' },
      h('div', { class: 'cs-action-row' },
        h('button', { type: 'button', class: 'sheet-save is-quiet', 'data-act': 'export', disabled: !rec, text: 'Salvar em arquivo' }),
        h('button', { type: 'button', class: 'sheet-save is-quiet', 'data-act': 'import', text: 'Abrir arquivo' })),
      rules.toPdf ? h('button', { type: 'button', class: 'sheet-save is-quiet', 'data-act': 'pdf', disabled: !rec, text: 'Salvar em PDF' }) : null,
      h('button', { type: 'button', class: 'sheet-save is-danger', 'data-act': 'delete', text: rec ? 'Apagar esta ficha' : 'Limpar a ficha nova' }),
      note('A ficha fica guardada neste aparelho, ligada ao nome do investigador. Para levar para outro aparelho, salve em arquivo e abra lá; o arquivo também pode ser mudado fora do app.'
        + (rules.toPdf ? ' O PDF é para ler fora do app e imprimir: o app não abre o PDF de volta.' : '')));
  }

  /* ------------------------------------------------------------ a ficha e os valores da mesa */
  // Mostra a ficha de um investigador (k: a chave do nome), ou uma ficha nova (k vazio).
  function show(k) {
    commit();
    key = k && saved.characters[k] && typeof saved.characters[k] === 'object' ? k : '';
    const rec = record();
    draft = rec ? null : { name: '', sheet: rules.emptySheet(), counters: {} };
    if (rec?.sheet) rec.sheet = rules.cleanSheet(rec.sheet);
    sheet = rec ? rec.sheet || rules.emptySheet() : draft.sheet;
    synced = rules.sheetCounters(sheet);
    dirty = false;
    if (rec?.sheet) follow(null);   // os valores podem ter mudado na mesa, fora da ficha
    if (key) saved.lastSheet = key;
    build();
  }

  // Os valores da mesa acompanham a ficha (veja followSheet, no tema); quem usa é avisado se mudaram.
  function follow(before, force = false) {
    const target = holder(), was = JSON.stringify(values()), after = rules.sheetCounters(sheet);
    target.counters = cleanCounters(ids, rules.followSheet(values(), before, after));
    synced = after;
    if (key && (force || JSON.stringify(target.counters) !== was)) onCounters(key);
  }

  // Ao terminar um campo (e ao fechar): guarda a ficha e faz os valores da mesa acompanharem. Os
  // valores não acompanham a cada letra: escrevendo CON 55, a CON 5 do meio do caminho baixaria o PV.
  // Um investigador sem ficha ganha uma na primeira mudança; a ficha nova fica guardada quando ganha
  // um nome.
  function commit() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (!sheet) return;
    const rec = record();
    if (rec && !rec.sheet) {
      if (!dirty) return;
      rec.sheet = sheet;
    }
    follow(synced);
    if (rec) save();
  }

  // Escrevendo: a ficha é guardada de tempos em tempos, sem mexer nos valores da mesa.
  function later() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = 0;
      const rec = record();
      if (!rec) return;
      rec.sheet ||= sheet;
      save();
    }, SAVE_WAIT);
  }

  // Um campo da ficha (não os valores da mesa) → a ficha. false: o campo não é da ficha.
  function read(t, k) {
    const [kind, id, field] = k.split(':');
    const n = t.value === '' ? null : Number(t.value);
    const edit = e => {
      if (field === 'value') n === null ? delete e.value : (e.value = n);
      else if (field === 'check') t.checked ? (e.check = true) : delete e.check;
      else if (field === 'spec') t.value.trim() ? (e.spec = t.value.trim()) : delete e.spec;
      else if (field === 'name') e.name = t.value.trim();
      return e;
    };
    if (kind === 'info') t.value.trim() ? (sheet.info[id] = t.value.trim()) : delete sheet.info[id];
    else if (kind === 'char') n === null ? delete sheet.chars[id] : (sheet.chars[id] = n);
    else if (kind === 'skill') {
      const e = edit({ ...sheet.skills[id] });
      if (Object.keys(e).length) sheet.skills[id] = e;
      else delete sheet.skills[id];
    } else if (kind === 'extra') {
      const e = sheet.extra.find(x => x.id === id);
      if (!e) return false;
      edit(e);
    } else if (kind === 'occ') {
      if (id === 'formula') sheet.occupation.formula = t.value;
      else n === null ? delete sheet.occupation.points : (sheet.occupation.points = n);
    } else return false;
    dirty = true;
    return true;
  }

  // O valor atual de PV, SAN, Sorte ou PM, escrito na ficha: vale ao terminar o campo, como na folha
  // dos valores (escrevendo 12, o 1 do meio do caminho não vai para a mesa).
  function setCurrent(id, t) {
    const now = values(), made = rules.sheetCounters(sheet)[id], max = made?.max ?? now[id]?.max ?? null;
    if (max === null) return;
    if (t.value === '') {
      if (made && made.start === null) delete now[id];   // a Sorte apagada fica sem valor
      else return void (t.value = now[id] ? String(now[id].cur) : '');   // o PV, a SAN e o PM não ficam vazios
    } else {
      now[id] = { max, cur: Math.min(Number(t.value), max) };
      t.value = String(now[id].cur);
    }
    holder().counters = now;
    dirty = true;
    commit();
    if (key) onCounters(key);
    refresh();
  }

  // O nome: liga a ficha ao investigador. Uma ficha nova ganha um lugar; uma guardada muda de nome
  // (fora da mesa: na mesa, o nome é o dela e não muda).
  function rename(t) {
    const rec = record(), name = rules.cleanText(t.value, MAX_NAME);
    t.value = name || (rec ? rec.name : '');
    if (!name) return void (rec && say('O nome não pode ficar vazio.'));
    const k = characterKey(name), other = saved.characters[k];
    if (rec && k === key) {
      if (rec.name !== name) {
        rec.name = name;
        save();
        renderEnds();
      }
      return;
    }
    if (other?.sheet || (rec && k === playingKey())) {
      say(`Já existe uma ficha de ${other?.name || name} neste aparelho.`);
      t.value = rec ? rec.name : draft.name;
      return;
    }
    if (rec) {
      delete saved.characters[key];
      rec.name = name;
      saved.characters[k] = rec;   // se a chave nova só tinha valores de mesas antigas, sem ficha, ficam os desta
      if (characterKey(saved.name) === key) saved.name = name;   // o nome que a folha de entrar na mesa sugere
      key = k;
    } else {
      const target = other && typeof other === 'object' ? other : (saved.characters[k] = {});
      target.name = name;
      target.sheet = sheet;
      // os valores de uma mesa em que o investigador já esteve continuam; os desta ficha completam
      target.counters = { ...cleanCounters(ids, draft.counters), ...cleanCounters(ids, target.counters) };
      key = k;
      draft = null;
      follow(null, k === playingKey());
    }
    saved.lastSheet = key;
    save();
    renderEnds();
    say(`Ficha de ${name} guardada neste aparelho.`);
  }

  function addSkill(select) {
    const template = rules.EXTRAS[Number(select.value)];
    select.value = '';
    if (!template) return;
    const extra = rules.addExtra(sheet, template);
    if (!extra) return say(`São no máximo ${rules.MAX_EXTRAS} perícias a mais.`);
    dirty = true;
    commit();
    build(true);
    const field = body.querySelector(`[data-k="extra:${extra.id}:${extra.custom ? 'name' : extra.split ? 'spec' : 'value'}"]`);
    field?.scrollIntoView({ block: 'center' });
    field?.focus({ preventScroll: true });
  }

  function removeExtra(id) {
    const extra = sheet.extra.find(e => e.id === id);
    if (!extra) return;
    if ((Number.isInteger(extra.value) || extra.spec || (extra.custom && extra.name)) && !confirm(`Tirar ${rules.extraName(extra)} da ficha?`)) return;
    sheet.extra = sheet.extra.filter(e => e !== extra);
    dirty = true;
    commit();
    build(true);
  }

  function setEra(id) {
    if (id === sheet.era) return;
    sheet.era = id;
    dirty = true;
    commit();
    build(true);
  }

  function removeSheet() {
    const rec = record();
    if (!rec) return show('');   // a ficha nova volta a ficar em branco
    const k = key, mine = k === playingKey();
    if (!confirm(`Apagar a ficha de ${rec.name}? Não dá para desfazer.${mine ? ' Os valores da mesa continuam.' : ''}`)) return;
    delete rec.sheet;
    if (!mine && characterKey(saved.name) !== k) delete saved.characters[k];
    if (saved.lastSheet === k) delete saved.lastSheet;
    save();
    if (mine) onCounters(k);   // os máximos voltam a ser escritos à mão
    sheet = null;              // nada a guardar desta ficha
    show(mine ? k : firstKey());
    say('Ficha apagada.');
  }

  /* ------------------------------------------------------------ o arquivo e o PDF */
  function exportFile() {
    const rec = record();
    if (!rec) return;
    commit();
    deliver(new File([rules.toMarkdown({ name: rec.name, sheet, counters: values() })], rules.fileName(rec.name), { type: 'text/markdown' }));
  }

  async function exportPdf(button) {
    const rec = record();
    if (!rec || making) return;
    commit();
    const label = button.textContent;
    making = button.disabled = true;
    button.textContent = 'Preparando o PDF…';
    try {
      await onScreen();
      const blob = await rules.toPdf({ name: rec.name, sheet, counters: values() });
      await deliver(new File([blob], rules.fileName(rec.name, 'pdf'), { type: 'application/pdf' }));
    } catch (e) {
      console.error(e);
      say('Não deu para fazer o PDF. Tente de novo.');
    }
    making = button.disabled = false;
    button.textContent = label;
  }

  // Salva um arquivo: no iPhone e no iPad, pelo compartilhar do sistema ("Salvar em Arquivos",
  // "Imprimir"…); nos outros aparelhos, nos downloads.
  async function deliver(file) {
    if (APPLE_TOUCH && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        waited = false;
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
        // o compartilhar só abre logo depois de um toque: se o PDF demorou (as letras são baixadas na
        // primeira vez), pede outro, e aí ele sai na hora
        if (e.name === 'NotAllowedError' && !waited) {
          waited = true;
          return say('Pronto! Toque de novo para salvar.');
        }
      }
    }
    const url = URL.createObjectURL(file);
    const a = h('a', { href: url, download: file.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    say(`Salvo nos downloads: ${file.name}`);
  }

  async function importFile(file) {
    let read;
    try {
      if (file.size > MAX_FILE) throw new Error('grande');
      read = rules.fromMarkdown(await file.text());
    } catch (e) {
      return say('Esse arquivo não parece uma ficha do app.');
    }
    commit();
    const k = read.name ? characterKey(read.name) : '', other = k ? saved.characters[k] : null;
    if (!k) {   // sem nome: vira uma ficha nova, que ganha um nome aqui
      sheet = null;
      show('');
      draft.sheet = sheet = read.sheet;
      draft.counters = cleanCounters(ids, read.counters);
      synced = rules.sheetCounters(sheet);
      follow(null);
      build();
      return say('Ficha aberta do arquivo. Escreva o nome do investigador para guardá-la.');
    }
    if (other?.sheet && !confirm(`Já existe uma ficha de ${other.name} neste aparelho. Trocar pela do arquivo?`)) return;
    const target = other && typeof other === 'object' ? other : (saved.characters[k] = {});
    if (!(k === playingKey() && target.name)) target.name = read.name;   // na mesa, fica o nome da mesa
    target.sheet = read.sheet;
    target.counters = { ...cleanCounters(ids, target.counters), ...cleanCounters(ids, read.counters) };
    key = k;
    draft = null;
    sheet = target.sheet;
    dirty = true;
    follow(null, true);
    saved.lastSheet = k;
    save();
    build();
    say(`Ficha de ${target.name} aberta do arquivo.`);
  }

  /* ------------------------------------------------------------ abrir e fechar */
  // A ficha que abre: a do investigador da mesa; senão, a última vista, a do nome usado na última
  // mesa, ou a primeira guardada; sem nenhuma, uma ficha nova.
  function firstKey() {
    const ok = k => !!k && !!saved.characters[k] && typeof saved.characters[k] === 'object';
    const last = saved.lastSheet, used = characterKey(saved.name);
    if (ok(last) && saved.characters[last].sheet) return last;
    if (ok(used)) return used;
    return Object.keys(saved.characters).find(k => ok(k) && saved.characters[k].sheet) || '';
  }

  // O papel do tema, se ele tem um: pintado uma vez, na primeira vez que a ficha abre, e só depois de
  // ela já estar na tela, para um celular lento não demorar a abri-la.
  async function paint() {
    if (painted || !rules.paper) return;
    painted = true;
    await onScreen();
    for (const [name, url] of Object.entries(rules.paper())) card.style.setProperty(`--paper-${name}`, url);
  }

  function open() {
    unlock();
    const mine = playingKey();
    if (mine && saved.characters[mine]) {
      if (key !== mine || !sheet) show(mine);
      else build(true);
    } else if (!sheet || (key && !record())) {
      show(firstKey());
    } else {
      build(true);   // a ficha que estava aberta, com os valores em dia
    }
    panel.hidden = false;
    fit();
    paint();
    if (matchMedia('(pointer: fine)').matches) $('btnCloseChar').focus({ preventScroll: true });
  }

  function close() {
    if (panel.hidden) return;
    const active = document.activeElement;
    if (active && body.contains(active)) active.blur();   // o campo em uso vale
    commit();
    panel.hidden = true;
    for (const p of ['top', 'bottom', 'height']) panel.style.removeProperty(p);
  }

  // A mesa mudou (entrou, saiu ou acabou) com a ficha aberta: o "· na mesa" e o nome travado ficam
  // em dia, e o campo em uso continua em uso.
  function update() {
    if (panel.hidden) return;
    const active = document.activeElement, k = active && body.contains(active) ? active.dataset.k : null;
    build(true);
    if (k) body.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  }

  function say(text) {
    message.textContent = text;
    message.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => { message.hidden = true; }, MESSAGE_TIME);
  }

  // A ficha ocupa só a parte da tela que se vê: com o teclado do celular aberto, ela encolhe acima
  // dele, e o campo em uso continua à vista.
  const view = window.visualViewport;
  function fit() {
    if (panel.hidden || !view) return;
    panel.style.top = `${Math.round(view.offsetTop)}px`;
    panel.style.bottom = 'auto';
    panel.style.height = `${Math.round(view.height)}px`;
  }
  function keepInView() {
    const a = document.activeElement;
    if (!panel.hidden && a && body.contains(a) && a.matches('input, select')) a.scrollIntoView({ block: 'nearest' });
  }
  view?.addEventListener('resize', () => { fit(); keepInView(); });
  view?.addEventListener('scroll', fit);

  /* ------------------------------------------------------------ os toques */
  body.addEventListener('input', ev => {
    const t = ev.target, k = t.dataset?.k;
    if (!k) return;
    if (t.inputMode === 'numeric') {
      const digits = t.value.replace(/\D+/g, '');
      if (digits !== t.value) t.value = digits;
    }
    if (read(t, k)) {
      later();
      refresh();
    }
  });
  body.addEventListener('change', ev => {
    const t = ev.target, k = t.dataset?.k;
    if (!k) return;
    if (k === 'pick') return show(t.value);
    if (k === 'add') return addSkill(t);
    if (k === 'name') return rename(t);
    if (k.startsWith('cur:')) return setCurrent(k.slice(4), t);
    if (t.matches('.cs-text')) t.value = rules.cleanText(t.value, t.maxLength > 0 ? t.maxLength : 60);
    read(t, k);
    commit();
    refresh();
  });
  body.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    unlock();
    if (b.dataset.era) setEra(b.dataset.era);
    else if (b.dataset.remove) removeExtra(b.dataset.remove);
    else if (b.dataset.act === 'export') exportFile();
    else if (b.dataset.act === 'pdf') exportPdf(b);
    else if (b.dataset.act === 'import') fileInput.click();
    else if (b.dataset.act === 'delete') removeSheet();
  });
  // o Enter do teclado passa para o próximo campo
  body.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || !ev.target.matches('input:not([type="checkbox"])')) return;
    ev.preventDefault();
    const fields = [...body.querySelectorAll('input:not([type="checkbox"]):not([readonly]):not([disabled])')].filter(f => f.offsetParent);
    const next = fields[fields.indexOf(ev.target) + 1];
    if (next) next.focus();
    else ev.target.blur();
  });
  body.addEventListener('focusin', () => setTimeout(keepInView, 350));   // depois que o teclado abriu
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file) importFile(file);
  });
  // o app saindo da tela no meio de uma escrita: guarda o que já foi escrito
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !dirty) return;
    clearTimeout(saveTimer);
    saveTimer = 0;
    const rec = record();
    if (!rec) return;
    rec.sheet ||= sheet;
    save();
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !panel.hidden) close(); });
  $('btnSheet').addEventListener('click', open);
  $('btnCloseChar').addEventListener('click', close);
  closeOnBackdrop(panel, close);
  // as sugestões de especialidade (Ciência: Química, Física…)
  for (const s of rules.SKILLS) {
    if (s.specs) panel.append(h('datalist', { id: `cs-specs-${s.id}` }, s.specs.map(v => h('option', { value: v }))));
  }
  $('btnSheet').hidden = false;

  return { open, close, update };
}
