import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import type * as FsPromises from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PATHS } from '../config';
import { exists, listDifferences, readFolder, replaceFolder } from './files';

// rename stays the real one, so a test can make a single call fail.
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof FsPromises>();
  return { ...actual, rename: vi.fn(actual.rename) };
});
const { rename: realRename } = await vi.importActual<typeof FsPromises>('node:fs/promises');

describe('replaceFolder', () => {
  const scratch = join(PATHS.testOutputDir, 'replace-folder');
  const target = join(scratch, 'data');
  const conflicting = new Map([
    ['trials.json', 'new\n'],
    // This path needs trials.json to be a folder, but the line above writes it as a file.
    ['trials.json/NCT00000002.json', 'new\n'],
  ]);

  async function writeOldFolder(folder: string): Promise<void> {
    await mkdir(join(folder, 'trials'), { recursive: true });
    await writeFile(join(folder, 'trials.json'), 'old\n');
    await writeFile(join(folder, 'trials', 'NCT00000001.json'), 'old\n');
  }

  beforeEach(async () => {
    await rm(scratch, { recursive: true, force: true });
    await writeOldFolder(target);
  });

  afterEach(() => {
    vi.mocked(rename).mockImplementation(realRename);
  });

  afterAll(async () => {
    await rm(scratch, { recursive: true, force: true });
  });

  it('replaces the folder with exactly the new files and leaves nothing behind', async () => {
    await replaceFolder(target, new Map([['trials.json', 'new\n']]));
    expect([...(await readFolder(target)).keys()]).toEqual(['trials.json']);
    expect(await readFile(join(target, 'trials.json'), 'utf8')).toBe('new\n');
    expect(await readdir(scratch)).toEqual(['data']);
  });

  it('leaves the old folder untouched when a write fails part way through', async () => {
    await expect(replaceFolder(target, conflicting)).rejects.toThrow();
    expect(await readFile(join(target, 'trials.json'), 'utf8')).toBe('old\n');
    expect(await readFile(join(target, 'trials', 'NCT00000001.json'), 'utf8')).toBe('old\n');
    expect(await readdir(scratch)).toEqual(['data']);
  });

  it('puts the old folder back when the final rename fails', async () => {
    vi.mocked(rename).mockImplementation(async (from, to) => {
      if (String(from).endsWith('.next')) throw Object.assign(new Error('EBUSY: resource busy'), { code: 'EBUSY' });
      return realRename(from, to);
    });
    await expect(replaceFolder(target, new Map([['trials.json', 'new\n']]))).rejects.toThrow('EBUSY');
    expect(await readFile(join(target, 'trials.json'), 'utf8')).toBe('old\n');
    expect(await exists(`${target}.previous`)).toBe(false);
  });

  it('recovers the old folder that a stopped run left under its previous name', async () => {
    await rm(target, { recursive: true });
    await writeOldFolder(`${target}.previous`);
    await expect(replaceFolder(target, conflicting)).rejects.toThrow();
    expect(await readFile(join(target, 'trials.json'), 'utf8')).toBe('old\n');
    expect(await exists(`${target}.previous`)).toBe(false);
  });
});

describe('listDifferences', () => {
  const expected = new Map([
    ['a.json', '{}\n'],
    ['b.json', '[]\n'],
  ]);

  it('finds nothing when every byte matches', () => {
    const actual = new Map([...expected].map(([path, text]) => [path, Buffer.from(text, 'utf8')]));
    expect(listDifferences(expected, actual)).toEqual([]);
  });

  it('names changed, missing and unexpected files', () => {
    const actual = new Map([
      ['a.json', Buffer.from('{ }\n', 'utf8')],
      ['c.json', Buffer.from('{}\n', 'utf8')],
    ]);
    expect(listDifferences(expected, actual)).toEqual([
      'a.json: differs',
      'b.json: missing',
      'c.json: not produced by the build',
    ]);
  });
});
