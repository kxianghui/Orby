# Orby Floating Copy Ball

[中文](README.md) | [English](README.en.md)

A general-purpose Chrome extension (Manifest V3): injects a floating ball on matching pages. Hover to open a panel, then click any item to copy its preset text to the clipboard.

It is site-agnostic — you decide, through "rules", which pages show the ball and which templates they display.

## Features

- **Rule-based injection**: each rule has a `urlPattern` and a set of text templates; the floating ball is injected only on pages that match a rule. Pages that don't match are left completely untouched.
- **Per-page independence**: different pages match different rules and show only the templates of the matched rule(s).
- **Multi-rule merge & dedupe**: when a page matches multiple rules, templates are merged in rule order, deduplicated by content (first occurrence kept), and grouped by rule.
- **Toolbar icon state**: on matching pages the toolbar icon is shown in color; when unmatched or temporarily disabled it shows a dimmed (grayscale) icon with a tooltip.
- **Temporarily disable per tab**: click the colored toolbar icon to temporarily hide the floating ball on the current tab, and click again to restore. This state lives in `storage.session` (in-memory, cleared automatically when the browser restarts) and does not affect other tabs.
- **Floating ball**: fixed at the bottom-right, draggable, and remembers its last position. Hovering expands the panel; a high enough z-index keeps it from affecting page layout.
- **Add templates from the panel**: after expanding the panel, the `+` icon next to a rule name (tooltip "Add template") lets you enter a template name (optional) and content and save it without opening the options page. New templates are inserted at the top of that rule.
- **Gear entry in panel**: a gear at the top-right of the panel opens the options page in one click.
- **Lightweight feedback**: shows a "Copied" toast on success.
- **Options page**: add/edit/delete rules, manage templates within each rule; collapsed template content previews only the first characters — click to open a dialog with the full content (scrolls when tall); drag the handle on the left of a template to reorder (rules keep their natural order); includes a match tester and JSON import/export; duplicate templates are flagged.
- **Persistence**: configuration is stored in `chrome.storage.local`; changes refresh already-open pages in real time.

## Installation

1. Open `chrome://extensions/`.
2. Enable "Developer mode" in the top-right corner.
3. Click "Load unpacked" and select this project's root directory (the one containing `manifest.json`).

## Usage

1. In `chrome://extensions/` find Orby, click "Details" → "Extension options" to open the options page (or click "Extension options" on the extension card).
2. Click "Add rule":
   - Optionally fill in an **alias**: when non-empty, it is used as the group title in the floating ball panel (easier to identify).
   - Fill in the **URL pattern** (see the syntax below; separate multiple addresses with `|`).
   - Under the rule, "Add template" and fill in the template name (optional) and content.
3. Open a page that matches the rule: the floating ball appears at the bottom-right and the toolbar icon turns colored.
4. Hover the floating ball to expand the panel; click an item to copy its content. Drag the ball to reposition it.
5. If you don't want the ball on a page for now, click the colored toolbar icon to hide it, and click again to restore.

### URL pattern syntax

- **Wildcard (default)**: `*` matches any characters (including `/`); all other characters are literal.
  - `https://example.com/docs/*` matches every page under `https://example.com/docs/`.
  - `https://example.com/*` matches the whole site.
- **Multiple addresses**: separate patterns with `|`; matching any one is enough.
  - `https://a.com/*|https://b.com/docs/*`
- **Regex**: starts with `/` and ends with `/` (flags such as `i` allowed).
  - `/^https:\/\/example\.com\/.*/i`
  - A regex containing `|` (e.g. `/^(a|b)\.com/`) is treated as a single regex and is not split into multiple addresses.

Use the "Match test" on the options page to enter a URL and see in real time which rules match and which templates would be shown.

### Import / Export

- "Export" downloads the current configuration as `orby-config.json`.
- "Import" replaces the current configuration with a selected JSON file; if the structure is invalid, an error is shown and the existing configuration is left unchanged.

## Permissions

| Permission | Purpose |
|---|---|
| `storage` | Store rule configuration locally (`chrome.storage.local`) and per-tab temporary-disable state (`chrome.storage.session`) |
| `clipboardWrite` | Write template content to the clipboard when an item is clicked (triggered by user gesture) |
| `<all_urls>` / content script on all sites | Rules are defined by the user at runtime, so target sites cannot be known in advance; the ball is injected only on pages that match a rule, and unmatched pages are left untouched |

This extension **collects and uploads no data**. All configuration stays in the local browser.

## Project structure

```
manifest.json              # MV3 manifest
icons/                     # Extension icons (including dimmed toolbar *-dim.png)
src/
  background/
    background.js          # Background: open options, toolbar icon on/off, per-tab temporary disable
  shared/
    config.js              # Config model, normalization, validation, storage, import/export
    matcher.js             # URL matching (wildcard/regex) and template merge + dedupe
  content/
    content.js             # Content orchestration: self-match, inject, SPA watch, live update, disable handling
    ball.js                # Floating ball UI (Shadow DOM, drag, panel, copy, toast)
    clipboard.js           # Copy (async clipboard → execCommand fallback)
    styles.js              # Floating ball styles (constructed stylesheet, CSP-resistant)
  options/
    options.html/.css/.js  # Options page
```

## Testing

Pure-logic modules (config, matching, clipboard fallback) use Node's built-in test runner:

```bash
node --test src/shared/config.test.js src/shared/matcher.test.js src/content/clipboard.test.js
```

## Notes & limitations

- The preferred copy method is `navigator.clipboard.writeText` (requires a secure context). On non-secure contexts such as `http://`, it automatically falls back to `document.execCommand('copy')`.
- Does not inject into restricted pages such as `chrome://` or the Chrome Web Store (a browser limitation).
- On `file://` pages, you may need to enable "Allow access to file URLs" in the extension details first.
- The panel is built only from rules matched by the current URL; there are no global templates.

## License

This project is open source under the [MIT License](LICENSE).
