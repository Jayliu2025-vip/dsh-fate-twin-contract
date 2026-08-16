import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));

function runIntegrityCheck() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/check.mjs'], {
      cwd: root,
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.once('error', reject);
    child.once('close', (code, signal) => {
      resolve({ code, signal, stdout, stderr });
    });
  });
}

test('package integrity checker accepts the built offline skin package', async () => {
  const result = await runIntegrityCheck();
  const output = `${result.stdout}${result.stderr}`;

  assert.equal(result.code, 0, `checker exited with ${result.code ?? result.signal}\n${output}`);
  assert.match(output, /package integrity checks passed/);
});
