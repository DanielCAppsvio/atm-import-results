import { buildAuthorizeUrl, exchangeCode, missingAtmScopes } from './atlassian.js';
import { SECRET_NAME, encodeConnection } from './connection.js';

const start = () => {
    byId('callback-url').textContent = redirectUri();
    byId('connect-form').addEventListener('submit', event => {
        event.preventDefault();
        beginAuthorization(readForm());
    });
    byId('restart').addEventListener('click', restart);
    byId('copy-value').addEventListener('click', copyValue);
    const query = new URLSearchParams(location.search);
    const pending = readPending();
    if (query.has('error')) {
        showError(new Error(query.get('error_description') ?? query.get('error')));
    } else if (query.has('code')) {
        history.replaceState(null, '', redirectUri());
        resume(pending, query.get('code'), query.get('state')).catch(showError);
    } else {
        show('form-view');
    }
};

const beginAuthorization = form => {
    const state = randomState();
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...form, state }));
    location.assign(buildAuthorizeUrl({ clientId: form.clientId, redirectUri: redirectUri(), state }));
};

const resume = async (pending, code, state) => {
    if (!pending || pending.state !== state) {
        throw new Error('This page has no connection in progress. Start again from the form.');
    }
    show('progress-view');
    setStep('step-token', 'active');
    const tokens = await exchangeCode({ ...pending, code, redirectUri: redirectUri() });
    setStep('step-token', 'done');
    sessionStorage.removeItem(PENDING_KEY);
    showDone(encodeConnection({ ...pending, refreshToken: tokens.refreshToken }), tokens.grantedScopes);
};

const showDone = (connection, grantedScopes) => {
    const missing = missingAtmScopes(grantedScopes);
    byId('granted-scopes').textContent = grantedScopes.join(' ') || 'none';
    byId('missing-scopes').textContent = missing.join(', ');
    byId('scope-warning').hidden = missing.length === 0;
    byId('secret-name').textContent = SECRET_NAME;
    byId('secret-value').value = connection;
    byId('workflow-snippet').textContent = WORKFLOW_SNIPPET;
    show('done-view');
};

const copyValue = async () => {
    await navigator.clipboard.writeText(byId('secret-value').value);
    byId('copy-value').textContent = 'Copied';
    setTimeout(() => {
        byId('copy-value').textContent = 'Copy value';
    }, COPIED_LABEL_MS);
};

const showError = error => {
    sessionStorage.removeItem(PENDING_KEY);
    byId('error-message').textContent = error.message;
    show('error-view');
};

const restart = () => {
    sessionStorage.removeItem(PENDING_KEY);
    location.assign(redirectUri());
};

const readForm = () => Object.fromEntries(FIELDS.map(field => [field, byId(field).value.trim()]));

const readPending = () => {
    const stored = sessionStorage.getItem(PENDING_KEY);
    return stored ? JSON.parse(stored) : undefined;
};

const show = viewId =>
    VIEWS.forEach(id => {
        byId(id).hidden = id !== viewId;
    });

const setStep = (id, state) => {
    byId(id).dataset.state = state;
};

const randomState = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(STATE_BYTES)), byte => byte.toString(16).padStart(2, '0')).join('');

const redirectUri = () => `${location.origin}${location.pathname}`;

const byId = id => document.getElementById(id);

const PENDING_KEY = 'atm-ci-connect';
const STATE_BYTES = 16;
const COPIED_LABEL_MS = 2000;
const FIELDS = ['clientId', 'clientSecret'];
const VIEWS = ['form-view', 'progress-view', 'done-view', 'error-view'];
const WORKFLOW_SNIPPET = `jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      actions: read
    steps:
      # ... run the tests so that they write a JUnit XML report ...

      - name: Upload results to ATM
        if: always()
        uses: DanielCAppsvio/atm-import-results@v1
        with:
          files: reports/junit.xml
          site: your-site.atlassian.net
          project-id: \${{ vars.ATM_PROJECT_ID }}
          issue-type-id: \${{ vars.ATM_TEST_EXECUTION_ISSUE_TYPE_ID }}
          connection: \${{ secrets.${SECRET_NAME} }}`;

start();
