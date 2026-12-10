# Connection page

A static page that connects a GitHub repository to Appsvio Test Management (ATM) without installing anything locally. The user signs in to Atlassian in the browser and the page returns one value, which holds the OAuth client, the refresh token, the address of the site and the identifiers of the app. The user stores it as the `ATM_CONNECTION` secret of the repository and the import action reads it.

Everything runs in the browser. The page talks only to `auth.atlassian.com`; there is no backend and it needs no GitHub token.

## Run locally

```bash
cd connect-page
npm install
npm run build
npm run dev
```

Open `http://localhost:8765/callback`. That URL must be the callback URL of the OAuth integration.

`npm test` checks that the action can read the connection value the page creates.

## Publishing

GitHub Pages serves the `docs/` folder of the `main` branch of this repository, so the page is at `https://OWNER.github.io/atm-import-results/`. The page prints its own address as the callback URL to register.

`docs/app.js` is the built bundle and is committed, so Pages needs no build step. The build also stamps `docs/index.html` with a hash of the script and the stylesheet, because GitHub Pages lets browsers cache them for ten minutes and a stale script next to a new page breaks the flow. Run `npm run build` in `connect-page/` after changing anything in `connect-page/src/`.

## How a customer uses it

1. In the Atlassian Developer Console create an OAuth 2.0 (3LO) integration, add Appsvio Test Management to its permissions and set the callback URL to the address of the page.
2. Open the page, enter the client ID, the client secret and the address of the Jira site, and press Connect.
3. Approve the access on the Atlassian screen. The page returns with the value to copy.
4. In the repository add the secret `ATM_CONNECTION` with that value and use the action as the page shows.

## Security notes

- The client secret is kept in `sessionStorage` of the tab only while the browser is redirected to Atlassian and back, and is removed when the flow ends or fails.
- A Content Security Policy limits scripts to this origin and network calls to `auth.atlassian.com`.
- The connection value is shown only as a masked field with a copy button and is not stored by the page.
