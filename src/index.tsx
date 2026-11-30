import nextLinkModule from "next/link.js";
import { useSearchParams } from "next/navigation.js";
import { Suspense, type AnchorHTMLAttributes, type ComponentType, type Ref } from "react";
import { addStickyParams, type Href } from "./href.js";

export {
  addStickyParams,
  isInternalHref,
  type Href,
  type Query,
  type SearchParamsLike,
  type UrlObject,
} from "./href.js";

/**
 * `next/link`'s `Link`, the type `createStickyLink` returns. Spelled `"next/link"`, without `.js`, because that is the
 * name `typedRoutes` declares its typed `Link` under. Resolved as `require` would: `next/link` is CommonJS, and that way
 * it resolves without an extension and its `default` is `Link` under every `moduleResolution`.
 */
type NextLink = typeof import("next/link", { with: { "resolution-mode": "require" } }).default;

/**
 * `next/link` is CommonJS. A bundler's default import is `Link` itself, but Node's ES module loader (and Jest's) hands
 * over the whole `module.exports`, with `Link` as its `default`.
 */
const linkExport: unknown = nextLinkModule;
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the CommonJS default is one of these two shapes
const NextLink = (
  isObject(linkExport) && "default" in linkExport ? linkExport.default : linkExport
) as NextLink;

/**
 * Link's props as this file passes them through, without typed routes' per-app `href` type: the component's outside
 * type is `typeof Link` itself (see the end of createStickyLink), so callers are checked exactly as for `Link`.
 */
type PassThroughProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: Href;
  ref?: Ref<HTMLAnchorElement>;
  [prop: string]: unknown;
};

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Link takes these props; typed routes only narrow `href`, which callers' own Link type already checked
const Link = NextLink as unknown as ComponentType<PassThroughProps>;

/** The link with the current values added. Reads `useSearchParams()`, so it sits under StickyLink's `<Suspense>`. */
function WithParams({ names, link }: { names: readonly string[]; link: PassThroughProps }) {
  const current = useSearchParams();
  return <Link {...link} href={addStickyParams(link.href, current, names)} />;
}

/**
 * A `next/link` that keeps the current page's values of `names` (from `useSearchParams()`) on every internal link that
 * doesn't set them itself.
 *
 * ```tsx
 * "use client";
 * export const StickyLink = createStickyLink(["lang", "account"]);
 *
 * // on /page?lang=tr&foo=bar
 * <StickyLink href="/page">          // → /page?lang=tr
 * <StickyLink href="/page?lang=en">  // → /page?lang=en (the link's own value wins)
 * <StickyLink href="https://…">      // unchanged, as are //host, mailto: and #anchor links
 * ```
 *
 * The result has `Link`'s own type, so it takes every `Link` prop and, with `typedRoutes`, checks `href` against the
 * app's routes. Call it at module level in a `"use client"` file: the component uses hooks.
 *
 * On a statically prerendered page the query string isn't known at build time. Each link sits in its own
 * `<Suspense>`: the prerendered HTML has the plain `href`, and the parameters are added when the page hydrates. On a
 * dynamic page they are there from the first byte.
 */
export function createStickyLink(names: readonly string[]): NextLink {
  const sticky = [...names];

  function StickyLink(props: PassThroughProps) {
    return (
      <Suspense fallback={<Link {...props} />}>
        <WithParams names={sticky} link={props} />
      </Suspense>
    );
  }
  StickyLink.displayName = `StickyLink(${sticky.join(", ")})`;

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the props are Link's, passed through untouched apart from `href`
  return StickyLink as unknown as NextLink;
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}
