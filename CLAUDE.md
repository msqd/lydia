The contributor rules are in [CONTRIBUTING.md](CONTRIBUTING.md). Read it first.

## Tool-specific rules

The project uses `pnpm` for dependencies and scripts, avoid using `npm`, `npx`, `yarn`, etc.  Do not use commands like
`cd /path/to/project/` since we are already in the project directory.

Avoid using commands that would require permissions or interactions from the user, when possible. Storybook runs in
the background, never use commands to start it, just ensures it builds.

Always prefer scoped test runs/updates so that it does not conflict with other changes. Do not ignore "act(...)" warnings.

When giving feedback to the user after a task is completed, always stay short and succint. A few lines bullet points is
enough.

Never include references to Claude, Anthropic or any AI assistant in commit messages, pull request titles or
descriptions, code comments or documentation.

## Kickoff questions

- Does an issue change a workflow or a deploy that needs a repository setting or an environment rule (a `github-pages`
  deployment policy, a ruleset, a secret)? List each as a user-only prerequisite.
- Do the stories of the components the sprint touches render without error on `/next/`? A story that fails is a
  defect issue before the GO.
- Does an issue need a package version that `minimumReleaseAge` (`pnpm-workspace.yaml`) still refuses on the first
  day of WORK? Install refuses it until then: the issue waits for a later sprint.
- Does an issue, or an option offered for it, rest on how an API, a tool or a setting behaves (what a type can
  express, how a tool resolves a path, whether a setting applies in the test runner)? Run it locally to check, never
  from code, comments or docs alone; a repository setting stays the user's, and a version held back by
  `minimumReleaseAge` is not run.
- Does an issue add a public field or prop fed by consumer data? Its criteria state what each absent or invalid value
  does (missing, `null`, blank, wrong type).
