export const SCOPES = [
    'read:forge-app:jira',
    'read:test:custom',
    'write:test:custom',
    'read:configuration:custom',
    'write:configuration:custom',
    'use:rest-api:custom',
    'offline_access',
];

export const buildAuthorizeUrl = ({ clientId, redirectUri, state }) => {
    const query = new URLSearchParams({
        audience: 'api.atlassian.com',
        client_id: clientId,
        scope: SCOPES.join(' '),
        redirect_uri: redirectUri,
        state,
        response_type: 'code',
        prompt: 'consent',
    });
    return `${AUTHORIZE_URL}?${query}`;
};

export const exchangeCode = async ({ clientId, clientSecret, code, redirectUri }, fetchFn = fetch) => {
    const response = await fetchFn(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            grant_type: 'authorization_code',
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: redirectUri,
        }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(`Atlassian rejected the authorization code: ${body.error_description ?? body.error ?? response.status}`);
    }
    if (!body.refresh_token) {
        throw new Error('Atlassian returned no refresh token. The integration must allow the offline_access scope.');
    }
    return { accessToken: body.access_token, refreshToken: body.refresh_token };
};

export const listSites = async (accessToken, fetchFn = fetch) => {
    const response = await fetchFn(SITES_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) {
        throw new Error(`Could not read the Jira sites of this login (${response.status}).`);
    }
    const sites = await response.json();
    return sites.map(({ id, name, url }) => ({ id, name, url }));
};

const AUTHORIZE_URL = 'https://auth.atlassian.com/authorize';
const TOKEN_URL = 'https://auth.atlassian.com/oauth/token';
const SITES_URL = 'https://api.atlassian.com/oauth/token/accessible-resources';
