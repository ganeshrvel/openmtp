import { promises as fs } from 'fs';
import { basename, dirname, join, relative } from 'path';
import { MTP_MODE } from '../enums';

export const ANDROID_NAME_BYTES = 255;
// go-mtpfs encodeStr includes the trailing NUL in its limit of 254 code points.
export const KALAM_NAME_CHARACTERS = 253;
const MAX_EXAMPLES = 3;

export function getUploadNameIssue(name, mtpMode) {
  const bytes = Buffer.byteLength(name, 'utf8');

  // Every Unicode code point takes at least one UTF-8 byte.
  if (bytes <= KALAM_NAME_CHARACTERS) {
    return null;
  }

  const characters = Array.from(name).length;
  const blocked =
    mtpMode === MTP_MODE.kalam && characters > KALAM_NAME_CHARACTERS;

  return blocked || bytes > ANDROID_NAME_BYTES
    ? { blocked, bytes, characters }
    : null;
}

// Keep one directory open at a time. Don't follow links outside the selection.
async function* walk(source, signal) {
  const root = await fs.lstat(source);

  if (root.isSymbolicLink() || signal.aborted) {
    return;
  }

  yield source;

  const directories = root.isDirectory() ? [source] : [];

  while (directories.length && !signal.aborted) {
    const directory = directories.pop();

    // eslint-disable-next-line no-await-in-loop
    for await (const entry of await fs.opendir(directory)) {
      if (signal.aborted) {
        return;
      }

      if (!entry.isSymbolicLink()) {
        const path = join(directory, entry.name);

        yield path;

        if (entry.isDirectory()) {
          directories.push(path);
        }
      }
    }
  }
}

export async function checkUploadNames(sources, mtpMode, signal) {
  const errors = [];
  const warnings = [];
  let count = 0;

  for (const source of sources) {
    if (signal.aborted) {
      break;
    }

    // eslint-disable-next-line no-await-in-loop
    for await (const path of walk(source, signal)) {
      const issue = getUploadNameIssue(basename(path), mtpMode);

      if (issue) {
        count += 1;
        const examples = issue.blocked ? errors : warnings;

        if (examples.length < MAX_EXAMPLES) {
          examples.push({
            ...issue,
            relativePath: relative(dirname(source), path),
          });
        }
      }
    }
  }

  return {
    count,
    blocked: errors.length > 0,
    examples: errors.concat(warnings).slice(0, MAX_EXAMPLES),
  };
}
