/**
 * File helpers shared by the fetch and the build: one JSON format, checksums,
 * and replacing a whole folder in one step.
 */
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { compareCodeUnits } from './text';

/**
 * The one JSON format for every file the pipeline writes: two-space indent and
 * a final newline. Indented JSON diffs line by line in a pull request, and
 * JSON.stringify keeps keys in the order the object was built, so equal input
 * gives equal bytes.
 */
export function toJsonText(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * Replaces the folder `target` with exactly `files` (relative path to text).
 *
 * Everything is written to a staging folder next to the target first. Only
 * when every file is written is the old folder swapped out by renaming, so a
 * failure part way through leaves the old folder untouched. Files that are
 * not in `files`, such as a trial that left the cohort, disappear with the
 * old folder.
 */
export async function replaceFolder(target: string, files: ReadonlyMap<string, string>): Promise<void> {
  const staging = `${target}.next`;
  const previous = `${target}.previous`;

  // A run that stopped between the two renames below left the old folder
  // only under its previous name. Put it back before anything else.
  if (!(await exists(target)) && (await exists(previous))) await rename(previous, target);

  await rm(staging, { recursive: true, force: true });
  try {
    for (const [path, text] of files) {
      const destination = join(staging, path);
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(destination, text, 'utf8');
    }
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }

  await rm(previous, { recursive: true, force: true });
  const hadTarget = await exists(target);
  if (hadTarget) await rename(target, previous);
  try {
    await rename(staging, target);
  } catch (error) {
    if (hadTarget) await rename(previous, target);
    throw error;
  }
  await rm(previous, { recursive: true, force: true });
}

/** The bytes of every file under `folder`, keyed by path relative to `folder` with forward slashes. */
export async function readFolder(folder: string): Promise<Map<string, Buffer>> {
  const files = new Map<string, Buffer>();
  if (!(await exists(folder))) return files;
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const paths = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort(compareCodeUnits);
  for (const path of paths) files.set(path, await readFile(join(folder, path)));
  return files;
}

/**
 * One line per path whose bytes differ between the files a build would write
 * and the files on disk, including files missing on disk and files the build
 * would not write. An empty list means the two are identical.
 */
export function listDifferences(expected: ReadonlyMap<string, string>, actual: ReadonlyMap<string, Buffer>): string[] {
  const paths = [...new Set([...expected.keys(), ...actual.keys()])].sort(compareCodeUnits);
  return paths.flatMap((path) => {
    const expectedText = expected.get(path);
    const actualBytes = actual.get(path);
    if (expectedText === undefined) return [`${path}: not produced by the build`];
    if (actualBytes === undefined) return [`${path}: missing`];
    return Buffer.from(expectedText, 'utf8').equals(actualBytes) ? [] : [`${path}: differs`];
  });
}

export async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}
