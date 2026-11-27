/**
 * Text helpers. Plain-text registry fields (titles, names, conditions) pass
 * through clean(). Markdown fields are never changed, because CommonMark
 * renders entities and escapes itself.
 */

/** HTML entities met while cleaning text: the ones decoded and the ones left as written. */
export interface EntityLog {
  decoded: string[];
  unknown: string[];
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

const ENTITY = /&(#[0-9]+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);/g;

/**
 * Decodes numeric entities and &amp; &lt; &gt; &quot; &apos;. Text that was
 * encoded twice, such as "&amp;amp;", is decoded until no known entity is
 * left. Any other entity is left as written and listed in `unknown`, so the
 * build can warn about it.
 */
export function decodeEntities(text: string): { text: string } & EntityLog {
  const decoded: string[] = [];
  let current = text;
  for (;;) {
    const before = current;
    current = current.replace(ENTITY, (entity: string, name: string) => {
      const character = decodeEntity(name);
      if (character === null) return entity;
      decoded.push(entity);
      return character;
    });
    if (current === before) break;
  }
  return { text: current, decoded, unknown: current.match(ENTITY) ?? [] };
}

function decodeEntity(name: string): string | null {
  if (!name.startsWith('#')) return Object.hasOwn(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name]! : null;
  const hex = name[1] === 'x' || name[1] === 'X';
  const codePoint = hex ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
  const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
  if (codePoint === 0 || codePoint > 0x10ffff || isSurrogate) return null;
  return String.fromCodePoint(codePoint);
}

/** Decodes the HTML entities of a plain-text value and trims it. Entities found are added to `log`. */
export function cleanText(value: string, log?: EntityLog): string {
  const result = decodeEntities(value);
  log?.decoded.push(...result.decoded);
  log?.unknown.push(...result.unknown);
  return result.text.trim();
}

/** cleanText for an optional value: an absent or blank value becomes null, so "missing" has one representation. */
export function clean(value: string | undefined, log?: EntityLog): string | null {
  if (value === undefined) return null;
  const text = cleanText(value, log);
  return text === '' ? null : text;
}

/** Removes repeated values ignoring case, keeping the first spelling of each. */
export function dedupeIgnoringCase(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A URL-safe id made from a name: "Fred Hutchinson Cancer Center" becomes "fred-hutchinson-cancer-center". */
export function slug(name: string): string {
  return (
    name
      // Split accented letters into letter and accent, then drop the accent: "é" becomes "e".
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  );
}

/** Code-unit order. localeCompare is not used because its order can differ between machines. */
export function compareCodeUnits(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

const EXCERPT_MAX_LENGTH = 240;
const ELLIPSIS = '…';

/** A list item marker at the start of a line: "*", "+", "-", "1." or "1)", with the spaces around it. */
const LIST_MARKER = /^[ \t]*(?:[*+-]|\d+[.)])[ \t]+/gm;

/** CommonMark lets a backslash escape any ASCII punctuation character, as in "\>" or "\[". */
const BACKSLASH_ESCAPE = /\\([!-/:-@[-`{-~])/g;

/**
 * A plain-text excerpt of a Markdown text for a card: Markdown escapes and
 * list markers removed, whitespace collapsed to single spaces, and, when the
 * result is longer than 240 characters, cut at the last space that leaves
 * room for "…" within those 240 characters.
 */
export function excerpt(markdown: string): string {
  const text = markdown.replace(LIST_MARKER, '').replace(BACKSLASH_ESCAPE, '$1').replace(/\s+/g, ' ').trim();
  if (text.length <= EXCERPT_MAX_LENGTH) return text;

  const room = EXCERPT_MAX_LENGTH - ELLIPSIS.length;
  const lastSpace = text.lastIndexOf(' ', room);
  return `${text.slice(0, lastSpace > 0 ? lastSpace : room)}${ELLIPSIS}`;
}
