import assert from 'node:assert/strict';
import test from 'node:test';
import { publishAyah } from '../src/mobile/services/publishAyah.js';

const ayah = {
  globalNumber: 262,
  tweetText: 'نص المنشور',
};

test('persists the ayah before opening X', async () => {
  const events = [];

  await publishAyah({
    ayah,
    store: {
      add: async () => events.push('add'),
      remove: async () => events.push('remove'),
    },
    openCompose: async () => events.push('open'),
  });

  assert.deepEqual(events, ['add', 'open']);
});

test('rolls persistence back when X cannot open', async () => {
  const events = [];

  await assert.rejects(() => publishAyah({
    ayah,
    store: {
      add: async () => events.push('add'),
      remove: async () => events.push('remove'),
    },
    openCompose: async () => {
      events.push('open');
      throw new Error('cannot open');
    },
  }), /cannot open/);

  assert.deepEqual(events, ['add', 'open', 'remove']);
});

test('does not open X when persistence fails', async () => {
  let opened = false;

  await assert.rejects(() => publishAyah({
    ayah,
    store: {
      add: async () => {
        throw new Error('storage unavailable');
      },
      remove: async () => {},
    },
    openCompose: async () => {
      opened = true;
    },
  }), /storage unavailable/);

  assert.equal(opened, false);
});

test('validates the publish dependencies', async () => {
  await assert.rejects(
    () => publishAyah({ ayah: {}, store: {}, openCompose: null }),
    TypeError
  );
});

test('records optional historyStore on publish and rolls it back when opening X fails', async () => {
  const events = [];

  await publishAyah({
    ayah,
    store: {
      add: async () => events.push('store:add'),
      remove: async () => events.push('store:remove'),
    },
    historyStore: {
      upsert: async () => events.push('history:upsert'),
      remove: async () => events.push('history:remove'),
    },
    openCompose: async () => events.push('open'),
  });
  assert.deepEqual(events, ['store:add', 'history:upsert', 'open']);

  const rollbackEvents = [];
  await assert.rejects(() => publishAyah({
    ayah,
    store: {
      add: async () => rollbackEvents.push('store:add'),
      remove: async () => rollbackEvents.push('store:remove'),
    },
    historyStore: {
      upsert: async () => rollbackEvents.push('history:upsert'),
      remove: async () => rollbackEvents.push('history:remove'),
    },
    openCompose: async () => {
      rollbackEvents.push('open');
      throw new Error('fail');
    },
  }), /fail/);
  assert.deepEqual(rollbackEvents, ['store:add', 'history:upsert', 'open', 'store:remove', 'history:remove']);
});
