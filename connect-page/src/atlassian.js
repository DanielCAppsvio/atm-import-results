const ATM_APP_ID = 'c251ee22-e999-41d0-a169-ca6432b00b41';
const ATM_ENV_ID = 'dee8ca2b-460b-4869-9bee-91918745a38f';
const atmScope = name => `${ATM_APP_ID}.${ATM_ENV_ID}:${name}`;

export const SCOPES = [
    'read:forge-app:jira',
    'offline_access',
    'read:configuration:custom',
    'read:test:custom',
    'write:configuration:custom',
    'write:test:custom',
];
const ATM_SERVICE_NAMESPACE = `${ATM_APP_ID}.${ATM_ENV_ID}`;

export const REQUIRED_ATM_SCOPES = ['read:test:custom', 'write:test:custom'].map(atmScope);

export const missingAtmScopes = grantedScopes => REQUIRED_ATM_SCOPES.filter(scope => !grantedScopes.includes(scope));

export const buildAuthorizeUrl = ({ clientId, redirectUri, state }) => {
    const query = new URLSearchParams({
        audience: 'api.atlassian.com',
        sns: ATM_SERVICE_NAMESPACE,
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
    return { refreshToken: body.refresh_token, grantedScopes: (body.scope ?? '').split(' ').filter(Boolean) };
};

const AUTHORIZE_URL = 'https://auth.atlassian.com/authorize';
const TOKEN_URL = 'https://auth.atlassian.com/oauth/token';
