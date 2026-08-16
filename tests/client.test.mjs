import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const bundleUrl = new URL('../lib/client.js', import.meta.url);

function createHarness() {
  const bodyAttributes = new Map();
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
      assert.equal(tagName, 'style');

      const node = {
        dataset: {},
        id: '',
        isConnected: false,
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
    getDefinition() {
      return definition;
    },
    nodes,
    window,
  };
}

async function loadClient() {
  const source = await readFile(bundleUrl, 'utf8');
  const harness = createHarness();
  vm.runInNewContext(source, {
    console,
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
  const { bodyAttributes, client, nodes } = await loadClient();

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

  newerCleanup();

  assert.equal(newerStyle?.isConnected, false);
  assert.equal(nodes.size, 0);
  assert.equal(bodyAttributes.has('data-dsh-fate-twin-contract'), false);
});

test('cleanup preserves a later DSH session title', async () => {
  const { client, document } = await loadClient();
  const cleanup = applyClient(client);

  document.title = 'Current session · DeepSeek Harness';
  cleanup();

  assert.equal(document.title, 'Current session · DeepSeek Harness');
});
