import { describe, expect, it } from 'vitest';
import { buildDataset } from '../build-dataset';
import { sha256Hex } from '../lib/files';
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
