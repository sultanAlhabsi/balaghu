export async function publishAyah({
  ayah,
  store,
  historyStore = null,
  openCompose,
}) {
  const validHistory = historyStore == null || (
    typeof historyStore.upsert === 'function'
    && typeof historyStore.remove === 'function'
  );
  const valid = ayah
    && Number.isInteger(ayah.globalNumber)
    && ayah.globalNumber >= 1
    && ayah.globalNumber <= 6236
    && typeof ayah.tweetText === 'string'
    && ayah.tweetText.length > 0
    && store
    && typeof store.add === 'function'
    && typeof store.remove === 'function'
    && validHistory
    && typeof openCompose === 'function';

  if (!valid) {
    throw new TypeError('Invalid publish ayah dependencies');
  }

  await store.add(ayah.globalNumber);

  try {
    if (historyStore) {
      await historyStore.upsert(ayah);
    }
    await openCompose(ayah.tweetText);
  } catch (error) {
    await store.remove(ayah.globalNumber);
    if (historyStore) {
      await historyStore.remove(ayah.globalNumber).catch(() => undefined);
    }
    throw error;
  }
}
