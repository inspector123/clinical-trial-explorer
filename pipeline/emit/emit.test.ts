import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { buildDataset } from '../build-dataset';
import { PATHS } from '../config';
import { exists, readFolder, replaceFolder, sha256Hex } from '../lib/files';
import { compareCodeUnits } from '../lib/text';
import { fixtureSnapshot } from '../test-fixtures/index';
import { ManifestSchema } from '../validate/schemas';

describe('the rendered files', () => {
  const { files } = buildDataset(fixtureSnapshot());

  it('are identical, byte for byte, when the same snapshot is built twice', () => {
    const again = buildDataset(fixtureSnapshot()).files;
    expect([...again]).toEqual([...files]);
  });

  it('are indented JSON that ends with a newline', () => {
    for (const [path, text] of files) {
      expect(text.endsWith('}\n') || text.endsWith(']\n'), path).toBe(true);
      expect(text).toBe(`${JSON.stringify(JSON.parse(text), null, 2)}\n`);
    }
  });

  it('include a manifest whose checksums match every other file, sorted by path', () => {
    const manifest = ManifestSchema.parse(JSON.parse(files.get('manifest.json')!));
    const otherPaths = [...files.keys()].filter((path) => path !== 'manifest.json').sort(compareCodeUnits);
    expect(manifest.files.map((file) => file.path)).toEqual(otherPaths);
    for (const file of manifest.files) {
      const text = files.get(file.path)!;
      expect(file.sha256).toBe(sha256Hex(text));
      expect(file.bytes).toBe(Buffer.byteLength(text, 'utf8'));
    }
  });

  it('list one detail file per summary', () => {
    const summaries = JSON.parse(files.get('trials.json')!) as { id: string }[];
    const detailPaths = [...files.keys()].filter((path) => path.startsWith('trials/'));
    expect(detailPaths.sort(compareCodeUnits)).toEqual(summaries.map((summary) => `trials/${summary.id}.json`));
  });
});

describe('replaceFolder', () => {
  const scratch = join(PATHS.testOutputDir, 'emit');
  const target = join(scratch, 'data');

  beforeEach(async () => {
    await rm(scratch, { recursive: true, force: true });
    await mkdir(join(target, 'trials'), { recursive: true });
    await writeFile(join(target, 'trials.json'), 'old\n');
    await writeFile(join(target, 'trials', 'NCT00000001.json'), 'old\n');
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
    // The second path needs trials.json to be a folder, but the first wrote it as a file.
    const conflicting = new Map([
      ['trials.json', 'new\n'],
      ['trials.json/NCT00000002.json', 'new\n'],
    ]);
    await expect(replaceFolder(target, conflicting)).rejects.toThrow();
    expect(await readFile(join(target, 'trials.json'), 'utf8')).toBe('old\n');
    expect(await readFile(join(target, 'trials', 'NCT00000001.json'), 'utf8')).toBe('old\n');
    expect(await exists(`${target}.next`)).toBe(false);
  });
});
