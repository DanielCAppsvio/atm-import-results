import assert from 'node:assert/strict';
import { test } from 'node:test';

import { artifactName, connectionExports, openState, parseConnection, sealState } from '../state.mjs';

const CONNECTION = {
    clientId: 'client-id',
    clientSecret: "client'secret",
    refreshToken: 'seed-token',
    site: 'example.atlassian.net',
    appId: 'app',
    envId: 'env',
};

test('a sealed refresh token opens with the same client secret and seed token', () => {
    const state = sealState({ clientSecret: 'secret', seedToken: 'seed-token', refreshToken: 'rotated-token' });

    assert.equal(openState({ clientSecret: 'secret', seedToken: 'seed-token', state }), 'rotated-token');
    assert.equal(state.includes('rotated-token'), false);
});

test('a state sealed for another seed token is ignored', () => {
    const state = sealState({ clientSecret: 'secret', seedToken: 'old-seed', refreshToken: 'rotated-token' });

    assert.equal(openState({ clientSecret: 'secret', seedToken: 'new-seed', state }), undefined);
});

test('a state does not open with another client secret', () => {
    const state = sealState({ clientSecret: 'secret', seedToken: 'seed-token', refreshToken: 'rotated-token' });

    assert.throws(() => openState({ clientSecret: 'other', seedToken: 'seed-token', state }));
});

test('the artifact name depends only on the seed token', () => {
    assert.equal(artifactName('seed-token'), artifactName('seed-token'));
    assert.notEqual(artifactName('seed-token'), artifactName('other-seed'));
    assert.match(artifactName('seed-token'), /^atm-refresh-token-[0-9a-f]{12}$/);
});

test('a connection value turns into shell exports', () => {
    const value = Buffer.from(JSON.stringify(CONNECTION)).toString('base64');

    assert.equal(
        connectionExports(parseConnection(value)),
        [
            "export ATM_CLIENT_ID='client-id'",
            "export ATM_CLIENT_SECRET='client'\\''secret'",
            "export ATM_REFRESH_TOKEN='seed-token'",
            "export ATM_SITE='example.atlassian.net'",
            "export ATM_APP_ID='app'",
            "export ATM_ENV_ID='env'",
        ].join('\n')
    );
});

test('a connection value without a field is rejected', () => {
    const value = Buffer.from(JSON.stringify({ ...CONNECTION, refreshToken: '' })).toString('base64');

    assert.throws(() => parseConnection(value), /refreshToken/);
});

test('a connection value without a site and a cloud id is rejected', () => {
    const value = Buffer.from(JSON.stringify({ ...CONNECTION, site: undefined })).toString('base64');

    assert.throws(() => parseConnection(value), /site/);
});

test('a connection value with a cloud id needs no site', () => {
    const value = Buffer.from(JSON.stringify({ ...CONNECTION, site: undefined, cloudId: 'cloud' })).toString('base64');

    assert.equal(parseConnection(value).cloudId, 'cloud');
});
