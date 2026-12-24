# Setup & Installation

## Prerequisites

Install the following tools before working on Planning Poker:

| Tool             | Required Version                                                    | Notes                                                                                                              |
| ---------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Node.js          | Current 22.x, at least `22.22.0`, or a compatible newer LTS release | `engines.node` requires at least 22.22.0 on Node 22 (needed by React Router 8) or Node 24 and later. CI uses 22.x. |
| pnpm             | `11.1.1`                                                            | Use the version pinned in `packageManager`; the declared engine floor is `>=9.0.0`.                                |
| Git              | A version with worktree support                                     | Required for source control and isolated feature work.                                                             |
| Firebase project | Your development project with Firestore enabled                     | Required for real sessions; `.env.example` contains dummy values.                                                  |
| Java             | 25 or later, optional                                               | Required only for the Firestore emulator (`pnpm test:rules`).                                                      |
| Docker           | Optional                                                            | Required only for container builds.                                                                                |

## Clone The Repository

```bash
git clone https://github.com/rfoerthe/planning-poker.git
cd planning-poker
```

For forks or private mirrors, replace the URL with `[Placeholder: repository URL]`.

## Install Dependencies

```bash
pnpm install
```

Use the lockfile when installing in CI:

```bash
pnpm install --frozen-lockfile
```

Installing also runs the `prepare` script, which sets up the Husky Git hooks. See [Format Code](#format-code).

## Configure Environment Variables

Copy the example file:

```bash
cp .env.example .env
```

Update `.env` with Firebase configuration:

```text
VITE_FB_API_KEY=[Placeholder: Firebase API key]
VITE_FB_AUTH_DOMAIN=[Placeholder: Firebase auth domain]
VITE_FB_PROJECT_ID=[Placeholder: Firebase project ID]
VITE_FB_STORAGE_BUCKET=[Placeholder: Firebase storage bucket]
VITE_FB_MESSAGING_SENDER_ID=[Placeholder: Firebase messaging sender ID]
VITE_FB_APP_ID=[Placeholder: Firebase app ID]
VITE_FB_MEASUREMENT_ID=[Placeholder: Firebase measurement ID]
```

`.env` is ignored by Git, so a new worktree created with `git worktree add` does not contain it; copy it over or export the variables. `.worktreeinclude` lists `.env` for tools that copy such files into the worktrees they create, such as Claude Code.

Keep local environment files out of version control. Vite embeds `VITE_*` values in the browser build, so these variables must not contain private server secrets. Firebase access protection depends on Firestore rules, not on hiding the web configuration.

The app does not sign users in or connect to a Firestore emulator automatically. Deploy the rules from `firestore.rules` to your project before using it; see [Firestore Rules](#firestore-rules).

### Admin Credentials For Maintenance Scripts

The `games:*` scripts use the Firebase Admin SDK, because the Firestore rules do not let clients list sessions or change the deletion lock. They need `VITE_FB_PROJECT_ID` and [Application Default Credentials](https://cloud.google.com/docs/authentication/application-default-credentials):

1. In the Firebase console, open **Project settings > Service accounts** and generate a new private key.
2. Store the JSON file outside the repository and restrict access to it.
3. Add its absolute path to `.env` or export it:

   ```text
   GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
   ```

The key grants full access to the project's data and bypasses the rules. Never commit it, never give it a `VITE_` prefix, and delete it in the console when it is no longer needed. If the Google Cloud CLI is installed, `gcloud auth application-default login` works without a key file.

## Start Local Development

```bash
pnpm run dev
```

Open the local app:

```text
http://localhost:5173
```

Vite opens the default browser automatically. Setting `PORT` selects a different port and disables automatic browser opening.

## Run Tests

```bash
pnpm test
```

The test command runs the Vitest/Testing Library suite followed by the Node.js tests in `scripts/*.test.mjs`:

- `deploy.test.mjs` covers the deploy wrapper with fake local CLI binaries.
- `firebase-dependencies.test.mjs` checks that the installed Firebase CLI still works with the dependency overrides in `pnpm-workspace.yaml`. Remote writes are mocked.

Neither contacts Firebase.

### Firestore Rules Tests

```bash
pnpm test:rules
```

This starts the Firestore emulator with `firestore.rules` and the demo project `demo-planning-poker`, then runs `tests/rules/`. The tests run the app's own service and repository code against the rules, check that direct access outside those rules is denied, and run the maintenance scripts. They need Java 25 or later and never reach a real project. The first run downloads the emulator.

## Run Linting

```bash
pnpm lint
```

The command runs [Oxlint](https://oxc.rs/docs/guide/usage/linter) with the rules in `.oxlintrc.json`. Oxlint parses TypeScript itself, so linting does not depend on the installed TypeScript version. Run linting before opening a pull request.

## Format Code

```bash
pnpm format        # rewrite files
pnpm format:check  # report only
```

Prettier uses `.prettierrc`; `.prettierignore` excludes the lockfile, the vendored `public/fonts.css`, and `design-concepts/`. A Husky pre-commit hook runs `lint-staged`, which formats all staged files. CI runs `pnpm format:check` and fails on unformatted files.

## Run Type Checking

```bash
pnpm typecheck
```

`pnpm build` does not type check, so run this separately. CI runs it on every push and pull request.

## Build For Production

```bash
pnpm build
```

The production build output is generated in:

```text
dist/
```

## Preview Production Build

```bash
pnpm preview
```

The configured preview command serves on:

```text
http://localhost:5000
```

## Docker Setup

### Build Docker Image

Pass `.env` as a build secret, which the Dockerfile mounts for the Vite build:

```bash
docker build --secret id=myenv,src=.env -t planning-poker .
```

`.dockerignore` does not exclude `.env`, so a local `.env` is also copied into the builder stage. The final Nginx image receives only `dist`, but the builder layers and build cache can contain the file.

### Run Docker Container

```bash
docker run -d -p 8080:80 --name planning-poker planning-poker
```

Open:

```text
http://localhost:8080
```

### Stop And Remove Container

```bash
docker stop planning-poker
docker rm planning-poker
```

## Firebase Hosting Setup

The repository includes `firebase.json` configured for a single-page application:

```json
{
  "hosting": {
    "public": "dist",
    "ignore": [],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ]
  }
}
```

The same file points to `firestore.rules` and configures the local emulator.

The Firebase CLI is installed as a development dependency. The deploy scripts load `.env`, if it exists, using Node's `--env-file-if-exists` option and pass `VITE_FB_PROJECT_ID` explicitly to the CLI as `--project`. There is no `.firebaserc` or repository-specific default project.

Set `VITE_FB_PROJECT_ID` and the other Firebase settings in `.env` (or export them, for example in CI or a Claude Code environment) to your target project, then log in and deploy:

```bash
pnpm exec firebase login
pnpm run deploy
```

`pnpm run deploy` validates the project ID is present, cleans `dist`, builds the app, and deploys only Firebase Hosting. A missing or empty project ID stops the command before cleanup or deployment; a missing `.env` file alone does not, as long as the variables are exported. A failed build prevents deployment; Firebase failures return a nonzero exit status.

For a preview:

```bash
pnpm run preview-deploy
```

This uses the same configuration and build steps, then deploys to the `preview` Hosting channel with a 14-day expiry. A preview build still uses the database configured in `.env`; a preview channel does not isolate session data.

Both scripts share `scripts/deploy.mjs`. Values already exported in the calling environment take precedence over `.env`, as with the maintenance scripts. The resulting `VITE_FB_PROJECT_ID` is passed to both the build and the Firebase CLI, so Vite's mode-specific environment files cannot select a different database project for this deployment. Keep the other Firebase configuration values consistent with that project. Change `.env` (or the exported environment) to select a target; the wrapper does not accept additional CLI arguments.

Direct Firebase CLI commands do not read `VITE_FB_PROJECT_ID` automatically and must still receive `--project YOUR_FIREBASE_PROJECT_ID`. `firebase.json` remains required for Hosting configuration.

## Firestore Rules

`firestore.rules` is the source of truth for database access. `pnpm run deploy` and `pnpm run preview-deploy` publish only Hosting, so deploy the rules separately:

```bash
pnpm test:rules
pnpm exec firebase deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
```

This replaces the rules of the whole database. Collections other than `games` become inaccessible to clients, so add rules for them first if the project uses any.

## Localization Setup

The application currently ships in German only. `src/locales/de.ts` contains the translations, and `src/config/i18n.ts` imports them into the bundle with `de` as the active, fallback, and only supported language. There is no language switch or runtime locale-file fetch.

To add a language, create a resource alongside `de.ts`, register it in `resources` and `supportedLngs`, and implement language selection. Check all translation keys and UI layouts. Markdown documentation remains English.

## Troubleshooting

| Issue                                         | Likely Cause                                                | Resolution                                                                        |
| --------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| App starts but Firestore calls fail           | Missing or invalid `.env` values, or rules that deny access | Confirm Firebase variables, restart Vite, and check the deployed Firestore rules. |
| `games:*` reports no usable admin credentials | No admin credentials configured                             | See [Admin Credentials](#admin-credentials-for-maintenance-scripts).              |
| Build fails with dependency mismatch          | pnpm lockfile or Node version drift                         | Use a current Node 22.x release and run `pnpm install --frozen-lockfile`.         |
| Tests fail in CI but pass locally             | Environment or dependency version mismatch                  | Match CI Node version and run clean install.                                      |
| CI fails at "Check formatting"                | Files were committed without the pre-commit hook            | Run `pnpm format` and commit the result.                                          |
| Docker build cannot find Firebase config      | Build secret missing                                        | Pass `--secret id=myenv,src=.env`.                                                |
| Routes 404 after deploy                       | SPA rewrites missing                                        | Confirm `firebase.json` rewrite to `/index.html`.                                 |
