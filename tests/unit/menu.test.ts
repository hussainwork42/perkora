import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupMenu, menuToText, parseMenuPrice, parseMenuText, validateMenuItem, type MenuItem } from '../../src/server/domain/menu';

test('menu prices are read in the ways cafés write them', () => {
  assert.equal(parseMenuPrice('3.50'), 350);
  assert.equal(parseMenuPrice('3,5'), 350);
  assert.equal(parseMenuPrice('€4'), 400);
  assert.equal(parseMenuPrice('4.00 €'), 400);
  assert.equal(parseMenuPrice('120 TL'), 12000);
  assert.equal(parseMenuPrice('₺ 95'), 9500);
  assert.equal(parseMenuPrice(''), null);
  assert.equal(parseMenuPrice('  '), null);
  assert.equal(parseMenuPrice('free'), 'invalid');
  assert.equal(parseMenuPrice('3.555'), 'invalid');
  assert.equal(parseMenuPrice('-2'), 'invalid');
});

test('a pasted menu becomes sections and items, with prices at the end of the line', () => {
  const { items, skipped } = parseMenuText(
    ['Coffee:', 'Espresso 2.50', '• Flat white – 3,50', 'Türk kahvesi ₺80', '', '# Cakes', '- Cheesecake .... 4.5 €', 'Simit', 'Iced latte: 4', 'x'.repeat(90)].join('\n'),
  );
  assert.deepEqual(
    items.map((i) => [i.section, i.name, i.priceMinor]),
    [
      ['Coffee', 'Espresso', 250],
      ['Coffee', 'Flat white', 350],
      ['Coffee', 'Türk kahvesi', 8000],
      ['Cakes', 'Cheesecake', 450],
      ['Cakes', 'Simit', null],
      ['Cakes', 'Iced latte', 400],
    ],
  );
  assert.equal(skipped.length, 1, 'the over-long line is skipped and reported');
});

test('a name that is only a number keeps it as the name, not a price', () => {
  const { items } = parseMenuText('7Up 2.00\n1907');
  assert.deepEqual(
    items.map((i) => [i.name, i.priceMinor]),
    [
      ['7Up', 200],
      ['1907', null],
    ],
  );
});

const item = (id: string, section: string, name: string, priceMinor: number | null, sortOrder: number): MenuItem => ({ id, section, name, description: null, priceMinor, available: true, sortOrder });

test('sections keep the order of their first item, items without a section come first', () => {
  const g = groupMenu([item('1', 'Coffee', 'Espresso', 250, 10), item('2', 'Cakes', 'Cheesecake', 450, 20), item('3', '', 'Water', 100, 30), item('4', 'coffee', 'Latte', 350, 40)]);
  assert.deepEqual(
    g.map((s) => [s.name, s.items.map((i) => i.name)]),
    [
      ['', ['Water']],
      ['Coffee', ['Espresso', 'Latte']],
      ['Cakes', ['Cheesecake']],
    ],
  );
});

test('a menu written out as text reads back the same', () => {
  const items = [item('1', 'Coffee', 'Espresso', 250, 10), item('2', 'Coffee', 'Flat white', 350, 20), item('3', 'Cakes', 'Cheesecake', 16000, 30), item('4', 'Cakes', 'Simit', null, 40)];
  const text = menuToText(items);
  assert.equal(text, 'Coffee:\nEspresso 2.50\nFlat white 3.50\nCakes:\nCheesecake 160\nSimit');
  assert.deepEqual(
    parseMenuText(text).items.map((i) => [i.section, i.name, i.priceMinor]),
    items.map((i) => [i.section, i.name, i.priceMinor]),
  );
});

test('a single menu item is checked before it is saved', () => {
  assert.deepEqual(validateMenuItem({ name: '', price: 'abc' }).errors, { name: 'Enter the name of the item.', price: 'Enter a price like 3.50, or leave it empty.' });
  const ok = validateMenuItem({ name: '  Flat   white ', price: '3,50', section: ' Coffee ', description: '' });
  assert.deepEqual(ok.draft, { section: 'Coffee', name: 'Flat white', description: null, priceMinor: 350 });
});
