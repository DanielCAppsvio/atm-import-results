import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { fromBase64, sealedBox, toBase64 } from '../src/sealedBox.js';

// The ESM entry of libsodium-wrappers points at a file missing from the package, so load its CommonJS build.
const sodium = createRequire(import.meta.url)('libsodium-wrappers');

test('libsodium opens a box sealed by the page', async () => {
    await sodium.ready;
    const recipient = sodium.crypto_box_keypair();
    const message = new TextEncoder().encode('refresh-token-value');

    const sealed = sealedBox(message, recipient.publicKey);

    const opened = sodium.crypto_box_seal_open(sealed, recipient.publicKey, recipient.privateKey);
    assert.deepEqual(Array.from(opened), Array.from(message));
});

test('base64 helpers round-trip binary data', () => {
    const bytes = Uint8Array.from([0, 1, 127, 128, 255]);
    assert.deepEqual(Array.from(fromBase64(toBase64(bytes))), Array.from(bytes));
});
