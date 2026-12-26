# Releasing

## Changelog fragments

Every PR that changes `src/` adds one file, `changelog.d/<issue>.<type>.md`, instead of editing `CHANGELOG.md`.

- `<type>` is `breaking`, `added`, `changed` or `fixed`: the sections of `CHANGELOG.md`.
- The content is the entry text, without the leading `- `. It may span several lines.
- The issue number becomes a link to the issue. For a change with no issue, use `+<slug>.<type>.md`: the entry gets no link.
- CI fails a PR that changes `src/` without a new fragment. A PR that needs none carries the `no-changelog` label.

## Prerequisites

[`uv`](https://docs.astral.sh/uv/): the changelog is built with `uvx towncrier`, no Python install needed.

## Push rule

Push only explicit refs: `git push origin <branch>` for PRs, `git push origin v<version>` for the tag; `main` changes only through PRs. Never `--tags`, `--follow-tags`, `--all` or `--mirror`.

## Steps

1. Branch `release-<version>` from an up-to-date `main`.
2. Set `version` in `package.json`. The release PR is the only change that bumps it.
3. Run `pnpm changelog`. It reads the version from `package.json`, writes the section into `CHANGELOG.md`, appends the `[<version>]: …/releases/tag/v<version>` link reference the section heading points to, and deletes the fragments. Check the result.
4. Commit as `chore(release): <version>` and open a PR into `main`.
5. Once merged, tag the merge commit on `main`, not the PR's head: `git tag v<version> <merge-sha>` and `git push origin v<version>`.
6. Publish the GitHub release for the tag, with the new `CHANGELOG.md` section as notes: `pnpm -s release-notes <version> > notes.md`, then `gh release create v<version> --verify-tag --title v<version> --notes-file notes.md`. `pnpm release-notes` prints the section of one version, whichever heading form it has (`## 0.4.0 - …` or `## [x.y.z] - …`).

[`deploy-storybook.yml`](.github/workflows/deploy-storybook.yml) deploys Storybook on every push to `main`, and on a release when `publish.yml` starts it on `main`. Each run builds two Storybooks into one Pages site: the latest release at the root, and `main` under `/next/`. Each Storybook shows its version and commit in the sidebar title and under the Documentation page title.

- **Root.** Every run picks the highest `v<major>.<minor>.<patch>` tag on `main` whose version npm serves: never a prerelease, a tag off `main`, or a version whose publish is not approved yet. It checks nothing else about that version, not its provenance nor its deprecation. When the registry does not answer, the run fails and the site stays as it is. A release, prereleases aside, never puts a root lower than its own version: if the registry answers that the version does not exist, minutes after it served it, the run fails; re-run the failed jobs of `publish.yml`, which starts a new deploy. A push to `main` has no version of its own: that same late answer puts the release before at the root, until the next deploy. The root is not npm `latest`, which follows the last publish: a backport released after a newer version moves `latest`, not the root.
- **After a release.** Pages reports success for a deploy made by the tag's own run, and [goes on serving the old site](https://github.com/actions/deploy-pages/issues/383). So `publish.yml` dispatches `deploy-storybook.yml` on `main`, with the tag as its `release` input, and waits for that run. Once deployed, the run reads `versions.json` at the root of the site, `{"root": "<tag>", "next": "<commit>"}`, for up to 15 minutes, longer than the 10 minutes a cache may keep it. It fails when the root is not the version the build chose, and the release's run fails with it. For a backport, that version is the higher release, which stays at the root.
- **`/next/`.** A push to `main` runs the gates, then builds the pushed commit. A release builds the commit of the last run that deployed `main`: a run of this repository, on a push or a dispatch, whose latest attempt ran the gates and succeeded, and whose commit is still on `main`. The deploy of another release does not count: it skips the gates. When the live run was re-run and that attempt failed or still waits, this is the deploy before it, until the next push to `main`. The release fails when there is none, and does not run the gates again: `publish.yml` ran them on the tag. The scripts that make both choices come from the tip of `main`, so `/next/` can be a commit older than them.
- **Order.** Runs deploy one at a time, and none cancels another that waits, up to [100 in the queue](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#concurrency). A release waits behind the deploys of `main` already queued, gates included. Its `publish.yml` run ends only after its deploy, and the next tag's run starts only then: right after a burst of merges, the next `npm publish` waits for all of them. After 350 minutes, the release's run gives up and fails, while the deploy it started stays queued.
- **Re-runs.** After a failed deploy, or when the root still shows the previous version after a release, use "Re-run all jobs" on the latest `main` run of `deploy-storybook.yml`: it chooses the root again and replaces the site. "Re-run failed jobs" can deploy the site built by the first attempt, whose root may be older than the current one. Each attempt uploads the site under its own name (`github-pages-<attempt>`), so a second attempt does not fail on the first one's artifact.
- The `github-pages` environment only needs its `main` branch policy ([repository settings](docs/development/repository-settings.md#the-github-pages-environment)): no tag deploys.
- Both builds use `main`'s Node.js (`.nvmrc`) and pnpm. A release that no longer builds with them fails every run, so no `/next/` deploy goes out until the next release.

## Publishing to npm

[`publish.yml`](.github/workflows/publish.yml) publishes `@msqd/lydia` on every `v*` tag, through npm trusted publishing (GitHub OIDC): no token is stored, provenance is automatic.

1. `check-tag` fails unless the tag is `v` and a semantic version, prerelease or not, without build metadata, that version is the one in `package.json`, and its commit is an ancestor of `origin/main`.
2. `gates` runs the test workflow, which builds and packs once and runs the consumer check on that tarball. It logs the tarball name and its `sha256`, and uploads the tarball as the `package` artifact once every gate passed.
3. `build` has no `id-token` and installs and builds nothing: it downloads the tarball and checks its sha256 against the gates'. If the version is already on npm, the publish is skipped.
4. `publish` runs under the `npm` environment (a required reviewer approves it) with `id-token: write`. It checks out nothing, installs nothing and builds nothing: it downloads the tarball, checks its sha256, name and version against the gates and the tag, and runs `npm publish <tarball> --access public` with the dist-tag `latest`, or `next` for a prerelease version.
5. `verify` runs once `publish` succeeded, with no `id-token`, no `npm` environment and no checkout. It downloads the tarball and checks its sha256, then polls the registry with a backoff, up to 15 minutes: an answer that is still empty fails with "not served by the registry yet", an integrity that differs from the tarball fails at once. The log states how long the registry took. It then checks, for up to 5 minutes, that the version carries a SLSA provenance (`dist.attestations.provenance.predicateType` is `https://slsa.dev/provenance/v1`). A version published without it fails the job, so `consumer-registry` does not run: see [Published without provenance](#published-without-provenance).
6. [`consumer-registry.yml`](.github/workflows/consumer-registry.yml) installs the published version from the registry into the consumer fixture and runs `test/consumer/check.mjs`. It also runs by hand, for a version published by hand: `gh workflow run consumer-registry.yml -f version=<version>`.
7. `storybook` starts `deploy-storybook.yml` on `main` and fails if that run does (Steps, above), once `verify` passed, or when the version was already on npm. It has `actions: write` only; the permission to deploy stays in the run it starts.

Run manually (`workflow_dispatch`), on any ref, the workflow stops after `build` with `npm publish --dry-run`, skipped when the version is already on npm: nothing is published, the tarball is still uploaded.

`prepublishOnly` runs `pnpm build`, so a publish by hand from a checkout never ships a stale `dist/`. `pnpm pack` and `npm publish <tarball>` do not run it: CI builds once. A release is never published from a checkout: the first one below publishes the CI tarball.

## Before the first tag

Each prerequisite, with the command that verifies it. The settings themselves (environment, rulesets, Actions policy, security features, merge settings), their commands and a full read-only check are in [docs/development/repository-settings.md](docs/development/repository-settings.md).

| Prerequisite | Command | Expected |
| --- | --- | --- |
| The repository is public (npm does not generate provenance for private repositories) | `gh api repos/msqd/lydia --jq .visibility` | `public` |
| An environment named `npm`, with a required reviewer | `gh api repos/msqd/lydia/environments --jq '.environments[] \| select(.name == "npm") \| .protection_rules'` | a `required_reviewers` rule |
| A ruleset on `v*` tags that only admins can create, update or delete | `gh api repos/msqd/lydia/rulesets --jq '.[] \| {name, target, enforcement}'` | a `tag` ruleset, `active` |
| Default workflow permissions set to read | `gh api repos/msqd/lydia/actions/permissions/workflow --jq .default_workflow_permissions` | `read` |
| Actions are enabled | `gh api repos/msqd/lydia/actions/permissions --jq .enabled` | `true` |
| Private vulnerability reporting is on | `gh api repos/msqd/lydia/private-vulnerability-reporting --jq .enabled` | `true` |

Create the `npm` environment before the first tag: a missing environment is created on the fly, with no protection.

## First release (0.6.0)

npm only lets you configure a trusted publisher on a package that already exists, so 0.6.0 is published by hand. It is the tarball CI built, not a build from a checkout. 0.6.0 carries no provenance; later versions do.

1. Check the list above, then merge the release PR (Steps 1 to 4).
2. Dispatch the workflow on the merged `main`: `gh workflow run publish.yml --ref main`. Find the run: `gh run list --workflow publish.yml --limit 1 --json databaseId,headSha`. Its `headSha` is the merge commit.
3. When it is green, read the sha256 the gates logged: `gh run view <id> --log | grep 'sha256='`.
4. Download the tarball and compare: `gh run download <id> -n package`, then `sha256sum msqd-lydia-0.6.0.tgz`. The two hashes must be equal.
5. Publish it, with 2FA: `npm publish ./msqd-lydia-0.6.0.tgz --access public --otp <code>`.
6. Tag the merge commit and push only the tag (Steps, 5). Its run sees the version on npm, skips the publish and deploys Storybook. Run the registry check: `gh workflow run consumer-registry.yml -f version=0.6.0`.
7. Create the GitHub release (Steps, 6), appending the sha256 and the run URL to the notes.

## After the first publish

1. Add the trusted publisher: `npm trust github @msqd/lydia --file publish.yml --repo msqd/lydia --env npm --allow-publish`. A new configuration must complete its first successful publish within 2 days, so do it shortly before the next release.
2. Check it: `npm trust list @msqd/lydia`.
3. In the package settings on npmjs.com, under Publishing access, choose "Require two-factor authentication and disallow tokens". Without it, any npm account with write access to `@msqd` can publish around every GitHub gate.
4. Revoke every token that could publish: `npm token list`, then `npm token revoke <id>`.

From then on, pushing the tag publishes the package once the `npm` environment is approved. Steps 5 and 6 stay.

## Bad publish

Look at what the registry holds first: `npm view @msqd/lydia time dist-tags`.

- **Broken but harmless.** Publish a patch through the normal steps. Then `npm deprecate @msqd/lydia@<bad> "<reason>, use <good>"`, and if `latest` still points at the bad version, `npm dist-tag add @msqd/lydia@<good> latest`.
- **Malicious code or a leaked secret.** `npm unpublish @msqd/lydia@<bad>` works within 72 hours of the publish; after that, contact npm support. The version number is burned: it can never be published again. Rotate the leaked secret, then publish a patch.
- **Compromised maintainer or publisher.** `npm trust revoke` the publisher (`npm trust list @msqd/lydia` shows it), revoke all tokens (`npm token revoke`), rotate 2FA. Check `npm view @msqd/lydia time` for versions nobody released, and their provenance: a release from this repository shows its workflow run, one published around it shows none. Delete rogue tags (`git push origin :refs/tags/v<version>`; the tag ruleset leaves that to admins) and publish a GitHub security advisory.
- **Storybook regression.** A deploy always rebuilds the root from the highest release npm serves. Under `/next/`: re-run the deploy of a good `main` commit (`gh run rerun <id>`, from `gh run list --workflow deploy-storybook.yml --branch main --event push`; without `--event`, the list can hold runs of a fork's `main`), or revert the change on `main`. Revert when the run is more than [30 days](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) old, or when it uploaded its site as `github-pages`, without an attempt number: it runs the workflow of its own commit, and whether GitHub accepts the second upload is not known. At the root: publish a patch release, whose run redeploys. A dispatch off `main` builds both and deploys nothing.

### Published without provenance

The `verify` job failed at "Verify the registry holds the provenance": the version is on npm and its integrity matches the CI tarball, but the registry shows no SLSA provenance, or not yet. `consumer-registry` and `storybook` did not run. The version still becomes the Storybook root at the next push to `main`: the deploy only checks that npm serves it.

1. Check the version is on the registry: `npm view @msqd/lydia@<version> version` prints it; an unknown version fails with `E404`. Then wait a few minutes (the attestations can lag the integrity) and check by hand: `npm view @msqd/lydia@<version> dist.attestations.provenance.predicateType`. It prints `https://slsa.dev/provenance/v1` once the provenance is there, and nothing before.
2. If it is there, run the skipped consumer check: `gh workflow run consumer-registry.yml -f version=<version>`.
3. If it never appears, the version is a bad publish: take the first case above. Publish a patch, deprecate the bad version pointing to it, then move `latest` if it still points at the bad version.

"Re-run failed jobs" redoes the check, the registry consumer check and the Storybook deploy, nothing else; "Re-run all jobs" redoes neither check and does not publish, but deploys Storybook.

- "Re-run failed jobs" (`gh run rerun <id> --failed`) re-runs `verify`, `consumer-registry` and `storybook` only: `gates`, `build` and `publish` succeeded, do not run again and [keep their outputs from the first attempt](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs). `verify` downloads the `package` artifact that attempt uploaded. `npm publish` does not run again, nor the `npm` environment approval.
- "Re-run all jobs" (`gh run rerun <id>`) runs every job again, the whole gates included: they build, pack, test and upload a new `package` artifact. GitHub does not document whether the first attempt's `package` blocks that upload, and [`upload-artifact`](https://github.com/actions/upload-artifact/blob/cf430e030ddbb5b0abf93d22962f4752f3646cd9/README.md#inputs) fails when an artifact of that name already exists: if it does, `build`, `publish` and `verify` do not run. Otherwise `build` finds the version on npm, so `publish` is skipped, and so are `verify` and `consumer-registry`: the version is not verified again. `storybook` runs, since npm serves the version.

Whichever artifact a re-run downloads, `build`, `publish` and `verify` check it against the sha256 in the `gates` outputs they receive, and stop when it differs (before `npm publish`, for the first two).

### Publish failed after the upload

`npm publish` can upload and still exit non-zero (a lost response, a step timeout). `publish` is then `failure`, so `verify`, `consumer-registry` and `storybook` are skipped (the next push to `main` moves the root), and neither re-run verifies the version: "Re-run failed jobs" runs `npm publish` again, which fails on the existing version, and "Re-run all jobs" skips `publish` and so `verify`. Check by hand what `verify` would have, then run the consumer check.

1. Check the version is on the registry: `npm view @msqd/lydia@<version> version` prints it; an unknown version fails with `E404`. The registry lags (`verify` waits up to 15 minutes): on `E404`, wait a few minutes and check again before concluding the upload failed. If it is still not there, the upload failed: re-run the failed jobs.
2. Find the run of the tag: `gh run list --workflow publish.yml --event push --branch v<version>` (a dispatch run built another tarball). When several runs match (the tag was deleted and pushed again), take the one whose `Publish` job failed (`gh run view <id>`; after a re-run, also `gh run view <id> --attempt 1`). Then download its tarball into a new, empty directory `<dir>`: `gh run download <id> -n package -D <dir>`. Compare the integrity: `echo "sha512-$(openssl dgst -sha512 -binary <dir>/msqd-lydia-<version>.tgz | openssl base64 -A)"` and `npm view @msqd/lydia@<version> dist.integrity` must print the same value. A bare `sha512-` means the command failed (no tarball in `<dir>`), not the publish. If `Publish` failed in more than one of those runs, compare with each of their tarballs, each downloaded into its own directory. If none matches, the version is a bad publish: see above.
3. Check the provenance: `npm view @msqd/lydia@<version> dist.attestations.provenance.predicateType` prints `https://slsa.dev/provenance/v1`. Nothing yet may only be lag: wait a few minutes. If it never appears, see [Published without provenance](#published-without-provenance).
4. Run the skipped consumer check: `gh workflow run consumer-registry.yml -f version=<version>`.
