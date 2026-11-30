# next-sticky-link

A `next/link` that keeps chosen query parameters from the current page, such as a `?lang=` or `?account=` that should
follow the user around the site.

```tsx
"use client";
import { createStickyLink } from "next-sticky-link";

export const StickyLink = createStickyLink(["lang", "account"]);
```

On `/page?lang=tr&foo=bar`:

| Link                                                        | Goes to                              |
| ----------------------------------------------------------- | ------------------------------------ |
| `<Link href="/page">`                                       | `/page`                              |
| `<StickyLink href="/page">`                                 | `/page?lang=tr`                      |
| `<StickyLink href="/page?lang=en">`                         | `/page?lang=en` (its own value wins) |
| `<StickyLink href={{ pathname: "/r", query: { x: "1" } }}>` | `/r?x=1&lang=tr`                     |
| `<StickyLink href="https://example.com">`                   | unchanged                            |

`foo` isn't listed, so it isn't carried. `account` isn't on the page, so nothing is added for it.

## Exactly `Link`

`createStickyLink` returns a component typed as `typeof Link`. It takes every prop `Link` takes (`prefetch`, `replace`,
`scroll`, `onNavigate`, `ref`, anchor attributes), passes them through untouched apart from `href`, and works wherever
`Link` does, including MUI's `component={StickyLink}`. With `typedRoutes: true`, `href` is checked against the app's
routes exactly as for `Link`: `<StickyLink href="/nope">` is a type error.

Call it at module level in a `"use client"` file. The component reads `useSearchParams()`, and a component made by a
function can't be handed from a server component to a client one. The `StickyLink` it returns can be rendered from
server components like any client component.

## Rules

- A parameter is added only when the `href` doesn't set it. An `href` that sets it, even to an empty value
  (`/page?lang=`), keeps its own.
- Every value the page has is carried, so `?lang=tr&lang=en` stays two values.
- Only links within the site get parameters: paths (`/a`, `a`, `../a`) and bare queries (`?a=1`). Absolute URLs,
  `//host` URLs, `mailto:` / `tel:` and `#anchor` links are left alone.
- The `href`'s own query and hash are kept, and the sticky parameters come after its own.

`addStickyParams(href, searchParams, names)` is the same logic as a plain function, for `router.push()` or `redirect()`:

```ts
router.push(
  addStickyParams("/r/ABC", new URLSearchParams(window.location.search), ["lang", "account"]),
);
```

## Static pages

When Next prerenders a page at build time, the query string isn't known. Each `StickyLink` renders inside its own
`<Suspense>`, so the prerendered HTML has the plain `href` and the parameters are added when the page hydrates. The rest
of the page stays static. On a dynamic page they are in the HTML from the first byte.

## Layouts

Next.js keeps layouts across client-side navigations. A layout that renders from the query string on the server (with
`next-server-path`, for example) keeps its first value when a `StickyLink` changes that parameter (`<StickyLink
href="/?lang=en">` on a `?lang=tr` page). Links that keep the value are fine. For a link that switches it, use a
plain `<a>` so the whole page loads, or call `router.refresh()` after navigating.

## Development

Node 26.13.1 (`.nvmrc`) and pnpm 12.23.0 (`packageManager`).

```sh
pnpm install
pnpm test       # Jest
pnpm run check  # typecheck (tsrs), lint (oxlint), format check (oxfmt); also the pre-commit hook
pnpm run build  # dist/: ES modules and .d.ts
```

CI runs the checks (`.github/workflows/checks.yml`) and Jest (`.github/workflows/test.yml`) in parallel on every pull
request, and again on every push to `main` as part of the release workflow.

## Releasing

Versions, `CHANGELOG.md`, npm and GitHub releases are handled by [Changesets](https://github.com/changesets/changesets)
and `.github/workflows/release.yml`.

1. In a pull request with a change users will notice, run `pnpm changeset`: pick `patch`, `minor` or `major` and write
   the changelog line. Commit the file it adds under `.changeset/`.
2. Once it is merged, the release workflow opens (or updates) a **Version Packages** pull request that bumps
   `version`, writes `CHANGELOG.md` and deletes the changesets.
3. Merging that pull request publishes to npm, tags `v<version>` and creates the GitHub release with the changelog
   entry. It publishes only after the checks and Jest pass on `main`.

Publishing uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers), so the repository keeps no npm
token. The very first publish needs one, because trusted publishing is set up on a package that already exists:

1. Add an npm access token that can publish as the `NPM_TOKEN` repository secret, and merge the first Version Packages
   pull request.
2. On npmjs.com, under the package's settings, add a trusted publisher: GitHub Actions, this repository, workflow
   `release.yml`.
3. Delete the `NPM_TOKEN` secret (and the token on npm).

The repository needs **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**, so
the workflow can open the Version Packages pull request.
