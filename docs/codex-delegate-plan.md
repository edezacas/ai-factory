# Bring delegate to Codex CLI

A developer should be able to install ai-factory, open Codex CLI in their own repository, invoke `delegate`, and take a change through planning, implementation, review and approval. Codex owns the conversation with the user throughout. The starting point is [delegate 0.15.0](../skills/productivity/delegate/SKILL.md) at `d0c02de`. The branch's outstanding Claude evaluations are tracked in [PLAN.md](../PLAN.md).

## What stays shared

Keep one source for the workflow, the [implementer](../agents/implementer.md) and [verifier](../agents/verifier.md) instructions, the task and progress templates, and the Node scripts. A correction to the scope check, the report format or the checkpoint rules should reach both clients. Client-specific files should cover invocation, resource discovery, agent launch and resume, skill loading, and model or permission settings.

The project owns `harness.json` and the plan under `docs/plans/<work>/`. The installed skill owns its scripts and templates. Both clients run the scripts from the project root. The scripts already choose gate steps, enforce scope and commit a passing stage.

## 1. Prove delegation from Codex

Start with a local skill and a disposable Git project. Prove the following before choosing the final package layout.

| Operation | Evidence to collect |
|---|---|
| Start the workflow | An explicit skill invocation starts planning. An ordinary coding request leaves delegate inactive. Use the Codex invocation policy in the skill's `agents/openai.yaml`. |
| Launch the implementer | The parent passes the task file path to a fresh child. The child reads the task, `tdd` and `code-design`, applies a project rule copied into the task, and returns the existing report format. Check the launch context for a marker present only in the parent's conversation. |
| Return a stage for correction | Capture the child identifier. Send the gate or scope failure to that same child and verify that it can continue its work. |
| Request independent verification | Only on request, start a fresh verifier with the plan path and branch base. It reads `review-change`, receives no implementer report, identifies a known defect and leaves the working tree unchanged. |

Try native Codex subagents with the role instructions bundled as resources. Record how each child obtains its required skills and what permissions it actually inherits. An unchanged tree demonstrates reviewer behaviour. To claim enforced read-only access, also show that a write attempt is denied. If independent permissions or fresh context require a separate Codex session, test the existing [antz execution and resume path](https://github.com/edezacas/antz) before building another launcher. Record the installation cost of that choice.

This milestone ends with a working launch and resume mechanism, its permission guarantees and the Codex CLI version used. Standalone named agents are a separate distribution decision if users need to invoke either role outside the workflow. [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [Codex skills](https://learn.chatgpt.com/docs/build-skills)

## 2. Package and install

Ship a Codex plugin from this repository alongside the Claude Code plugin. Include `delegate`, its assets and the skills the workflow calls: `ask-me`, `tdd`, `code-design`, `review-change` and `write-why`. Resolve assets relative to the installed skill. Keep model choices in the client integration.

Install from a local marketplace into a clean Codex profile, then repeat from a Git marketplace ref before documenting release commands. Start a new session in an unrelated repository. Check that the explicit invocation works, the two roles resolve, scripts and templates come from the installed package, and the project needs no copy of ai-factory. If named agent TOMLs or a separate CLI are required, test and document their installation too. Repeat the Claude plugin smoke test after any shared source or layout change. [Plugin packaging and marketplaces](https://developers.openai.com/plugins/build/plugins)

## 3. Exercise the installed workflow

Use a fixture with separate `api/` and `client/` gate steps and a step that applies to both. Agree on a plan with an ordinary stage and a later checkpoint. The existing single-area fixture cannot distinguish a selective close from a full one.

1. Run the full gate on the clean base. In the ordinary API stage, introduce an out-of-scope edit and verify that closing fails without a commit. Resume the implementer, correct it and close with `--affected`. Check the recorded `steps` in `.harness/log.jsonl` for the API and shared checks.
2. At the checkpoint, inspect the diff since the previous checkpoint and run the full gate. Verify that the client check runs and a failure blocks the commit. For a visible change, inspect the running app at desktop and mobile widths, or record the unavailable check in `PROGRESS.md`.
3. Confirm that the parent stops for the user's review. Resume the work from `PROGRESS.md` in a fresh parent session. Exercise the optional verifier, then approve and check the existing finish sequence, including the final full gate if a selective fix followed the last full gate.

Run the script suite and record the installation source, CLI version, actual gate steps, commits, child-session evidence and anything left unverified. Record a measurement in [docs/measurements.md](measurements.md) when it decides whether to keep an adaptation. Document Codex support once the installed workflow passes.

## Later clients

For Antigravity CLI (`agy`) and Pi, reuse the two-area scenario and the same role instructions. For each client, identify how it launches an isolated worker, returns a failed stage to it, invokes a verifier and distributes the required resources. Choose its native plugin or package after a real project exercises those operations. Use those results to decide which parts of the Codex integration merit sharing.
