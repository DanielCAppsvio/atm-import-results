import { blake2b } from 'blakejs';
import nacl from 'tweetnacl';

export const sealedBox = (message, recipientPublicKey) => {
    const ephemeral = nacl.box.keyPair();
    const nonce = blake2b(concat(ephemeral.publicKey, recipientPublicKey), undefined, nacl.box.nonceLength);
    return concat(ephemeral.publicKey, nacl.box(message, nonce, recipientPublicKey, ephemeral.secretKey));
};

export const toBase64 = bytes => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));

export const fromBase64 = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));

const concat = (first, second) => {
    const joined = new Uint8Array(first.length + second.length);
    joined.set(first);
    joined.set(second, first.length);
    return joined;
};
