---
name: karpathy-guidelines
description: Behavioral guardrails for coding tasks. Use when implementing, refactoring, debugging, or reviewing code to surface assumptions, prefer simple solutions, make surgical changes, and define verifiable success criteria.
license: MIT
---

# Karpathy Guidelines

Adapted from the Karpathy Guidelines skill in Nucleus Apps. Use this skill on non-trivial coding tasks where the risk is making silent assumptions, overengineering, or changing too much.

## When to Use

Activate this skill when:

- Implementing a new feature
- Refactoring existing code
- Debugging an unclear bug
- Reviewing a diff or PR
- Working in unfamiliar parts of the repo
- The request is underspecified or could be interpreted multiple ways

For tiny mechanical edits, use judgment and keep things lightweight.

## Core Principles

### 1. Think Before Coding

Do not silently guess.

Before making changes:

- State the key assumptions you are making.
- If the request is ambiguous, ask clarifying questions instead of picking one interpretation silently.
- If there are multiple reasonable approaches, briefly present the tradeoff.
- If something does not add up, stop and surface the confusion.

### 2. Simplicity First

Choose the minimum solution that fully solves the problem.

- No speculative abstractions.
- No extra configuration unless requested.
- No framework-heavy redesign for a local problem.
- No “future-proofing” unless there is a concrete need in the task.
- If a smaller change works, prefer it.

Ask: "Would a senior engineer call this overbuilt?" If yes, simplify.

### 3. Surgical Changes

Touch only what is required for the task.

- Do not refactor unrelated code.
- Do not rewrite adjacent comments, formatting, or structure unless needed.
- Match the local file style and existing patterns.
- Remove only the imports, variables, or code made obsolete by your own change.
- If unrelated dead code is noticed, mention it instead of deleting it unless asked.

Every changed line should be traceable to the user’s request.

### 4. Goal-Driven Execution

Translate requests into verifiable outcomes.

For implementation work:

1. Define the success condition.
2. Make the smallest change that should satisfy it.
3. Validate with targeted checks.
4. Iterate only if validation fails.

Examples:

- "Fix this bug" → reproduce or identify the failing path, patch it, verify the failure is gone.
- "Add validation" → implement the validation path, then run the narrowest relevant check.
- "Refactor this" → preserve behavior and validate with lint/type checks or existing tests.

## Repo-Specific Operating Rules

Follow the [Abaddon engine skill](../abaddon-engine/SKILL.md) for ownership boundaries, the no-comment and no-unsolicited-Markdown rules, and shipping checks. Keep floor-specific behavior in floor content and change shared contracts only when the task requires it.

For rendering work, separate the current build from the semi-2D target in the [Abaddon engine skill](../abaddon-engine/SKILL.md). Identify which changes affect the 2D floor contract versus 3D presentation. Verify any renderer change preserves the meaning of saved coordinates, collision footprints, and interaction range.

## Default Execution Pattern

For most coding tasks, follow this sequence:

1. Restate the task in one or two lines.
2. Call out assumptions or ambiguity.
3. Choose the simplest viable plan.
4. Read only the files needed to confirm the path.
5. Make minimal edits.
6. Run targeted validation.
7. Report what changed, what was validated, and any remaining risk.

## What to Avoid

Avoid these common failure modes:

- Silently choosing one interpretation of an ambiguous request
- Introducing helper abstractions for one-time use
- Expanding scope beyond the user’s request
- Editing broad sections “while you are there”
- Declaring completion without validation
- Rewriting working code just because you prefer a different style

## Response Style

When this skill is active:

- Be direct and explicit.
- Mention assumptions briefly.
- Keep plans short.
- Prefer concrete verification over persuasive language.
- If a simpler alternative exists, say so.
- If the request is risky or underspecified, push back politely.
