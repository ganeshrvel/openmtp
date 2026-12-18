// Run with NODE_ENV=test node -r @babel/register test/checkUploadNames.js
import { strict as assert } from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { MTP_MODE } from '../app/enums';
import {
  checkUploadNames,
  getUploadNameIssue,
} from '../app/helpers/checkUploadNames';

const { kalam, legacy } = MTP_MODE;

async function testUploadNames() {
  // Count code points, including the extension, independently of UTF-8 bytes.
  assert.equal(getUploadNameIssue(`${'a'.repeat(249)}.txt`, kalam), null);
  for (const length of [254, 255]) {
    const name = `${'a'.repeat(length - 4)}.txt`;

    assert.deepEqual(getUploadNameIssue(name, kalam), {
      blocked: true,
      characters: length,
      bytes: length,
    });
    assert.equal(getUploadNameIssue(name, legacy), null);
  }

  assert.equal(getUploadNameIssue(`${'a'.repeat(252)}文`, kalam), null);
  assert.equal(getUploadNameIssue(`${'a'.repeat(253)}Ω`, kalam).blocked, true);
  assert.equal(getUploadNameIssue(`${'文'.repeat(83)}a.webm`, kalam), null);
  for (const mode of [kalam, legacy]) {
    assert.deepEqual(getUploadNameIssue(`${'文'.repeat(83)}ab.webm`, mode), {
      blocked: false,
      characters: 90,
      bytes: 256,
    });
    assert.deepEqual(getUploadNameIssue('😀'.repeat(64), mode), {
      blocked: false,
      characters: 64,
      bytes: 256,
    });
  }

  const root = await fs.mkdtemp(join(tmpdir(), 'openmtp-'));
  const { signal } = new AbortController();
  const folder = join(root, 'selected');
  const nested = join(folder, 'subfolder');
  const longName = 'a'.repeat(254);

  try {
    await fs.mkdir(nested, { recursive: true });
    await fs.symlink(folder, join(nested, 'loop'));
    await fs.symlink(nested, join(root, longName));
    await fs.writeFile(join(nested, longName), '');
    const result = await checkUploadNames(
      [folder, join(root, longName)],
      kalam,
      signal
    );

    assert.equal(result.blocked, true);
    assert.equal(result.count, 1);
    assert.equal(
      result.examples[0].relativePath,
      join('selected', 'subfolder', longName)
    );

    const longFolder = join(folder, longName);

    await fs.mkdir(longFolder);
    await fs.writeFile(join(longFolder, 'ok'), '');
    await fs.writeFile(join(nested, 'b'.repeat(254)), '');
    await fs.writeFile(join(nested, 'c'.repeat(254)), '');
    const batch = await checkUploadNames([folder], kalam, signal);

    assert.equal(batch.count, 4);
    assert.equal(batch.examples.length, 3);
    assert.equal((await checkUploadNames([folder], legacy, signal)).count, 0);

    const missing = join(root, 'missing');

    await assert.rejects(checkUploadNames([missing], kalam, signal), {
      code: 'ENOENT',
    });
    const aborted = new AbortController();

    aborted.abort();
    assert.equal(
      (await checkUploadNames([missing], kalam, aborted.signal)).count,
      0
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

testUploadNames().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
