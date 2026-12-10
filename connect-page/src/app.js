import { buildAuthorizeUrl, exchangeCode, listSites } from './atlassian.js';
import { checkAccess, saveSecrets, saveVariables } from './github.js';

const start = () => {
    byId('callback-url').textContent = redirectUri();
    byId('connect-form').addEventListener('submit', event => {
        event.preventDefault();
        beginAuthorization(readForm()).catch(showError);
    });
    byId('restart').addEventListener('click', restart);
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

const beginAuthorization = async form => {
    const [owner, repository] = form.repository.split('/');
    if (!owner || !repository) {
        throw new Error('Enter the repository as owner/name.');
    }
    setBusy(true);
    await checkAccess({ owner, repository, token: form.githubToken }).finally(() => setBusy(false));
    const state = randomState();
    const cloudId = new URLSearchParams(location.search).get('cloudId') ?? undefined;
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...form, owner, repository, state, cloudId }));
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
    setStep('step-save', 'active');
    const target = { owner: pending.owner, repository: pending.repository, token: pending.githubToken };
    const secrets = await saveSecrets(target, {
        ATM_CLIENT_ID: pending.clientId,
        ATM_CLIENT_SECRET: pending.clientSecret,
        ATM_REFRESH_TOKEN: tokens.refreshToken,
        GH_SECRETS_TOKEN: pending.githubToken,
    });
    const variables = await saveVariables(target, {
        ATM_CLOUD_ID: site.id,
        ATM_APP_ID: pending.appId,
        ATM_ENV_ID: pending.envId,
    });
    setStep('step-save', 'done');
    sessionStorage.removeItem(PENDING_KEY);
    showDone({ ...pending, site, secrets, variables });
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

const showDone = ({ owner, repository, site, secrets, variables }) => {
    byId('done-target').textContent = `${owner}/${repository}`;
    byId('done-site').textContent = site.url;
    byId('done-secrets').textContent = secrets.join(', ');
    byId('done-variables').textContent = variables.join(', ');
    byId('workflow-snippet').textContent = WORKFLOW_SNIPPET;
    show('done-view');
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

const readForm = () =>
    Object.fromEntries(FIELDS.map(field => [field, byId(field).value.trim()]));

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

const setBusy = isBusy => {
    byId('connect').disabled = isBusy;
    byId('connect').textContent = isBusy ? 'Checking the repository…' : 'Connect';
};

const randomState = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(STATE_BYTES)), byte => byte.toString(16).padStart(2, '0')).join('');

const redirectUri = () => `${location.origin}${location.pathname}`;

const byId = id => document.getElementById(id);

const PENDING_KEY = 'atm-ci-connect';
const INSTALLATION_PARAM = 'installation_id';
const STATE_BYTES = 16;
const FIELDS = ['clientId', 'clientSecret', 'repository', 'githubToken', 'appId', 'envId'];
const PREFILLED_FIELDS = ['appId', 'envId'];
const VIEWS = ['form-view', 'progress-view', 'site-view', 'done-view', 'error-view'];
const WORKFLOW_SNIPPET = `- name: Upload results to ATM
  if: always()
  uses: DanielCAppsvio/atm-import-results@v1
  with:
    files: reports/junit.xml
    project-id: \${{ vars.ATM_PROJECT_ID }}
    issue-type-id: \${{ vars.ATM_TEST_EXECUTION_ISSUE_TYPE_ID }}
    cloud-id: \${{ vars.ATM_CLOUD_ID }}
    app-id: \${{ vars.ATM_APP_ID }}
    env-id: \${{ vars.ATM_ENV_ID }}
    client-id: \${{ secrets.ATM_CLIENT_ID }}
    client-secret: \${{ secrets.ATM_CLIENT_SECRET }}
    refresh-token: \${{ secrets.ATM_REFRESH_TOKEN }}
    secrets-token: \${{ secrets.GH_SECRETS_TOKEN }}`;

start();
