---
name: acme-app
colors:
  primary: "#1f6f5c"
typography:
  body:
    fontFamily: Inter
    fontSize: 14px
---

## Colors

- Source: `web/styles/tokens.css` (`--ac-*`). New screens link only this stylesheet.
- Never add a colour inline in a screen, old screens included.

## Typography

- Font and sizes come from `--ac-font`, `--ac-text-base` and `--ac-text-title` in `web/styles/tokens.css`. Never add a font size inline in a screen.

## Layout

- Screen root: `<main class="ac-page">`.
- Group a form or block of content in `.ac-card`.
- Spacing: `--ac-space`.

## Components

- Button: `<ac-button>`. Destructive action: `<ac-button kind="danger">`.
- Text input: `<ac-field>`.
- Date: `<ac-date>`.
- Select fed by an endpoint: `<ac-select source="…">`.
- Status filter: `<ac-pill>`.
- Table: `<ac-table source="…">`.
- No `ac-*` component for the need (checkbox, multi-select chips, search box, …): add one to `web/components/` that follows the existing `ac-*` files and uses only `tokens.css` values.

## Do's and Don'ts

- Do not use or copy from `web/styles/legacy.css`, the `u-*` classes, `web/vendor/grid.min.css`, `custom-select` or `date-picker` in new screens.
- Do not use or copy from `web/styles/theme.css` or `mk-*` in new screens. Do not take the campaign screens as a model.
- Small change to a legacy or mk screen: keep that screen's style. Rewrite of the screen: move it to ac.
