import { fromBase64, sealedBox, toBase64 } from './sealedBox.js';

export const checkAccess = async target => {
    await call(target, 'GET', '');
    await call(target, 'GET', '/actions/secrets/public-key');
    await call(target, 'GET', '/actions/variables?per_page=1');
};

export const saveSecrets = async (target, secrets) => {
    const { key, key_id: keyId } = await call(target, 'GET', '/actions/secrets/public-key');
    const publicKey = fromBase64(key);
    const encoder = new TextEncoder();
    return Object.entries(secrets).reduce(
        (previous, [name, value]) =>
            previous.then(async saved => {
                const encrypted = toBase64(sealedBox(encoder.encode(value), publicKey));
                await call(target, 'PUT', `/actions/secrets/${name}`, { encrypted_value: encrypted, key_id: keyId });
                return [...saved, name];
            }),
        Promise.resolve([])
    );
};

export const saveVariables = async (target, variables) =>
    Object.entries(variables).reduce(
        (previous, [name, value]) =>
            previous.then(async saved => {
                const created = await call(target, 'POST', '/actions/variables', { name, value }, [CONFLICT]);
                if (created === CONFLICT) {
                    await call(target, 'PATCH', `/actions/variables/${name}`, { name, value });
                }
                return [...saved, name];
            }),
        Promise.resolve([])
    );

const call = async ({ owner, repository, token, fetchFn = fetch }, method, path, body, toleratedStatuses = []) => {
    const response = await fetchFn(`${API_URL}/repos/${owner}/${repository}${path}`, {
        method,
        headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'X-GitHub-Api-Version': API_VERSION,
            ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (toleratedStatuses.includes(response.status)) {
        return response.status;
    }
    if (!response.ok) {
        const details = await response.json().catch(() => ({}));
        throw new Error(`GitHub ${method} ${path || '/'} failed (${response.status}): ${details.message ?? 'no details'}`);
    }
    return response.status === NO_CONTENT ? undefined : response.json().catch(() => undefined);
};

const API_URL = 'https://api.github.com';
const API_VERSION = '2022-11-28';
const CONFLICT = 409;
const NO_CONTENT = 204;
