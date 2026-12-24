import { expect, test } from 'vitest';
import { ACHIEVEMENTS, DEFAULT_LOADOUT, equip, HERO_ITEMS, isAllowedLink, isValidLoadout, moderateText } from '../src';

test('the hero catalogue meets the minimum and has no repeated keys', () => {
  expect(HERO_ITEMS.filter((item) => item.price > 0).length).toBeGreaterThanOrEqual(24);
  expect(HERO_ITEMS.filter((item) => item.slot === 'CHARACTER')).toHaveLength(6);
  expect(HERO_ITEMS.filter((item) => item.slot === 'OUTFIT').length).toBeGreaterThanOrEqual(18);
  expect(HERO_ITEMS.filter((item) => item.slot === 'BACKGROUND')).toHaveLength(7);
  expect(new Set(HERO_ITEMS.map((item) => item.sku)).size).toBe(HERO_ITEMS.length);
  expect(ACHIEVEMENTS).toHaveLength(24);
});

test('equipping replaces the item on the same place and toggles it off', () => {
  const cap = equip(DEFAULT_LOADOUT, 'fit-cap');
  const crown = equip(equip(cap, 'fit-crown'), 'fit-glasses');
  expect(crown.outfitSkus).toEqual(['fit-crown', 'fit-glasses']);
  expect(equip(crown, 'fit-crown').outfitSkus).toEqual(['fit-glasses']);
  expect(isValidLoadout(crown)).toBe(true);
  expect(isValidLoadout({ ...crown, outfitSkus: ['fit-cap', 'fit-crown'] })).toBe(false);
  expect(isValidLoadout({ ...crown, characterSku: 'bg-beach' })).toBe(false);
});

test('contact details, unknown links and rude words are flagged; normal texts pass', () => {
  expect(moderateText('Bugun 3 ta masala yechdim, natija 95%!')).toEqual([]);
  expect(moderateText('Menga +998 90 123 45 67 ga yozing')).toEqual(['PHONE']);
  expect(moderateText('telegramim @somebody_01')).toEqual(['HANDLE']);
  expect(moderateText('Kodim: https://youtu.be/demo')).toEqual([]);
  expect(moderateText('qarang https://evil.example/youtube.com')).toEqual(['LINK']);
  expect(moderateText('sen TENTAK ekansan')).toEqual(['WORD']);
  expect(isAllowedLink('https://www.youtube.com/watch?v=x')).toBe(true);
  expect(isAllowedLink('http://youtube.com/x')).toBe(false);
  expect(isAllowedLink('https://notyoutube.com')).toBe(false);
});
