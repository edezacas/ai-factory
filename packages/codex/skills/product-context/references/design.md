# DESIGN.md

An agent that builds a screen finds the tokens, the shared components and the newest style by reading the code. The file is for what the code cannot tell it.

- Which style new screens follow and which ones not to copy, when several are in use.
- What the user decided against what the code shows, such as a component that is being dropped.
- What to do where the style has no answer, such as a missing component or a change to an old screen.

Do not list components, variables or sizes, and do not explain how to use them.

It follows the [DESIGN.md format](https://github.com/google-labs-code/design.md), so other tools can read it. The format recommends descriptive prose and full tokens. Write rules, and in the header only the primary colour and the body type, because a value copied from the code goes stale when the code changes.

````md
---
name: <project>
colors:
  primary: "<value>"
typography:
  body:
    fontFamily: <value>
    fontSize: <value>
---

## Overview

- New screens follow `<file with the tokens>`, as in `<screen>`.

## Components

- <Decision that the code does not show>.

## Do's and Don'ts

- Do not copy `<old file>` or the screens that use it.

## Open

- <Choice>: <options>. Ask before choosing.
````

Sections go in this order, and only those with rules: Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion, Voice & Content Strategy, Components, Do's and Don'ts, Open.

## Find where the design is going

- Start from the theme, which is the variables, the tokens, the global styles and the configuration of the component library.
- Date the styles and the newest screens with `git log`. A palette that few files use may be the new one, and an old style can still get changes.
- Leave out third-party and generated styles.
- When two styles are both in recent use, ask which one wins.
- If a value changes per customer or theme, write what it derives from and never a fixed value.

## Check it

- Every path, component and value written exists in the code. If a rule needs something that does not exist yet, its line says so.
- `npx @google/design.md lint DESIGN.md` reports no error. It rejects values that CSS resolves at runtime, such as `var()`, so leave those out of the header and write them as a rule. If it cannot run, say so.
