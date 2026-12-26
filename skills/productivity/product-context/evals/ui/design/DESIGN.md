---
name: acme-app
colors:
  primary: "#1f6f5c"
typography:
  body:
    fontFamily: Inter
    fontSize: 14px
---

## Overview

- New screens follow `web/styles/tokens.css`, as in `web/screens/orders.html`.
- New screens do not load `web/styles/app.css` or `web/vendor/grid.min.css`.

## Layout

- Write layout in the screen's own `<style>`, spaced with `--ac-space`.

## Components

- Buttons are `<button class="btn">`, and `<button class="btn btn-danger">` for destructive actions. `ac-button` is being dropped.
- The token-based `.btn` and `.btn-danger` live in `web/styles/buttons.css`, loaded after `tokens.css`. That file does not exist yet. Create it on the tokens the first time a screen needs it.
- Filters use `ac-pill` for a short fixed list of options, and `ac-select` for options loaded from an API or a long list.
- If no `ac-` component exists for something, style it with tokens in the screen's `<style>`, like `.card` in `orders.html`. Once a second screen needs it, turn it into an `ac-` component in `web/components/`.

## Do's and Don'ts

- Do not copy `web/screens/returns.html`, which loads `app.css` and overrides `.btn`.
- Do not copy the screens that load `app.css`.
- When changing a screen that loads `app.css`, keep its old style and change only what was asked.
- When changing `orders.html` or `order-detail.html`, replace `<ac-button>` with `.btn`.
