import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseConnection } from '../../state.mjs';
import { encodeConnection, normalizeSite } from '../src/connection.js';

test('the action reads the connection value the page creates', () => {
    const connection = {
        clientId: 'client-id',
        clientSecret: 'sécret "quoted"',
        refreshToken: 'refresh-token',
        site: 'example.atlassian.net',
        appId: 'app',
        envId: 'env',
    };

    assert.deepEqual(parseConnection(encodeConnection(connection)), connection);
});

test('a site address is reduced to its host name', () => {
    assert.equal(normalizeSite(' https://Example.atlassian.net/jira/for-you?x=1 '), 'example.atlassian.net');
    assert.equal(normalizeSite('example.atlassian.net'), 'example.atlassian.net');
});

test('a value that is not a host name is rejected', () => {
    assert.equal(normalizeSite('my site'), undefined);
    assert.equal(normalizeSite('example'), undefined);
    assert.equal(normalizeSite(''), undefined);
});
