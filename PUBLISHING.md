# Publishing VoltFetch

Package name: **`@camozdevelopment/voltfetch`** (public scoped package).

> **npm scope:** Must match your npm username or organization. If yours differs from `camozdevelopment`, change the `name` field in `package.json` before publishing.

## 1. Create the GitHub repository

1. On GitHub, create a new repository: **`CamozDevelopment/voltfetch`** (empty, no README if you already have one locally).
2. From this project root:

```bash
git init
git add .
git commit -m "chore: initial release @camozdevelopment/voltfetch v0.2.0"
git branch -M main
git remote add origin https://github.com/CamozDevelopment/voltfetch.git
git push -u origin main
```

Use SSH if you prefer: `git@github.com:CamozDevelopment/voltfetch.git`.

## 2. Publish to npm

1. Log in (one-time per machine):

```bash
npm login
```

2. Ensure the **`@camozdevelopment`** scope exists on npm under your account (or create an npm org with that name).

3. Publish (scoped packages need explicit public access):

```bash
npm publish --access public
```

`prepublishOnly` will run lint, build, and tests first.

## 3. After publish

- Confirm: `https://www.npmjs.com/package/@camozdevelopment/voltfetch`
- Optional: add the npm package link to the GitHub repo **About** section and enable **GitHub Actions** (CI is in `.github/workflows/ci.yml`).
