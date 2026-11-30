/** A query object, as in `{ pathname: "/a", query: { tab: "2", tag: ["x", "y"] } }`. */
export type Query = Record<
  string,
  string | number | boolean | readonly (string | number | boolean)[] | null | undefined
>;

/**
 * The fields of Node's `UrlObject` (what `next/link` takes as an object `href`) that this package reads. Declared
 * here so the package doesn't need Node's types; a `UrlObject` fits it.
 */
export interface UrlObject {
  protocol?: string | null;
  slashes?: boolean | null;
  auth?: string | null;
  host?: string | null;
  hostname?: string | null;
  port?: string | number | null;
  pathname?: string | null;
  search?: string | null;
  query?: string | null | Query;
  hash?: string | null;
  href?: string | null;
}

/** What `next/link` takes as `href`. */
export type Href = string | UrlObject;

/** Anything with `getAll(name)`: `URLSearchParams`, or the `ReadonlyURLSearchParams` from `useSearchParams()`. */
export interface SearchParamsLike {
  getAll(name: string): string[];
}

// An RFC 3986 scheme: "https:", "mailto:", "tel:", "javascript:" …
const SCHEME = /^[a-z][a-z\d+\-.]*:/i;

/**
 * Whether a string href stays on this site: a path (`/a`, `a`, `../a`) or a query (`?a=1`). Absolute URLs, protocol
 * relative ones (`//host/…`), other schemes (`mailto:`) and same-page anchors (`#a`) don't.
 */
export function isInternalHref(href: string): boolean {
  if (href === "" || href.startsWith("#") || href.startsWith("//")) return false;
  return !SCHEME.test(href);
}

/**
 * `href` plus the values `current` has for each of `names` that `href` doesn't set itself. A parameter the href
 * already has, even empty, wins. A parameter with several values keeps them all. Links that leave the site, and hrefs
 * with nothing to add, come back unchanged as the same value.
 */
export function addStickyParams<H extends Href>(
  href: H,
  current: SearchParamsLike | null | undefined,
  names: readonly string[],
): H;
export function addStickyParams(
  href: Href,
  current: SearchParamsLike | null | undefined,
  names: readonly string[],
): Href {
  if (!current) return href;
  const values: [string, string][] = [];
  for (const name of names) for (const value of current.getAll(name)) values.push([name, value]);
  if (values.length === 0) return href;
  return typeof href === "string" ? addToString(href, values) : addToObject(href, values);
}

function addToString(href: string, values: [string, string][]): string {
  if (!isInternalHref(href)) return href;
  const hashAt = href.indexOf("#");
  const hash = hashAt === -1 ? "" : href.slice(hashAt);
  const beforeHash = hashAt === -1 ? href : href.slice(0, hashAt);
  const queryAt = beforeHash.indexOf("?");
  const path = queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt);
  const query = new URLSearchParams(queryAt === -1 ? "" : beforeHash.slice(queryAt + 1));
  if (!appendMissing(query, values)) return href;
  return `${path}?${query.toString()}${hash}`;
}

function addToObject(href: UrlObject, values: [string, string][]): UrlObject {
  if (href.protocol || href.host || href.hostname || href.slashes) return href;
  // As in Next's formatUrl (and Node's url.format), `search` wins over `query` when both are set.
  if (typeof href.search === "string" && href.search !== "") {
    const query = new URLSearchParams(href.search);
    return appendMissing(query, values) ? { ...href, search: `?${query.toString()}` } : href;
  }
  if (typeof href.query === "string") {
    const query = new URLSearchParams(href.query);
    return appendMissing(query, values) ? { ...href, query: query.toString() } : href;
  }
  const own = href.query ?? {};
  const query: Query = { ...own };
  let changed = false;
  for (const [name, value] of values) {
    if (own[name] !== undefined && own[name] !== null) continue;
    const before = query[name];
    query[name] =
      before === undefined || before === null
        ? value
        : [...(Array.isArray(before) ? before : [before]).map(String), value];
    changed = true;
  }
  return changed ? { ...href, query } : href;
}

/** Appends each value whose name `query` doesn't have. Returns whether anything was added. */
function appendMissing(query: URLSearchParams, values: [string, string][]): boolean {
  const own = new Set(query.keys());
  let changed = false;
  for (const [name, value] of values) {
    if (own.has(name)) continue;
    query.append(name, value);
    changed = true;
  }
  return changed;
}
