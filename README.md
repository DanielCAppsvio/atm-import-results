# ATM CI connect

A static page that connects a GitHub repository to Appsvio Test Management (ATM) without installing anything locally. The user signs in to Atlassian in the browser and the page stores the OAuth credentials, including the refresh token, as secrets and variables of the repository. The ATM import action then works as usual.

Everything runs in the browser. The page talks only to `auth.atlassian.com`, `api.atlassian.com` and `api.github.com`; there is no backend.

## What the page writes

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `ATM_CLIENT_ID`, `ATM_CLIENT_SECRET` | the OAuth 2.0 (3LO) integration |
| Secret | `ATM_REFRESH_TOKEN` | obtained from Atlassian after the user approves |
| Secret | `GH_SECRETS_TOKEN` | the GitHub token typed on the page; the action uses it to store the rotated refresh token |
| Variable | `ATM_CLOUD_ID` | the Jira site of the login, read from Atlassian |
| Variable | `ATM_APP_ID`, `ATM_ENV_ID` | from the Advanced section, production by default |

## Run locally

```bash
npm install
npm run build
npm run dev
```

Open `http://localhost:8765/callback`. That URL must be the callback URL of the OAuth integration.

`npm test` checks that libsodium can open the secrets the page encrypts for GitHub.

## Publish on GitHub Pages

1. Create a public repository (GitHub Pages needs a public repository on the free plan) and push this project to it.
2. In the repository open Settings, Pages, choose **Deploy from a branch**, branch `main`, folder `/docs`, and save.
3. After a minute the page is served at `https://OWNER.github.io/REPOSITORY/`. The page prints its own address as the callback URL to register.
4. Optional: point a custom domain at it in the same settings screen.

`docs/app.js` is the built bundle and is committed, so Pages needs no build step. Run `npm run build` after changing anything in `src/`.

## How a customer uses it

1. In the Atlassian Developer Console create an OAuth 2.0 (3LO) integration, add Appsvio Test Management to its permissions and set the callback URL to the address of the page.
2. In GitHub create a fine-grained token for the repository with **Secrets** and **Variables** set to read and write.
3. Open the page, enter the client ID, client secret, repository and token, and press Connect.
4. Approve the access on the Atlassian screen. The page returns, stores the secrets and variables and shows the workflow step to add.

## Security notes

- The client secret and the GitHub token are kept in `sessionStorage` of the tab only while the browser is redirected to Atlassian and back, and are removed when the flow ends or fails.
- A Content Security Policy limits scripts to this origin and network calls to the three hosts above.
- The refresh token is never displayed.
