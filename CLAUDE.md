The contributor rules are in [CONTRIBUTING.md](CONTRIBUTING.md). Read it first.

Sprint capacity: initial 20, cap 15m, budget 8h

## Tool-specific rules

The project uses `pnpm` for dependencies and scripts, avoid using `npm`, `npx`, `yarn`, etc.  Do not use commands like
`cd /path/to/project/` since we are already in the project directory.

Avoid using commands that would require permissions or interactions from the user, when possible. Storybook runs in
the background, never use commands to start it, just ensures it builds.

Always prefer scoped test runs/updates so that it does not conflict with other changes. Do not ignore "act(...)" warnings.

Story tests run one at a time on a machine. Every command that runs them, scoped or not (`pnpm test:storybook`,
`pnpm test:all`, `make qa`...), waits for its turn: `flock -o /tmp/lydia-heavy.lock timeout 20m <command>`. Run it in the
background: the wait has no limit. Exit code 124 means that the run was cut after 20 minutes: it is not a test result.

A script that walks deployed stories fails on an error page or when the element it checks is missing, and each capture it
takes is looked at before its result is reported.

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
- Does an issue, an option offered for it, or one of its criteria (the PO's own included) rest on how an API, a tool
  or a setting behaves (what a type can express, how a tool resolves a path, whether a setting applies in the test
  runner, which rule axe applies)? Run it locally to check, never from code, comments or docs alone; a
  repository setting stays the user's, and a version held back by `minimumReleaseAge` is not run.
- Does an issue add a public field or prop fed by consumer data? Its criteria state what each absent or invalid value
  does (missing, `null`, blank, wrong type).

## Experiments

Each rule below goes into every engineer and reviewer brief, and the PO's acceptance comment on a PR says how those that
apply were followed.

Since 0.12:

- A ruling on a PR's visual departure from its target quotes measured boxes (the affected elements' heights and
  widths at 1200 px and 320 px, before and after), never a description or a capture read by eye.
- A change that replaces a library mechanism lists in its PR body what that mechanism covers, from the library's
  source or docs; each item gets a test run against the library and the replacement, or a drop the PO rules on.

Since 0.13:

- A change request that dictates a fix or a sentence names what it rests on (upstream doc, code, a run at the head).
  Without one, it states the problem only.
- Among the three reviews of a whole version, the simplify pass runs once. After a round of fixes, the adversarial audit
  and the comprehensive review run again, without it. The reviews of each PR do not change.
