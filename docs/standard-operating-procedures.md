# Standard Operating Procedures

## Purpose

This document defines repeatable operational workflows for Planning Poker. Use it as the checklist source for contribution, testing, deployment, maintenance, and release activities.

## Roles And Responsibilities

| Role                   | Responsibilities                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| Contributor            | Implements changes, adds tests, updates docs, opens pull requests.                          |
| Reviewer               | Reviews correctness, maintainability, accessibility, tests, and documentation.              |
| Maintainer             | Merges approved changes, manages releases, deployment access, and production configuration. |
| Project Manager        | Tracks scope, priorities, roadmap, stakeholder communication, and release readiness.        |
| Moderator/User Support | Reports issues, validates user workflows, and contributes usability feedback.               |

## SOP: Contribution Workflow

1. Sync with the default branch.
2. Create a dedicated Git worktree with a feature branch.
3. Install dependencies with `pnpm install`, which also sets up the Git hooks. Copy `.env` into the worktree if it is missing.
4. Make the smallest coherent change.
5. Add or update tests for behavior changes.
6. Run `pnpm format:check`; use `pnpm format` to fix findings.
7. Run `pnpm lint`.
8. Run `pnpm typecheck`.
9. Run `pnpm test`.
10. Run `pnpm test:rules` when Firestore access, `firestore.rules`, or the maintenance scripts change.
11. Run `pnpm build`.
12. Update documentation when behavior, setup, or operations change.
13. Open a pull request with a summary, screenshots for UI changes, and test evidence.

The pre-commit hook runs `lint-staged` and formats staged files with Prettier. It does not run linting, type checking, or tests.

### Pull Request Checklist

- [ ] The change has a clear user or maintenance purpose.
- [ ] TypeScript types remain strict and meaningful.
- [ ] Components use functional React patterns and hooks.
- [ ] Shared business logic lives in `src/service/` when appropriate.
- [ ] Persistence code remains isolated in `src/repository/`.
- [ ] New UI follows existing Material UI and CSS conventions.
- [ ] Tests cover new or changed logic.
- [ ] `pnpm format:check` passes.
- [ ] `pnpm lint` passes.
- [ ] `pnpm typecheck` passes.
- [ ] `pnpm test` passes.
- [ ] `pnpm test:rules` passes, and `firestore.rules` covers any new collection, field, or write.
- [ ] `pnpm build` passes.
- [ ] Documentation is updated, or no documentation change is needed.

## SOP: Testing

### Local Test Procedure

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Check formatting:

   ```bash
   pnpm format:check
   ```

3. Run linting:

   ```bash
   pnpm lint
   ```

4. Run type checking:

   ```bash
   pnpm typecheck
   ```

5. Run tests:

   ```bash
   pnpm test
   ```

6. Build the app:

   ```bash
   pnpm build
   ```

7. For UI changes, manually verify:

   - Home page loads.
   - A game can be created.
   - A participant can join.
   - A player can vote.
   - Votes can be revealed.
   - The session can be reset.
   - A player can be removed.
   - German UI text renders without untranslated keys.
   - Light, dark, and system theme preferences work.

### CI Test Procedure

GitHub Actions runs on pushes and pull requests targeting `master`, and can be started manually with `workflow_dispatch`. It uploads a build artifact; it does not deploy the app.

The workflow:

1. Checks out code.
2. Sets up Node 22.x.
3. Installs pnpm.
4. Restores pnpm cache.
5. Runs `pnpm install --frozen-lockfile`.
6. Runs `pnpm format:check`.
7. Runs `pnpm lint`.
8. Runs `pnpm typecheck`.
9. Runs `pnpm test` (Vitest and isolated Node.js script tests).
10. Runs `pnpm test:rules` against the Firestore emulator.
11. Runs `pnpm build`.
12. Uploads `dist` as a build artifact, kept for 30 days.

`[Placeholder: Add status badge ownership and required check policy.]`

## SOP: Deployment To Firebase Hosting

### Preconditions

- The pull request is approved.
- CI checks are passing.
- The `version` field in `package.json` is raised according to semantic versioning.
- [CHANGELOG.md](../CHANGELOG.md) has an entry for the new version.
- Firebase project access is confirmed.
- Production environment variables are available.
- Firestore rules are reviewed for the release. If `firestore.rules` changed, the rules are deployed as described in [Firestore Rules](#sop-firestore-rules).
- `[Placeholder: Confirm release approver.]`

### Deployment Steps

Confirm `VITE_FB_PROJECT_ID` and the other Firebase settings in `.env`, including any overrides exported in the shell or CI environment. Both deploy scripts load `.env` if it exists and explicitly use the resulting project ID for the build and Hosting target. `pnpm run deploy` combines a clean build and Hosting deployment; `pnpm run preview-deploy` publishes to a 14-day preview channel in the same project. See [Firebase Hosting Setup](setup-installation.md#firebase-hosting-setup).

1. Check out the target release branch.
2. Install dependencies:

   ```bash
   pnpm install --frozen-lockfile
   ```

3. Authenticate if needed:

   ```bash
   pnpm exec firebase login
   ```

4. Build and deploy:

   ```bash
   pnpm run deploy
   ```

   The script stops if the project ID is missing from both `.env` and the environment, the build fails, or Firebase reports an error.

5. Validate production:

   - Home page loads.
   - A new game can be created.
   - A second browser can join the game.
   - Voting and reveal work.
   - Browser console has no critical runtime errors.

6. Record deployment notes in `[Placeholder: release log location]`.

## SOP: Firestore Rules

The rules limit clients to the documents and fields the app uses: single sessions can be read by ID, but not listed; locked sessions cannot be deleted; and only the maintenance scripts can change the lock.

1. Change `firestore.rules` and add or update tests in `tests/rules/`.
2. Run `pnpm test:rules`.
3. If the app starts writing a new field, deploy the rules before the app. If it stops using one, deploy the app first.
4. Deploy with `pnpm exec firebase deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID`.
5. Create, join, play, and delete a session in two browsers.
6. If something fails, restore the previous version from the rules history in the Firebase console, then fix it in the repository. Do not leave edits that exist only in the console; the next deployment overwrites them.

## SOP: Docker Release

### Build

```bash
docker build --secret id=myenv,src=.env -t planning-poker:[version] .
```

### Run Smoke Test

```bash
docker run -d -p 8080:80 --name planning-poker planning-poker:[version]
```

Open `http://localhost:8080` and verify the app loads.

### Push

The helper `push-image.sh [version]` tags the local `planning-poker:latest` image as `ghcr.io/rfoerthe/planning-poker:[version]` and pushes it; the default version is `latest`. When using the versioned build above, first add the local tag it expects:

```bash
docker tag planning-poker:[version] planning-poker:latest
./push-image.sh [version]
```

Authenticate to GHCR with an account permitted to push that package, or tag and push to your own registry. `run-image.sh` runs `planning-poker:latest` on port 3000. `build-image.sh` pulls the current branch, removes `dist` and `node_modules`, reinstalls dependencies, updates the browserslist database, and builds without passing the `.env` secret. It then depends on a local `.env` being copied with the build context; use the explicit build command above to pass the configuration deliberately.

## SOP: Dependency Updates

Dependabot checks npm packages and GitHub Actions every Monday (`.github/dependabot.yml`). Minor and patch updates of npm packages arrive in one grouped pull request, major updates individually, and all GitHub Actions updates in one group. At most five npm pull requests are open at a time.

1. Review the changelog of major updates and check their Node.js requirement against `engines.node` in `package.json`.
2. Wait for CI to pass. The script tests also exercise the installed Firebase CLI.
3. When a fix for a transitive dependency cannot be reached by a normal update, add an override with the advisory ID to `pnpm-workspace.yaml`.
4. Remove overrides once they no longer constrain anything, and run `pnpm audit` to confirm.
5. Update the setup guide when tool or Node.js requirements change.

## SOP: Session Data Maintenance

### Command-Line Maintenance

All commands use the Firebase Admin SDK with the project in `VITE_FB_PROJECT_ID` and the credentials described in [Admin Credentials](setup-installation.md#admin-credentials-for-maintenance-scripts). They bypass the Firestore rules, so check the target project first.

```bash
pnpm games:list
pnpm games:list --json
pnpm games:lock <document-id>
pnpm games:unlock <document-id>
pnpm games:delete <document-id> [<document-id>...]
```

Listing orders sessions by creation date, newest first, with locked sessions last. JSON output includes participant names. Lock and unlock change only `isLocked`; they do not stop voting or freeze a session. Deletion removes the players subcollection and then the game, skips locked documents, and prompts for confirmation. Comma-separated IDs are also accepted. `--yes` (or `-y`) skips confirmation and is required in a non-interactive terminal. Missing IDs are reported and produce a nonzero exit status.

### Cleanup Procedure

There is no automatic age-based cleanup. Sessions remain until explicitly deleted through the app or the CLI.

1. Confirm the target Firebase project in `.env` and the sessions approved for deletion.
2. Run `pnpm games:list` (or `pnpm games:list --json`) and review creation dates, participant counts, and lock flags.
3. Protect sessions that must be retained with `pnpm games:lock <document-id>`.
4. Run `pnpm games:delete <document-id> [<document-id>...]` for the selected sessions and review the confirmation prompt. Locked sessions are skipped.
5. Check the output and list sessions again to verify the result. Record the cleanup in `[Placeholder: operations log location]`.

### Caution

Deleting Firestore documents and subcollection documents is destructive. Production cleanup should be approved and logged.

## SOP: Incident Response

### Severity Levels

| Severity | Definition                                            | Response Target                  |
| -------- | ----------------------------------------------------- | -------------------------------- |
| Sev 1    | App unavailable or data writes failing for all users. | `[Placeholder: response target]` |
| Sev 2    | Core game workflows broken for many users.            | `[Placeholder: response target]` |
| Sev 3    | Localized bug with workaround.                        | `[Placeholder: response target]` |
| Sev 4    | Cosmetic, documentation, or minor usability issue.    | `[Placeholder: response target]` |

### Response Steps

1. Confirm the user impact.
2. Check recent deployments or dependency changes.
3. Reproduce the issue locally or in staging.
4. Inspect browser console errors and Firestore access behavior.
5. Decide whether to roll forward, roll back, or mitigate with configuration.
6. Communicate status to stakeholders.
7. Open a follow-up issue for root cause and prevention.

## SOP: Documentation Maintenance

Update docs when changing:

- Setup requirements.
- Environment variables.
- Firestore data model.
- User workflows.
- Deployment process.
- Test or release process.
- Moderator/admin capabilities.

Keep all Markdown documentation in English. Every documentation update should prefer concrete instructions over tribal knowledge. Use placeholders only when a detail is unknown and should be explicitly resolved later.

## Definition Of Done

A change is done when:

- It satisfies the agreed scope.
- It is tested locally.
- CI passes.
- Documentation is updated.
- User-facing behavior is manually checked when relevant.
- Review feedback is addressed.
- Deployment or release notes are recorded when relevant.
