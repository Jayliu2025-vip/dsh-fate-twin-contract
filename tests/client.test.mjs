import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const bundleUrl = new URL('../lib/client.js', import.meta.url);

function createHarness() {
  const bodyAttributes = new Map();
  const errors = [];
  const nodes = new Map();
  let definition;

  const body = {
    getAttribute(name) {
      return bodyAttributes.has(name) ? bodyAttributes.get(name) : null;
    },
    hasAttribute(name) {
      return bodyAttributes.has(name);
    },
    removeAttribute(name) {
      bodyAttributes.delete(name);
    },
    setAttribute(name, value) {
      bodyAttributes.set(name, String(value));
    },
  };

  const document = {
    body,
    title: 'DeepSeek Harness',
    createElement(tagName) {
      const node = {
        dataset: {},
        id: '',
        isConnected: false,
        tagName: String(tagName).toUpperCase(),
        textContent: '',
        remove() {
          this.isConnected = false;
          if (nodes.get(this.id) === this) nodes.delete(this.id);
        },
      };

      return node;
    },
    getElementById(id) {
      return nodes.get(id) ?? null;
    },
    head: {
      appendChild(node) {
        node.isConnected = true;
        nodes.set(node.id, node);
        return node;
      },
    },
  };

  const window = {
    document,
    __ModuleLoader__: {
      load(value) {
        definition = value;
      },
    },
  };

  return {
    bodyAttributes,
    document,
    errors,
    getDefinition() {
      return definition;
    },
    nodes,
    runtimeConsole: {
      error(...args) {
        errors.push(args);
      },
    },
    window,
  };
}

async function loadClient() {
  const source = await readFile(bundleUrl, 'utf8');
  const harness = createHarness();
  vm.runInNewContext(source, {
    console: harness.runtimeConsole,
    document: harness.document,
    window: harness.window,
  });

  const definition = harness.getDefinition();
  assert.equal(definition?.id, 'dsh-fate-twin-contract');

  return {
    ...harness,
    client: definition.factory(() => ({})),
  };
}

function applyClient(client) {
  let cleanup;
  let description;
  const result = client.apply({
    effect(dispose, label) {
      cleanup = dispose();
      description = label;
    },
  });

  assert.equal(result, undefined);
  assert.equal(typeof cleanup, 'function');
  assert.equal(description, 'dsh-fate-twin-contract: scoped visual layer');
  return cleanup;
}

test('apply installs one owned offline style and cleanup fully reverts it', async () => {
  const { bodyAttributes, client, document, nodes } = await loadClient();

  const cleanup = applyClient(client);
  const style = nodes.get('dsh-fate-twin-contract-style');
  const owner = bodyAttributes.get('data-dsh-fate-twin-contract');

  assert.ok(owner);
  assert.equal(nodes.size, 1);
  assert.equal(style?.dataset.plugin, 'dsh-fate-twin-contract');
  assert.equal(style?.dataset.owner, owner);
  assert.match(style?.textContent ?? '', /data:image\/webp;base64,/);
  assert.equal(document.title, 'Twin Contract · DeepSeek Harness');

  cleanup();

  assert.equal(style?.isConnected, false);
  assert.equal(nodes.size, 0);
  assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
  assert.equal(document.title, 'DeepSeek Harness');
});

test('an older disposer cannot retract a newer apply generation', async () => {
  const { bodyAttributes, client, document, nodes } = await loadClient();

  const olderCleanup = applyClient(client);
  const olderStyle = nodes.get('dsh-fate-twin-contract-style');
  const olderOwner = bodyAttributes.get('data-dsh-fate-twin-contract');

  const newerCleanup = applyClient(client);
  const newerStyle = nodes.get('dsh-fate-twin-contract-style');
  const newerOwner = bodyAttributes.get('data-dsh-fate-twin-contract');

  assert.notEqual(newerOwner, olderOwner);
  assert.notEqual(newerStyle, olderStyle);
  assert.equal(olderStyle?.isConnected, false);
  assert.equal(nodes.size, 1);
  assert.equal(newerStyle?.dataset.owner, newerOwner);

  olderCleanup();

  assert.equal(nodes.get('dsh-fate-twin-contract-style'), newerStyle);
  assert.equal(newerStyle?.isConnected, true);
  assert.equal(bodyAttributes.get('data-dsh-fate-twin-contract'), newerOwner);
  assert.equal(document.title, 'Twin Contract · DeepSeek Harness');

  newerCleanup();

  assert.equal(newerStyle?.isConnected, false);
  assert.equal(nodes.size, 0);
  assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
  assert.equal(document.title, 'DeepSeek Harness');

  newerCleanup();
  assert.equal(document.title, 'DeepSeek Harness');
});

test('disposing the newer generation first retires the layer and makes the older disposer inert', async () => {
  const { bodyAttributes, client, document, nodes } = await loadClient();

  const olderCleanup = applyClient(client);
  const newerCleanup = applyClient(client);

  newerCleanup();

  assert.equal(nodes.size, 0);
  assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
  assert.equal(document.title, 'DeepSeek Harness');

  olderCleanup();

  assert.equal(nodes.size, 0);
  assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
  assert.equal(document.title, 'DeepSeek Harness');
});

test('cleanup preserves a later DSH session title', async () => {
  const { client, document } = await loadClient();
  const cleanup = applyClient(client);

  document.title = 'Current session · DeepSeek Harness';
  cleanup();

  assert.equal(document.title, 'Current session · DeepSeek Harness');
});

test('a replacement carries forward the latest authoritative DSH title', async () => {
  const { client, document } = await loadClient();
  const olderCleanup = applyClient(client);

  document.title = 'Current session · DeepSeek Harness';
  const newerCleanup = applyClient(client);
  assert.equal(document.title, 'Twin Contract · DeepSeek Harness');

  olderCleanup();
  assert.equal(document.title, 'Twin Contract · DeepSeek Harness');

  newerCleanup();
  assert.equal(document.title, 'Current session · DeepSeek Harness');
});

test('a failed replacement effect registration leaves the active generation fully intact', async () => {
  const { bodyAttributes, client, document, errors, nodes } = await loadClient();
  const firstCleanup = applyClient(client);
  const firstStyle = nodes.get('dsh-fate-twin-contract-style');
  const firstOwner = bodyAttributes.get('data-dsh-fate-twin-contract');

  client.apply({
    effect(dispose) {
      assert.equal(typeof dispose(), 'function');
      throw new Error('effect registration rejected');
    },
  });

  assert.equal(nodes.size, 1);
  assert.equal(nodes.get('dsh-fate-twin-contract-style'), firstStyle);
  assert.equal(firstStyle?.isConnected, true);
  assert.equal(firstStyle?.dataset.owner, firstOwner);
  assert.equal(bodyAttributes.get('data-dsh-fate-twin-contract'), firstOwner);
  assert.equal(document.title, 'Twin Contract · DeepSeek Harness');
  assert.equal(errors.length, 1);
  assert.equal(errors[0][0], '[dsh-fate-twin-contract] apply failed');

  firstCleanup();

  assert.equal(nodes.size, 0);
  assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
  assert.equal(document.title, 'DeepSeek Harness');
});

test('apply preserves a foreign element that collides with the skin style id', async () => {
  const { bodyAttributes, client, document, nodes } = await loadClient();
  const foreignNode = document.createElement('div');
  foreignNode.id = 'dsh-fate-twin-contract-style';
  foreignNode.dataset.plugin = 'dsh-fate-twin-contract';
  foreignNode.dataset.owner = 'foreign-div-owner';
  document.head.appendChild(foreignNode);
  document.body.setAttribute('data-host-state', 'unchanged');
  let effectCalls = 0;

  client.apply({
    effect() {
      effectCalls += 1;
    },
  });

  assert.equal(effectCalls, 0);
  assert.equal(nodes.size, 1);
  assert.equal(nodes.get('dsh-fate-twin-contract-style'), foreignNode);
  assert.equal(foreignNode.isConnected, true);
  assert.equal(foreignNode.tagName, 'DIV');
  assert.equal(bodyAttributes.get('data-host-state'), 'unchanged');
  assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
  assert.equal(document.title, 'DeepSeek Harness');
});

test('apply preserves unowned and differently owned style-id collisions', async () => {
  const collisions = [
    {},
    { plugin: 'another-plugin', owner: 'another-owner' },
    { plugin: 'dsh-fate-twin-contract', owner: '' },
  ];

  for (const dataset of collisions) {
    const { bodyAttributes, client, document, nodes } = await loadClient();
    const foreignStyle = document.createElement('style');
    foreignStyle.id = 'dsh-fate-twin-contract-style';
    Object.assign(foreignStyle.dataset, dataset);
    document.head.appendChild(foreignStyle);
    let effectCalls = 0;

    client.apply({
      effect() {
        effectCalls += 1;
      },
    });

    assert.equal(effectCalls, 0);
    assert.equal(nodes.size, 1);
    assert.equal(nodes.get('dsh-fate-twin-contract-style'), foreignStyle);
    assert.equal(foreignStyle.isConnected, true);
    assert.equal(foreignStyle.tagName, 'STYLE');
    assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
    assert.equal(document.title, 'DeepSeek Harness');
  }
});

test('apply replaces a pre-existing style with this plugin ownership marker', async () => {
  const { bodyAttributes, client, document, nodes } = await loadClient();
  const ownedStyle = document.createElement('style');
  ownedStyle.id = 'dsh-fate-twin-contract-style';
  ownedStyle.dataset.plugin = 'dsh-fate-twin-contract';
  ownedStyle.dataset.owner = 'stale-plugin-owner';
  document.head.appendChild(ownedStyle);

  const cleanup = applyClient(client);
  const replacement = nodes.get('dsh-fate-twin-contract-style');

  assert.notEqual(replacement, ownedStyle);
  assert.equal(ownedStyle.isConnected, false);
  assert.equal(replacement?.tagName, 'STYLE');
  assert.equal(replacement?.dataset.plugin, 'dsh-fate-twin-contract');
  assert.ok(replacement?.dataset.owner);
  assert.equal(bodyAttributes.get('data-dsh-fate-twin-contract'), replacement?.dataset.owner);

  cleanup();
  assert.equal(nodes.size, 0);
  assert.equal(document.title, 'DeepSeek Harness');
});
