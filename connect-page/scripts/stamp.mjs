import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PUBLIC_DIR = fileURLToPath(new URL('../../docs/', import.meta.url));
const STAMPED_FILES = ['app.js', 'styles.css'];
const HASH_LENGTH = 10;

const hashOf = file => createHash('sha256').update(readFileSync(`${PUBLIC_DIR}${file}`)).digest('hex').slice(0, HASH_LENGTH);

const page = STAMPED_FILES.reduce(
    (html, file) => html.replace(new RegExp(`\\./${file.replace('.', '\\.')}(\\?v=[0-9a-f]+)?"`), `./${file}?v=${hashOf(file)}"`),
    readFileSync(`${PUBLIC_DIR}index.html`, 'utf8')
);
writeFileSync(`${PUBLIC_DIR}index.html`, page);
