import { execFileSync, spawnSync } from "node:child_process";

// Prints the commit a release builds /next/ from: that of the last successful deploy of `main`, by start time, so a
// re-run that put an older commit back counts. Runs in a full clone of the repository `GH_REPO` names. Exits 1 if there
// is none, or if GitHub does not answer.
//
// The release then runs that commit's code, and GitHub's `branch` filter is only a name: a fork's `main` or a tag `main`
// has the same one. So the events and `deployedMain` refuse them here, before any checkout of the commit.
const workflow = "deploy-storybook.yml";
const deployJob = "Deploy to GitHub Pages";
// Asked for one by one: a pull request, a fork's included, starts neither, so its runs cannot fill the 1,000 results
// GitHub returns at most per search
const events = ["push", "workflow_dispatch"];

const api = (path) =>
  JSON.parse(
    execFileSync("gh", ["api", "--paginate", "--slurp", `repos/{owner}/{repo}/actions/${path}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      maxBuffer: Number.POSITIVE_INFINITY,
    }),
  );

// The full ref: git reads the short `origin/main` as a tag of that name first
const isOnMain = (sha) =>
  spawnSync("git", ["merge-base", "--is-ancestor", sha, "refs/remotes/origin/main"]).status === 0;

// A run off the branch `main` succeeds too, with its deploy job skipped
const hasDeployed = (run) =>
  api(`runs/${run.id}/jobs?per_page=100`)
    .flatMap((page) => page.jobs)
    .some((job) => job.name === deployJob && job.conclusion === "success");

const deployedMain = (run) =>
  run.head_repository?.id === run.repository.id && isOnMain(run.head_sha) && hasDeployed(run);

const last = events
  .flatMap((event) => api(`workflows/${workflow}/runs?branch=main&event=${event}&status=success&per_page=100`))
  .flatMap((page) => page.workflow_runs)
  .sort((a, b) => Date.parse(b.run_started_at) - Date.parse(a.run_started_at))
  .find(deployedMain);

if (!last) {
  console.error("::error::No successful deploy of main to build /next/ from");
  process.exit(1);
}
console.log(last.head_sha);
