import { buildAuthorizeUrl, exchangeCode, listSites } from './atlassian.js';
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
    byId('installed-notice').hidden = !query.has(INSTALLATION_PARAM);
    PREFILLED_FIELDS.filter(field => query.has(field)).forEach(field => {
        byId(field).value = query.get(field);
    });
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
    const cloudId = new URLSearchParams(location.search).get('cloudId') ?? undefined;
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...form, state, cloudId }));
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
    setStep('step-site', 'active');
    const sites = await listSites(tokens.accessToken);
    if (sites.length === 0) {
        throw new Error('This Atlassian login has no site with the app connected to the integration.');
    }
    const site = await resolveSite(sites, pending.cloudId);
    setStep('step-site', 'done');
    sessionStorage.removeItem(PENDING_KEY);
    showDone(site, encodeConnection({ ...pending, refreshToken: tokens.refreshToken, cloudId: site.id }));
};

const resolveSite = (sites, expectedCloudId) => {
    if (expectedCloudId) {
        const expected = sites.find(site => site.id === expectedCloudId);
        if (!expected) {
            throw new Error('This Atlassian login cannot reach the site this page was opened from.');
        }
        return expected;
    }
    return sites.length === 1 ? sites[0] : chooseSite(sites);
};

const chooseSite = sites =>
    new Promise(resolve => {
        const select = byId('site-select');
        select.replaceChildren(...sites.map(site => new Option(`${site.name} (${site.url})`, site.id)));
        byId('site-form').addEventListener(
            'submit',
            event => {
                event.preventDefault();
                show('progress-view');
                resolve(sites.find(site => site.id === select.value));
            },
            { once: true }
        );
        show('site-view');
    });

const showDone = (site, connection) => {
    byId('done-site').textContent = site.url;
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
const INSTALLATION_PARAM = 'installation_id';
const STATE_BYTES = 16;
const COPIED_LABEL_MS = 2000;
const FIELDS = ['clientId', 'clientSecret', 'appId', 'envId'];
const PREFILLED_FIELDS = ['appId', 'envId'];
const VIEWS = ['form-view', 'progress-view', 'site-view', 'done-view', 'error-view'];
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
          project-id: \${{ vars.ATM_PROJECT_ID }}
          issue-type-id: \${{ vars.ATM_TEST_EXECUTION_ISSUE_TYPE_ID }}
          connection: \${{ secrets.${SECRET_NAME} }}`;

start();
