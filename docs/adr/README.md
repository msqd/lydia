# Architecture decision records

An ADR records a decision that outlives its ticket. It merges with the code that implements it, or alone when
it ends a spike (see [Commits and pull requests](../../CONTRIBUTING.md#commits-and-pull-requests)).

## Status

Each ADR carries a status on its second line, after its date.

| Status | Meaning |
| --- | --- |
| proposed | Written, not yet agreed. |
| accepted | Agreed and in force. A release may follow in parentheses, as `accepted (0.3.0)`. |
| superseded | Replaced by a later ADR, which it names. |

## Index

| ADR | Decision | Date and status |
| --- | --- | --- |
| [1](0001-facets-narrow.md) | A multiple-choice facet narrows | 2026-10-09. Status: accepted. |
| [2](0002-nested-facet-values.md) | Nested facet values: the whole class, some codes, or the class minus codes | 2026-10-12. Status: accepted (0.3.0). |
| [3](0003-npm-distribution.md) | Lydia is distributed on npm as `@msqd/lydia` | 2026-10-19. Status: accepted. |
| [4](0004-base-types.md) | Lydia's own types are the contract of the proxy ecosystem | 2026-12-25. Status: accepted. |
| [5](0005-documentation-screenshots.md) | A command remakes the screenshots of a consumer's documentation | 2026-12-27. Status: accepted. |
