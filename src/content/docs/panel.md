---
title: Embeddable panel
group: Integrate
order: 4
summary: One script tag that puts the panel inside your own screens.
---

The panel shows Go / No-Go, what to fix, and Accept / Dismiss on suggestions, inside your own screen. It is a web component with no framework and no dependencies (about 3 KB gzipped).

```html
<script src="https://niryatiqai.vercel.app/panel.js" defer></script>
<niryatiq-panel shipment="SHP-118" key="pk_your_publishable_key" api="https://niryatiqai.vercel.app/api/v1"></niryatiq-panel>
```

## Attributes

| Attribute | Meaning |
|---|---|
| `shipment` | The shipment reference |
| `key` | A **publishable** key (`pk_…`). Never put a secret key in a page |
| `api` | The API base URL. Default `/api/v1` |
| `theme` | `light` (default) or `dark` |
| `compact` | Fewer details, at most three findings |

Change an attribute and the panel reloads. It checks for changes every few seconds while the tab is visible and updates itself.

## Events

Both bubble and cross the shadow boundary, so you can listen on `document`.

```js
document.addEventListener("niryatiq:verdict", (e) => {
  // e.detail = { verdict: "go" | "no_go" | "checking", blockers: [...], warnings, inrAtRisk, ... }
  saveButton.disabled = e.detail.verdict !== "go";
});
document.addEventListener("niryatiq:decision", (e) => console.log(e.detail.decision, e.detail.finding.ruleId));
```

## Styling

Set CSS variables on the element: `--nq-ink`, `--nq-bg`, `--nq-line`, `--nq-muted`, `--nq-go`, `--nq-stop`, `--nq-warn`, `--nq-accent`, `--nq-on-accent`, `--nq-radius`, `--nq-font`.

```css
niryatiq-panel { --nq-accent: #0a7a5a; --nq-radius: 2px; --nq-font: "Segoe UI", sans-serif; }
```

> [!NOTE]
> A publishable key can read a shipment and accept or dismiss suggestions. It cannot approve anything that sends an email or places a call. Ask for the key to be limited to your site's address.
