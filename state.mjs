#!/usr/bin/env node
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const artifactName = seedToken => `${ARTIFACT_PREFIX}-${fingerprint(seedToken).slice(0, NAME_FINGERPRINT_LENGTH)}`;

export const sealState = ({ clientSecret, seedToken, refreshToken }) => {
    const salt = randomBytes(SALT_BYTES);
    const iv = randomBytes(IV_BYTES);
    const seed = fingerprint(seedToken);
    const cipher = createCipheriv(CIPHER, deriveKey(clientSecret, salt), iv);
    cipher.setAAD(Buffer.from(seed));
    const data = Buffer.concat([cipher.update(refreshToken, 'utf8'), cipher.final()]);
    return JSON.stringify({
        version: STATE_VERSION,
        seed,
        salt: toBase64(salt),
        iv: toBase64(iv),
        tag: toBase64(cipher.getAuthTag()),
        data: toBase64(data),
    });
};

export const openState = ({ clientSecret, seedToken, state }) => {
    const { version, seed, salt, iv, tag, data } = JSON.parse(state);
    if (version !== STATE_VERSION || seed !== fingerprint(seedToken)) {
        return undefined;
    }
    const decipher = createDecipheriv(CIPHER, deriveKey(clientSecret, fromBase64(salt)), fromBase64(iv));
    decipher.setAAD(Buffer.from(seed));
    decipher.setAuthTag(fromBase64(tag));
    return Buffer.concat([decipher.update(fromBase64(data)), decipher.final()]).toString('utf8');
};

export const parseConnection = value => {
    const connection = JSON.parse(Buffer.from(value.trim(), 'base64').toString('utf8'));
    const missing = REQUIRED_CONNECTION_FIELDS.filter(field => !connection[field]);
    if (missing.length > 0 || !(connection.site || connection.cloudId)) {
        const names = [...missing, ...(connection.site || connection.cloudId ? [] : ['site'])].join(', ');
        throw new Error(`The connection value has no ${names}. Create it again on the connection page.`);
    }
    return connection;
};

export const connectionExports = connection =>
    Object.entries(CONNECTION_VARIABLES)
        .filter(([field]) => connection[field])
        .map(([field, variable]) => `export ${variable}=${shellQuote(String(connection[field]))}`)
        .join('\n');

const fingerprint = value => createHash('sha256').update(value).digest('hex');

const deriveKey = (clientSecret, salt) => scryptSync(clientSecret, salt, KEY_BYTES);

const toBase64 = buffer => buffer.toString('base64');

const fromBase64 = value => Buffer.from(value, 'base64');

const shellQuote = value => `'${value.replaceAll("'", `'\\''`)}'`;

const requireEnv = name => {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is not set`);
    }
    return value;
};

const COMMANDS = {
    name: () => process.stdout.write(artifactName(requireEnv('ATM_SEED_TOKEN'))),
    open: ([stateFile]) => {
        const refreshToken = openState({
            clientSecret: requireEnv('ATM_CLIENT_SECRET'),
            seedToken: requireEnv('ATM_SEED_TOKEN'),
            state: readFileSync(stateFile, 'utf8'),
        });
        if (!refreshToken) {
            throw new Error('The stored refresh token belongs to another connection');
        }
        process.stdout.write(refreshToken);
    },
    seal: ([refreshTokenFile, stateFile]) =>
        writeFileSync(
            stateFile,
            sealState({
                clientSecret: requireEnv('ATM_CLIENT_SECRET'),
                seedToken: requireEnv('ATM_SEED_TOKEN'),
                refreshToken: readFileSync(refreshTokenFile, 'utf8').trim(),
            })
        ),
    connection: ([exportsFile]) =>
        writeFileSync(exportsFile, connectionExports(parseConnection(requireEnv('INPUT_CONNECTION'))), { mode: 0o600 }),
};

const ARTIFACT_PREFIX = 'atm-refresh-token';
const NAME_FINGERPRINT_LENGTH = 12;
const STATE_VERSION = 1;
const CIPHER = 'aes-256-gcm';
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const REQUIRED_CONNECTION_FIELDS = ['clientId', 'clientSecret', 'refreshToken', 'appId', 'envId'];
const CONNECTION_VARIABLES = {
    clientId: 'ATM_CLIENT_ID',
    clientSecret: 'ATM_CLIENT_SECRET',
    refreshToken: 'ATM_REFRESH_TOKEN',
    site: 'ATM_SITE',
    cloudId: 'ATM_CLOUD_ID',
    appId: 'ATM_APP_ID',
    envId: 'ATM_ENV_ID',
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    const [command, ...args] = process.argv.slice(2);
    try {
        COMMANDS[command](args);
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
}
