// Testes da ficha do investigador, sem navegador: node --test tests/
// As contas (src/themes/arkham/sheet.js) e o arquivo em Markdown (sheet-file.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/themes/arkham/sheet.js';
import { toMarkdown, fromMarkdown, fileName } from '../src/themes/arkham/sheet-file.js';

const extra = (sheet, name, fields = {}) => Object.assign(S.addExtra(sheet, S.EXTRAS.find(e => e.name === name)), fields);

test('Dano Extra e Corpo, pela soma de FOR e TAM', () => {
  const at = sum => { const b = S.damageBonus(sum); return `${b.damage} ${b.build}`; };
  assert.equal(at(2), '−2 -2');
  assert.equal(at(64), '−2 -2');
  assert.equal(at(65), '−1 -1');
  assert.equal(at(84), '−1 -1');
  assert.equal(at(85), 'Nenhum 0');
  assert.equal(at(124), 'Nenhum 0');
  assert.equal(at(125), '+1d4 1');
  assert.equal(at(164), '+1d4 1');
  assert.equal(at(165), '+1d6 2');
  assert.equal(at(204), '+1d6 2');
  assert.equal(at(205), '+2d6 3');
  assert.equal(at(284), '+2d6 3');
  assert.equal(at(285), '+3d6 4');
  assert.equal(at(365), '+4d6 5');
});

test('Movimento: FOR e DES contra TAM, e a idade', () => {
  assert.equal(S.movement(40, 50, 60), 7);
  assert.equal(S.movement(70, 65, 60), 9);
  assert.equal(S.movement(60, 50, 60), 8);   // FOR igual ao TAM não é menor
  assert.equal(S.movement(70, 50, 60), 8);
  assert.equal(S.movement(70, 70, 60, 39), 9);
  assert.equal(S.movement(70, 70, 60, 40), 8);
  assert.equal(S.movement(70, 70, 60, 49), 8);
  assert.equal(S.movement(70, 70, 60, 50), 7);
  assert.equal(S.movement(70, 70, 60, 80), 4);
  assert.equal(S.movement(70, 70, 60, 95), 4);   // até 5 a menos
});

test('PV, PM e SAN saem das características e do Mythos', () => {
  const sheet = S.emptySheet();
  assert.deepEqual(S.sheetCounters(sheet), { hp: null, san: null, luck: { max: 99, start: null }, mp: null });
  sheet.chars = { con: 50, siz: 65, pow: 56, str: 50 };
  sheet.info.age = '42';
  let d = S.derived(sheet);
  assert.equal(d.hp, 11);           // (50 + 65) / 10, para baixo
  assert.equal(d.mp, 11);           // 56 / 5, para baixo
  assert.equal(d.sanStart, 56);
  assert.equal(d.sanMax, 99);
  assert.equal(d.damage, 'Nenhum');   // FOR + TAM = 115
  sheet.skills.mythos = { value: 4 };
  d = S.derived(sheet);
  assert.equal(d.sanMax, 95);
  assert.equal(d.move, null);       // falta a DES
  assert.deepEqual(S.sheetCounters(sheet).san, { max: 95, start: 56 });
});

test('as perícias de cada época', () => {
  const names = (era, skills) => S.skillsFor(era, skills).map(s => s.id);
  assert.ok(names('1920').includes('ride'));
  assert.ok(!names('1920').includes('electronics') && !names('1920').includes('computer'));
  assert.ok(names('moderna').includes('electronics') && names('moderna').includes('computer'));
  assert.ok(!names('moderna').includes('ride'));
  assert.ok(names('moderna', { ride: { value: 40 } }).includes('ride'));          // Cavalgar escrita continua à vista
  assert.ok(!names('1920', { computer: { value: 40 } }).includes('computer'));    // Usar Computadores não existe em 1920
  assert.equal(S.SKILLS.find(s => s.id === 'swim').base, 20);                     // a lista do livro, e não a ficha impressa
  assert.equal(S.SKILLS.find(s => s.id === 'history').base, 5);
  assert.equal(S.SKILLS.find(s => s.id === 'psychology').base, 10);
  assert.ok(S.extrasFor('moderna').some(e => e.name === 'Cavalgar'));
  assert.ok(!S.extrasFor('1920').some(e => e.name === 'Cavalgar'));
});

test('pontos de perícia: ocupação, interesse pessoal e distribuídos', () => {
  const sheet = S.emptySheet('1920');
  sheet.chars = { edu: 70, dex: 60, int: 65 };
  sheet.skills = {
    listen: { value: 50 },        // +30
    dodge: { value: 45 },         // metade da DES é 30: +15
    mythos: { value: 10 },        // não conta
    credit: { value: 40 },        // +40 (comprado com os pontos de ocupação)
    ownLanguage: { value: 70 },   // igual à EDU: +0
    stealth: { value: 10 },       // abaixo do inicial: não desconta
    computer: { value: 50 }       // não existe em 1920
  };
  extra(sheet, 'Lutar (Espadas)', { value: 35 });   // +15
  let p = S.points(sheet);
  assert.equal(p.occupation, 280);
  assert.equal(p.personal, 130);
  assert.equal(p.total, 410);
  assert.equal(p.spent, 100);
  sheet.occupation = { formula: 'dex' };
  assert.equal(S.points(sheet).occupation, 260);
  sheet.occupation = { formula: 'other' };
  p = S.points(sheet);
  assert.equal(p.occupation, null);
  assert.equal(p.total, 130);
  sheet.occupation.points = 300;
  assert.equal(S.points(sheet).total, 430);
});

test('os valores da mesa acompanham a ficha', () => {
  const after = { hp: { max: 12, start: 12 }, san: { max: 99, start: 60 }, luck: { max: 99, start: null }, mp: { max: 12, start: 12 } };
  // ficha nova: cada valor começa no inicial; a Sorte espera ser escrita
  assert.deepEqual(S.followSheet({}, null, after), { hp: { max: 12, cur: 12 }, san: { max: 99, cur: 60 }, mp: { max: 12, cur: 12 } });
  // corrigindo a ficha ainda no começo: acompanha
  const before = after, next = { ...after, hp: { max: 13, start: 13 }, san: { max: 99, start: 65 } };
  assert.deepEqual(S.followSheet({ hp: { max: 12, cur: 12 }, san: { max: 99, cur: 60 } }, before, next),
    { hp: { max: 13, cur: 13 }, san: { max: 99, cur: 65 }, mp: { max: 12, cur: 12 } });   // o PM ainda não existia: começa cheio
  // no meio do jogo: o atual fica onde está
  assert.deepEqual(S.followSheet({ hp: { max: 12, cur: 8 }, san: { max: 99, cur: 52 } }, before, next),
    { hp: { max: 13, cur: 8 }, san: { max: 99, cur: 52 }, mp: { max: 12, cur: 12 } });
  // valores escritos à mão antes da ficha: o máximo vem da ficha; o PV cheio continua cheio
  assert.deepEqual(S.followSheet({ hp: { max: 11, cur: 11 }, san: { max: 60, cur: 60 }, luck: { max: 60, cur: 45 } }, null, after),
    { hp: { max: 12, cur: 12 }, san: { max: 99, cur: 60 }, luck: { max: 99, cur: 45 }, mp: { max: 12, cur: 12 } });
  // o máximo que diminui leva o atual junto
  assert.deepEqual(S.followSheet({ san: { max: 99, cur: 70 } }, after, { ...after, san: { max: 60, start: 60 } }).san, { max: 60, cur: 60 });
  // sem o valor na ficha (falta uma característica), fica como está
  assert.deepEqual(S.followSheet({ hp: { max: 11, cur: 4 } }, null, { hp: null }), { hp: { max: 11, cur: 4 } });
});

test('a ficha guardada ou lida de fora fica só com o que vale', () => {
  const s = S.cleanSheet({
    era: 'xx', info: { player: '  Ana   Maria ', age: 'quarenta', sex: 42 }, chars: { str: 50, dex: -5, int: 1000, con: '50', foo: 3 },
    skills: { listen: { value: 50, check: 'yes', spec: 'x' }, mythos: { value: 5, check: true }, science: { spec: '  Química  ' }, nope: { value: 1 } },
    extra: [{ id: 'x1', name: 'A', base: 5 }, { id: 'x1', name: 'B', base: 5 }, { name: '', base: 1 }, { name: '', base: 1, custom: true },
      { name: 'C', base: -1 }, 'lixo'],
    occupation: { formula: 'other', points: 300 }
  });
  assert.equal(s.era, '1920');
  assert.deepEqual(s.info, { player: 'Ana Maria' });
  assert.deepEqual(s.chars, { str: 50 });
  assert.deepEqual(s.skills, { listen: { value: 50 }, mythos: { value: 5 }, science: { spec: 'Química' } });
  assert.deepEqual(s.extra.map(e => `${e.id} ${e.name}`), ['x1 A', 'x2 B', 'x3 ']);
  assert.deepEqual(s.occupation, { formula: 'other', points: 300 });
  assert.deepEqual(S.cleanSheet('lixo'), S.emptySheet());
});

function sample() {
  const sheet = S.emptySheet('moderna');
  sheet.info = { player: 'Weberson', occupation: 'Antiquário', age: '42', residence: 'Arkham' };
  sheet.chars = { str: 50, dex: 60, int: 65, con: 55, app: 45, pow: 70, siz: 65, edu: 75 };
  sheet.skills = {
    listen: { value: 50, check: true },
    dodge: { value: 45 },
    science: { value: 41, spec: 'Química' },
    otherLanguage: { value: 31, spec: 'Inglês' },
    pilot: { spec: 'Aeronave' },
    computer: { value: 35 },
    mythos: { value: 4 },
    credit: { value: 40 }
  };
  extra(sheet, 'Lutar (Espadas)', { value: 40 });
  extra(sheet, 'Língua (Outra)', { spec: 'Latim', value: 21, check: true });
  extra(sheet, '', { name: 'Cartografia', value: 30 });   // "Outra perícia…": o nome escrito à mão
  extra(sheet, 'Ciência (Física)', { value: 11 });
  sheet.occupation = { formula: 'dex' };
  return S.cleanSheet(sheet);
}
const counters = { hp: { max: 12, cur: 9 }, san: { max: 95, cur: 60 }, luck: { max: 99, cur: 55 }, mp: { max: 14, cur: 14 } };

test('Markdown: a ficha vai e volta igual', () => {
  const sheet = sample();
  const text = toMarkdown({ name: 'Ana Souza', sheet, counters });
  assert.match(text, /^# Ana Souza$/m);
  assert.match(text, /^\| PV \(Pontos de Vida\) \| 12 \| 9 \|$/m);
  assert.match(text, /^\| Escutar \| 50 \| 25 \| 10 \| 20 \| x \|$/m);
  assert.match(text, /^\| Ciência \(Química\) \| 41 \| 20 \| 8 \| 1 \|  \|$/m);
  assert.match(text, /^\| Dano Extra \| Nenhum \|$/m);
  assert.match(text, /^\| Ocupação \(EDU × 2 \+ DES × 2\) \| 270 \|$/m);
  const back = fromMarkdown(text);
  assert.equal(back.name, 'Ana Souza');
  assert.deepEqual(back.sheet, sheet);
  assert.deepEqual(back.counters, counters);
  assert.deepEqual(fromMarkdown(text.replace(/\n/g, '\r\n')).sheet, sheet);   // arquivo salvo no Windows
});

test('Markdown mudado num editor de texto', () => {
  let text = toMarkdown({ name: 'Ana Souza', sheet: sample(), counters });
  text = text.replace('| FOR (Força) | 50 | 25 | 10 |', '| FOR | 60 |  |  |')
    .replace('| Escutar | 50 |', '| Escutar | 55% |')
    .replace('| Cartografia | 30 | 15 | 6 | 1 |  |', '| Astrologia | 12 | | | 5 | sim |')
    .replace('| SAN (Sanidade) | 95 | 60 |', '| SAN | 95 | 58 |');
  const back = fromMarkdown(text);
  assert.equal(back.sheet.chars.str, 60);
  assert.deepEqual(back.sheet.skills.listen, { value: 55, check: true });
  assert.deepEqual(back.sheet.extra.find(e => e.name === 'Astrologia'), { id: 'x3', name: 'Astrologia', base: 5, custom: true, value: 12, check: true });
  assert.deepEqual(back.counters.san, { max: 95, cur: 58 });

  const mini = fromMarkdown('# João\n\n| Característica | Valor |\n|---|---|\n| FOR | 70 |\n| TAM | 80 |\n\n' +
    '| Perícia | Valor |\n|---|---|\n| Lutar (Espadas) | 50 |\n| Ciência (Biologia) | 30 |\n| Escutar | 20 |\n');
  assert.equal(mini.name, 'João');
  assert.equal(mini.sheet.era, '1920');
  assert.deepEqual(mini.sheet.chars, { str: 70, siz: 80 });
  assert.deepEqual(mini.sheet.skills, { science: { value: 30, spec: 'Biologia' } });   // Escutar 20 é o inicial
  assert.deepEqual(mini.sheet.extra, [{ id: 'x1', name: 'Lutar (Espadas)', base: 20, value: 50 }]);
  assert.deepEqual(mini.counters, {});
});

test('um arquivo que não é ficha', () => {
  assert.throws(() => fromMarkdown('# Lista de compras\n\n- pão\n- café\n'));
  assert.throws(() => fromMarkdown(''));
  assert.equal(fileName('Ana / Souza?'), 'Ana Souza - ficha.md');
  assert.equal(fileName('  '), 'investigador - ficha.md');
  assert.equal(fileName('Ana', 'pdf'), 'Ana - ficha.pdf');
});
