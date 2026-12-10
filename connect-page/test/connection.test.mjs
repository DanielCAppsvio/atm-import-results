import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseConnection } from '../../state.mjs';
import { encodeConnection } from '../src/connection.js';

test('the action reads the connection value the page creates', () => {
    const connection = { clientId: 'client-id', clientSecret: 'sécret "quoted"', refreshToken: 'refresh-token' };

    assert.deepEqual(parseConnection(encodeConnection(connection)), connection);
});
