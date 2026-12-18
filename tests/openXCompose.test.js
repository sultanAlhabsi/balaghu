import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

async function loadOpenXCompose(openURL) {
  const source = await readFile(
    new URL('../src/mobile/utils/openXCompose.js', import.meta.url),
    'utf8'
  );
  const executableSource = source
    .replace("import { Linking } from 'react-native';", '')
    .replace('export async function openXCompose', 'async function openXCompose')
    .concat('\nopenXCompose;');

  return vm.runInNewContext(executableSource, {
    Linking: { openURL },
    encodeURIComponent,
  });
}

test('opens the official X web intent with the full encoded post text', async () => {
  const openedUrls = [];
  const openXCompose = await loadOpenXCompose(async (url) => {
    openedUrls.push(url);
  });
  const postText = '﴿وَقُل رَّبِّ زِدْنِي عِلْمًا﴾\n[طه: 114]';

  await openXCompose(postText);

  assert.deepEqual(openedUrls, [
    `https://x.com/intent/tweet?text=${encodeURIComponent(postText)}`,
  ]);
});
