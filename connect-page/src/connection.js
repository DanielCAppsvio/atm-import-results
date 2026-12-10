export const encodeConnection = ({ clientId, clientSecret, refreshToken, site, appId, envId }) => {
    const json = JSON.stringify({ clientId, clientSecret, refreshToken, site, appId, envId });
    return btoa(String.fromCharCode(...new TextEncoder().encode(json)));
};

export const normalizeSite = value => {
    const host = value
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/[/?#].*$/, '');
    return HOST_PATTERN.test(host) ? host : undefined;
};

export const SECRET_NAME = 'ATM_CONNECTION';

const HOST_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
