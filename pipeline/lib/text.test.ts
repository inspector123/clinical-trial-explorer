import { describe, expect, it } from 'vitest';
import { clean, compareCodeUnits, decodeEntities, dedupeIgnoringCase, excerpt, slug, type EntityLog } from './text';

describe('decodeEntities', () => {
  it('decodes numeric and the common named entities', () => {
    expect(decodeEntities('Alzheimer&#39;s &#x27;AD&#x27;').text).toBe("Alzheimer's 'AD'");
    expect(decodeEntities('&amp; &lt; &gt; &quot; &apos;').text).toBe('& < > " \'');
  });

  it('decodes text that was encoded twice', () => {
    const result = decodeEntities('antagonists &amp;amp; inhibitors');
    expect(result.text).toBe('antagonists & inhibitors');
    expect(result.decoded).toEqual(['&amp;', '&amp;']);
  });

  it('leaves unknown entities and invalid code points as written, and lists them', () => {
    const result = decodeEntities('a&nbsp;b &#0; &#xD800;');
    expect(result.text).toBe('a&nbsp;b &#0; &#xD800;');
    expect(result.decoded).toEqual([]);
    expect(result.unknown).toEqual(['&nbsp;', '&#0;', '&#xD800;']);
  });
});

describe('clean', () => {
  it('trims, decodes and records the entities it met', () => {
    const log: EntityLog = { decoded: [], unknown: [] };
    expect(clean('  Alzheimer&#39;s Disease ', log)).toBe("Alzheimer's Disease");
    expect(log.decoded).toEqual(['&#39;']);
  });

  it('turns absent and blank values into null', () => {
    expect(clean(undefined)).toBeNull();
    expect(clean('   ')).toBeNull();
  });
});

describe('slug', () => {
  it('makes a lowercase id of letters, digits and hyphens', () => {
    expect(slug('Fred Hutchinson Cancer Center')).toBe('fred-hutchinson-cancer-center');
    expect(slug('National Cancer Institute (NCI)')).toBe('national-cancer-institute-nci');
    expect(slug('AbbVie, Inc.')).toBe('abbvie-inc');
  });

  it('drops accents instead of letters', () => {
    expect(slug('Université de Montréal')).toBe('universite-de-montreal');
  });
});

describe('dedupeIgnoringCase', () => {
  it('removes repeats ignoring case and keeps the first spelling', () => {
    expect(dedupeIgnoringCase(['Pembrolizumab', 'Nivolumab', 'pembrolizumab'])).toEqual(['Pembrolizumab', 'Nivolumab']);
  });
});

describe('compareCodeUnits', () => {
  it('sorts by code unit, the same on every machine', () => {
    expect(['b', 'a', 'B', 'é'].sort(compareCodeUnits)).toEqual(['B', 'a', 'b', 'é']);
  });
});

describe('excerpt', () => {
  it('keeps a short text whole', () => {
    expect(excerpt('A short summary.')).toBe('A short summary.');
  });

  it('removes Markdown escapes and list markers and collapses white space', () => {
    expect(excerpt('Age \\>= 18 \\[PSA\\]\n\n* first item\n  1. nested item')).toBe('Age >= 18 [PSA] first item nested item');
  });

  it('cuts a long text at a word boundary and marks the cut', () => {
    const text = `${'word '.repeat(60)}end`;
    const result = excerpt(text);
    expect(result.length).toBeLessThanOrEqual(240);
    expect(result.endsWith('word…')).toBe(true);
  });

  it('keeps a text of exactly 240 characters whole', () => {
    const text = 'x'.repeat(240);
    expect(excerpt(text)).toBe(text);
  });

  it('cuts a single long word at 239 characters', () => {
    expect(excerpt('x'.repeat(300))).toBe(`${'x'.repeat(239)}…`);
  });
});
