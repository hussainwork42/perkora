import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownerTr } from '../../src/shared/i18n/owner-tr';
import { lookupTr, ownerText, withRenderLocale } from '../../src/shared/i18n/owner';
import { L } from '../../src/ui/L';

test('every Turkish owner-screen entry keeps only placeholders that the English text has', () => {
  for (const [en, tr] of Object.entries(ownerTr)) {
    assert.ok(tr.trim().length > 0, `empty translation for “${en}”`);
    const have = new Set(en.match(/\{\w+\}/g) ?? []);
    for (const p of tr.match(/\{\w+\}/g) ?? []) assert.ok(have.has(p), `“${tr}” uses ${p}, which “${en}” does not have`);
  }
});

test('text built elsewhere is matched by template, and unknown text stays as it is', () => {
  assert.equal(lookupTr('Reward added to 3 cards.'), 'Ödül 3 karta eklendi.');
  assert.equal(lookupTr('+1 stamp for a qualifying purchase'), 'Alışveriş için +1 damga');
  assert.equal(lookupTr('Reversal: Undone at the counter right after it was added'), 'Geri alma: Eklendikten hemen sonra kasada geri alındı');
  // café data inside a template is not translated
  assert.equal(lookupTr('Card completed: Free Regular Coffee unlocked'), 'Kart tamamlandı: Free Regular Coffee kazanıldı');
  assert.equal(lookupTr('Something nobody wrote down'), null);
  assert.equal(ownerText('en', 'Colours updated.'), 'Colours updated.');
  assert.equal(ownerText('tr', 'Colours updated.'), 'Renkler güncellendi.');
});

test('L uses the language of the page being rendered', () => {
  assert.equal(L('Overview'), 'Overview');
  assert.equal(withRenderLocale('tr', () => L('Overview')), 'Genel bakış');
  assert.equal(withRenderLocale('tr', () => L('Hello, {0}', { 0: 'Ayşe' })), 'Merhaba, Ayşe');
  assert.equal(L('Overview'), 'Overview', 'the language is restored after rendering');
});
