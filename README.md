# ATM import results

A GitHub Action that imports JUnit XML test results into a test execution of **Appsvio Test Management (ATM)** for Jira, and a page that connects a repository to ATM without installing anything locally.

## Connect a repository

**Install the app (recommended).** Open [ATM Import Results](https://github.com/apps/atm-import-results) and press **Install**, then choose the repository. GitHub takes you to the connection page, and does so again whenever you change the repositories of the installation. The app stays listed in the repository under Settings › Integrations › GitHub Apps. The app only has read access to repository metadata; it cannot read your code or your secrets.

**Or open the connection page directly:** <https://danielcappsvio.github.io/atm-import-results/>. Installing the app is optional; the page works the same without it.

The connection page signs you in to Atlassian in the browser and stores everything the action needs in the repository:

| Kind | Name |
| --- | --- |
| Secret | `ATM_CLIENT_ID`, `ATM_CLIENT_SECRET`, `ATM_REFRESH_TOKEN`, `GH_SECRETS_TOKEN` |
| Variable | `ATM_CLOUD_ID`, `ATM_APP_ID`, `ATM_ENV_ID` |

Before you start:

1. In the [Atlassian Developer Console](https://developer.atlassian.com/console/myapps/) create an OAuth 2.0 (3LO) integration, add Appsvio Test Management to its permissions and set the callback URL to the address of the connection page.
2. In GitHub create a fine-grained token for the repository with **Secrets** and **Variables** set to read and write.

The page runs entirely in the browser and talks only to Atlassian and GitHub. Its source is in [`connect-page/`](connect-page/README.md).

## Use the action

```yaml
concurrency:
  group: atm-results-import
  cancel-in-progress: false

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      # ... run the tests so that they write JUnit XML reports ...

      - name: Upload results to ATM
        if: always()
        uses: DanielCAppsvio/atm-import-results@v1
        with:
          files: reports/junit.xml
          project-id: ${{ vars.ATM_PROJECT_ID }}
          issue-type-id: ${{ vars.ATM_TEST_EXECUTION_ISSUE_TYPE_ID }}
          cloud-id: ${{ vars.ATM_CLOUD_ID }}
          app-id: ${{ vars.ATM_APP_ID }}
          env-id: ${{ vars.ATM_ENV_ID }}
          client-id: ${{ secrets.ATM_CLIENT_ID }}
          client-secret: ${{ secrets.ATM_CLIENT_SECRET }}
          refresh-token: ${{ secrets.ATM_REFRESH_TOKEN }}
          secrets-token: ${{ secrets.GH_SECRETS_TOKEN }}
```

For each report the action creates an import in ATM, uploads the file, starts the import, waits for the result and writes a table to the job summary. The runner needs Node.js 22.12 or newer (add `actions/setup-node` before the step when the runner has an older one) and the GitHub CLI, which GitHub-hosted runners include.

### Inputs

| Input | Required | Description |
| --- | --- | --- |
| `files` | yes | JUnit XML report files, separated by spaces or new lines |
| `test-execution-key` | no | Test execution to import into. Leave empty to create one per run |
| `project-id`, `issue-type-id` | when creating | Numeric ids of the Jira project and of the test execution work type |
| `summary` | no | Summary of the created test execution |
| `add-missing-test-cases` | no | Add test cases the test execution does not contain yet (default `true`) |
| `create-missing-test-cases` | no | Create Generic test cases for tests without a work item key (default `false`) |
| `fail-on-not-imported` | no | Fail the step when some tests were not imported (default `false`) |
| `cloud-id`, `app-id`, `env-id` | yes | Jira site, ATM app and ATM environment |
| `client-id`, `client-secret`, `refresh-token` | yes | The OAuth 2.0 (3LO) integration and its refresh token |
| `secrets-token` | no | GitHub token allowed to write repository secrets, used to store the rotated refresh token |
| `refresh-token-secret-name` | no | Secret that holds the refresh token (default `ATM_REFRESH_TOKEN`) |

### Refresh token rotation

Atlassian returns a new refresh token on every use and the old one stops working. The action stores the new token back into the `ATM_REFRESH_TOKEN` secret with `secrets-token`. Keep the `concurrency` group so that two runs never refresh at the same time, and use one refresh token per repository.

## Repository layout

- `action.yml`, `import.sh`, `atm.mjs` – the action; `atm.mjs` is a bundled build of the ATM CLI.
- `docs/` – the published connection page.
- `connect-page/` – sources, build and tests of the connection page.
