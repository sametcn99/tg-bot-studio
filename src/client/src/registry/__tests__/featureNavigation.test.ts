import { expect, test } from 'bun:test';
import { matchesFeature, groupFeatures, featurePath } from '../featureNavigation';
import { MODULES, MINI_APPS_DOCS_ENTRY } from '../modules';
import catalog from '../../i18n/locales/modules.tr.json';

test('menu and catalog accept task phrases, spelling variants and former names', () => {
  expect(matchesFeature({ key: 'welcome', ...catalog.welcome }, 'HOS geldin')).toBe(true);
  expect(matchesFeature({ key: 'broadcast', ...catalog.broadcast }, 'mesaj toplu')).toBe(true);
  expect(matchesFeature({ key: 'crm', ...catalog.crm }, 'Kitle CRM')).toBe(true);
  expect(matchesFeature({ key: 'broadcast', ...catalog.broadcast }, 'kayıt formu')).toBe(false);
});

test('every feature is reachable once and form creation opens the form builder', () => {
  const entries = [...MODULES, MINI_APPS_DOCS_ENTRY];
  const all = groupFeatures(entries).flatMap(([, items]) => items.map((item) => item.key));
  expect(all.length).toBe(entries.length);
  expect(new Set(all)).toEqual(new Set(entries.map((entry) => entry.key)));
  expect(featurePath('bot', 'mini-apps')).toBe('/bots/bot/mini-apps?create=form');
});
