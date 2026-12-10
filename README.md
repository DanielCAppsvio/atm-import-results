# ATM import results

A GitHub Action that imports JUnit XML test results into a test execution of **Appsvio Test Management (ATM)** for Jira, and a page that connects a repository to ATM without installing anything locally.

## Connect a repository

**Install the app (recommended).** Open [ATM Import Results](https://github.com/apps/atm-import-results) and press **Install**, then choose the repository. GitHub takes you to the connection page, and does so again whenever you change the repositories of the installation. The app stays listed in the repository under Settings › Integrations › GitHub Apps. The app only has read access to repository metadata; it cannot read your code or your secrets.

**Or open the connection page directly:** <https://danielcappsvio.github.io/atm-import-results/>. Installing the app is optional; the page works the same without it.

The connection page signs you in to Atlassian in the browser and gives you one value. Store it in the repository as the secret `ATM_CONNECTION` (Settings › Secrets and variables › Actions › New repository secret). No GitHub token is needed.

Before you start, create an OAuth 2.0 (3LO) integration in the [Atlassian Developer Console](https://developer.atlassian.com/console/myapps/), add Appsvio Test Management to its permissions and set the callback URL to the address of the connection page.

The page runs entirely in the browser and talks only to Atlassian. Its source is in [`connect-page/`](connect-page/README.md).

## Use the action

```yaml
concurrency:
  group: atm-results-import
  cancel-in-progress: false

jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      actions: read
    steps:
      # ... run the tests so that they write JUnit XML reports ...

      - name: Upload results to ATM
        if: always()
        uses: DanielCAppsvio/atm-import-results@v1
        with:
          files: reports/junit.xml
          site: your-site.atlassian.net
          project-id: ${{ vars.ATM_PROJECT_ID }}
          issue-type-id: ${{ vars.ATM_TEST_EXECUTION_ISSUE_TYPE_ID }}
          connection: ${{ secrets.ATM_CONNECTION }}
```

For each report the action creates an import in ATM, uploads the file, starts the import, waits for the result and writes a table to the job summary. The runner needs Node.js 22.12 or newer (add `actions/setup-node` before the step when the runner has an older one), the GitHub CLI and `unzip`; GitHub-hosted runners include them.

### Inputs

| Input | Required | Description |
| --- | --- | --- |
| `files` | yes | JUnit XML report files, separated by spaces or new lines |
| `connection` | yes | The value from the connection page, stored as a secret |
| `site` | yes | Address of the Jira site to import into, such as `your-site.atlassian.net` (or pass `cloud-id`) |
| `test-execution-key` | no | Test execution to import into. Leave empty to create one per run |
| `project-id`, `issue-type-id` | when creating | Numeric ids of the Jira project and of the test execution work type |
| `summary` | no | Summary of the created test execution |
| `add-missing-test-cases` | no | Add test cases the test execution does not contain yet (default `true`) |
| `create-missing-test-cases` | no | Create Generic test cases for tests without a work item key (default `false`) |
| `fail-on-not-imported` | no | Fail the step when some tests were not imported (default `false`) |

Instead of `connection` you can pass its parts separately: `client-id`, `client-secret` and `refresh-token`. `app-id` and `env-id` default to the production ATM app; set them only for another environment.

### How the refresh token is kept

Atlassian returns a new refresh token on every use and the old one stops working. The action stores the new one, encrypted with a key derived from the client secret, as a workflow artifact named `atm-refresh-token-…`, and the next run starts from the newest artifact. The `ATM_CONNECTION` secret is only the starting point and is never changed.

- The job needs `permissions: actions: read` to find the artifact of the earlier run.
- Keep the `concurrency` group so that two runs never refresh at the same time, and use one connection per repository.
- Artifacts are kept for 90 days, or shorter when the repository or organization says so. After a longer break between runs, sign in on the connection page again and replace the secret.

## Repository layout

- `action.yml`, `import.sh`, `state.mjs`, `atm.mjs` – the action; `atm.mjs` is a bundled build of the ATM CLI, `state.mjs` encrypts the stored refresh token.
- `docs/` – the published connection page.
- `connect-page/` – sources, build and tests of the connection page.
