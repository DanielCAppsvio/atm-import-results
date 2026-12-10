export const encodeConnection = ({ clientId, clientSecret, refreshToken, cloudId, appId, envId }) => {
    const json = JSON.stringify({ clientId, clientSecret, refreshToken, cloudId, appId, envId });
    return btoa(String.fromCharCode(...new TextEncoder().encode(json)));
};

export const SECRET_NAME = 'ATM_CONNECTION';
