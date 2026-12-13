import { test } from "node:test";
import assert from "node:assert/strict";
import { underBasePath } from "../../src/basePath.ts";

test("underBasePath: an in-app address gets the base path next/link wrote for the root (#427)", () => {
  for (const root of ["/shop", "/shop/"]) {
    assert.equal(underBasePath("/orders/", root), "/shop/orders/");
    assert.equal(underBasePath("/", root), "/shop/");
    assert.equal(underBasePath("/shopping?q=1", root), "/shop/shopping?q=1");
  }
});

test("underBasePath: nothing to add leaves the address as it is", () => {
  for (const root of ["/", "", null, undefined]) assert.equal(underBasePath("/orders/", root), "/orders/");
  for (const href of ["https://example.com/a", "//example.com/a", "mailto:a@example.com", "?q=1", "#top", "orders"]) {
    assert.equal(underBasePath(href, "/shop"), href);
  }
  // already prefixed by hand (the workaround before #427)
  for (const href of ["/shop", "/shop/orders", "/shop?q=1", "/shop#top"]) assert.equal(underBasePath(href, "/shop"), href);
});
