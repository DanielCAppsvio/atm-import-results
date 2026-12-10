export const encodeConnection = ({ clientId, clientSecret, refreshToken }) => {
    const json = JSON.stringify({ clientId, clientSecret, refreshToken });
    return btoa(String.fromCharCode(...new TextEncoder().encode(json)));
};

export const SECRET_NAME = 'ATM_CONNECTION';
