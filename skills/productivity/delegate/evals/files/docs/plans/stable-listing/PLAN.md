# Stable listing

## Goal

Listing a customer's orders no longer reorders what the repository holds, so two listings in a row never disturb each other.

## Stages

Each stage leaves the repo green, adds behaviour a test can observe and is one commit.

| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|-------|-----------|--------------|-------------------|------------|------------|
| 1 | Sort a copy | `docs/plans/stable-listing/01-sort-a-copy.md` | `listForCustomer` | newest first | `npm test` | yes |

Checkpoints, confirmed with the user: 1.
