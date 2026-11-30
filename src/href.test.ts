import { describe, expect, it } from "@jest/globals";
import { addStickyParams, isInternalHref } from "./href.js";

const at = (query: string) => new URLSearchParams(query);
const names = ["lang", "account"];

describe("addStickyParams", () => {
  describe("the examples: on /page?lang=tr&foo=bar with ['lang', 'account']", () => {
    const current = at("lang=tr&foo=bar");
    it("/page goes to /page?lang=tr", () => {
      expect(addStickyParams("/page", current, names)).toBe("/page?lang=tr");
    });
    it("/page?lang=en stays /page?lang=en", () => {
      expect(addStickyParams("/page?lang=en", current, names)).toBe("/page?lang=en");
    });
  });

  it("adds every name the page has, in the order given", () => {
    expect(addStickyParams("/a", at("account=Ember&lang=tr"), names)).toBe(
      "/a?lang=tr&account=Ember",
    );
  });
  it("keeps the link's own query and hash", () => {
    expect(addStickyParams("/a?tab=2#top", at("lang=tr"), names)).toBe("/a?tab=2&lang=tr#top");
  });
  it("lets a link's own value win, even an empty one", () => {
    expect(addStickyParams("/a?lang=", at("lang=tr"), names)).toBe("/a?lang=");
  });
  it("carries an empty value and every repeated value", () => {
    expect(addStickyParams("/a", at("lang="), names)).toBe("/a?lang=");
    expect(addStickyParams("/a", at("lang=tr&lang=en"), names)).toBe("/a?lang=tr&lang=en");
  });
  it("encodes values", () => {
    expect(addStickyParams("/a", at("account=a%20b%26c"), names)).toBe("/a?account=a+b%26c");
  });
  it("works on a bare query and a relative path", () => {
    expect(addStickyParams("?tab=2", at("lang=tr"), names)).toBe("?tab=2&lang=tr");
    expect(addStickyParams("spells", at("lang=tr"), names)).toBe("spells?lang=tr");
  });
  it("leaves links that leave the page's site, and anchors, alone", () => {
    for (const href of ["https://x.dev/", "//x.dev/a", "mailto:a@b.c", "#top", ""]) {
      expect(addStickyParams(href, at("lang=tr"), names)).toBe(href);
    }
  });
  it("returns the href itself when there is nothing to add", () => {
    expect(addStickyParams("/a", at("foo=bar"), names)).toBe("/a");
    expect(addStickyParams("/a", null, names)).toBe("/a");
  });

  describe("UrlObject hrefs", () => {
    it("merges into query, keeping the link's own values", () => {
      expect(
        addStickyParams(
          { pathname: "/r", query: { tab: "2", lang: "en" } },
          at("lang=tr&account=Ember"),
          names,
        ),
      ).toEqual({ pathname: "/r", query: { tab: "2", lang: "en", account: "Ember" } });
    });
    it("keeps repeated values as an array", () => {
      expect(addStickyParams({ pathname: "/r" }, at("lang=tr&lang=en"), names)).toEqual({
        pathname: "/r",
        query: { lang: ["tr", "en"] },
      });
    });
    it("merges into a string query, and into search (which wins over query)", () => {
      expect(addStickyParams({ pathname: "/", query: "a=1" }, at("lang=tr"), names)).toEqual({
        pathname: "/",
        query: "a=1&lang=tr",
      });
      expect(
        addStickyParams({ pathname: "/", search: "?a=1", query: { b: "2" } }, at("lang=tr"), names),
      ).toEqual({
        pathname: "/",
        search: "?a=1&lang=tr",
        query: { b: "2" },
      });
    });
    it("leaves an object with a host alone, as the same object", () => {
      const href = { protocol: "https", host: "x.dev", pathname: "/" };
      expect(addStickyParams(href, at("lang=tr"), names)).toBe(href);
    });
  });
});

describe("isInternalHref", () => {
  it.each(["/", "/a", "a", "../a", "?a=1"])("%s is internal", (h) =>
    expect(isInternalHref(h)).toBe(true),
  );
  it.each(["", "#a", "//x.dev", "https://x.dev", "mailto:a@b.c", "tel:1"])("%s is not", (h) =>
    expect(isInternalHref(h)).toBe(false),
  );
});
