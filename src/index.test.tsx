import { renderToString } from "react-dom/server";
import { describe, expect, it, jest } from "@jest/globals";

let current: URLSearchParams | "prerendering" = new URLSearchParams();
jest.unstable_mockModule("next/navigation.js", () => ({
  useSearchParams: () => {
    // What Next does while prerendering a static page: suspend to the nearest <Suspense>.
    if (current === "prerendering") throw new Promise(() => {});
    return current;
  },
}));

// Imported after the mock is registered, so it gets the mocked next/navigation.
const { createStickyLink } = await import("./index.js");
const StickyLink = createStickyLink(["lang", "account"]);

describe("createStickyLink", () => {
  it("renders the examples on /page?lang=tr&foo=bar", () => {
    current = new URLSearchParams("lang=tr&foo=bar");
    expect(renderToString(<StickyLink href="/page">a</StickyLink>)).toContain(
      'href="/page?lang=tr"',
    );
    expect(renderToString(<StickyLink href="/page?lang=en">a</StickyLink>)).toContain(
      'href="/page?lang=en"',
    );
  });
  it("passes Link's and the anchor's other props through", () => {
    current = new URLSearchParams("lang=tr");
    const html = renderToString(
      <StickyLink
        href={{ pathname: "/r", query: { tab: "2" } }}
        className="nav"
        prefetch={false}
        aria-label="x"
      >
        a
      </StickyLink>,
    );
    expect(html).toContain('href="/r?tab=2&amp;lang=tr"');
    expect(html).toContain('class="nav"');
    expect(html).toContain('aria-label="x"');
  });
  it("renders the plain href while the query string isn't known (static prerender)", () => {
    current = "prerendering";
    const html = renderToString(<StickyLink href="/page">Page</StickyLink>);
    expect(html).toContain('href="/page"');
    expect(html).toContain("Page");
  });
  it("is named after its parameters", () => {
    expect((StickyLink as { displayName?: string }).displayName).toBe("StickyLink(lang, account)");
  });
});
