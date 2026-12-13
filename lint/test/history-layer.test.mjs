// historyLayer core (#379): a layer owns one history entry; run against a fake browser history (async go, popstate).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHistoryLayers } from "../../src/historyLayerCore.ts";

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

function fake() {
  const entries = [{ state: null, path: "/list", search: "" }];
  let i = 0;
  const listeners = {};
  const emit = (t) => (listeners[t] ?? []).forEach((f) => f());
  const win = {
    location: { get pathname() { return entries[i].path; }, get search() { return entries[i].search; } },
    history: {
      get state() { return entries[i].state; },
      pushState(state, _t, url) {
        entries.splice(i + 1);
        const u = url ? new URL(url, "http://x") : null;
        entries.push({ state, path: u ? u.pathname : entries[i].path, search: u ? u.search : entries[i].search });
        i++;
      },
      go(n) { setTimeout(() => { i = Math.max(0, Math.min(entries.length - 1, i + n)); emit("popstate"); }, 0); },
      replaceState(state) { entries[i].state = state; },
      back() { win.history.go(-1); },
    },
    addEventListener(t, f) { (listeners[t] ??= []).push(f); },
  };
  const write = (s) => { entries[i].search = s; emit("urlchange"); };
  // what the kit's writeSearch does
  const filter = (s, mode) => {
    if (mode === "push") { win.history.pushState(null, "", `${entries[i].path}${s}`); emit("urlpush"); }
    else {
      entries[i].search = s;
      entries[i].state = null; // replaceState(null, …) drops what the entry had
    }
    emit("urlchange");
  };
  const navigate = (path) => { win.history.pushState({ next: 1 }, "", path); emit("urlchange"); };
  const layers = createHistoryLayers({ win, write, urlEvent: "urlchange", pushEvent: "urlpush" });
  const go = async (n) => { win.history.go(n); await tick(); };
  return { entries, win, layers, filter, navigate, back: () => go(-1), forward: () => go(1), go, at: () => i, emit };
}

test("opens one entry and closing by hand pops it, keeping the filters", async () => {
  const h = fake();
  const closed = [];
  const release = h.layers.open(() => closed.push("a"));
  assert.equal(h.entries.length, 2);
  h.filter("?f.a=1", "replace");
  release();
  await tick(20);
  assert.equal(h.at(), 0);
  assert.equal(h.win.location.search, "?f.a=1");
  assert.deepEqual(closed, []);
  // no stale forward entry that is a stop: Forward is not reachable as a layer, the next push starts clean
  h.layers.open(() => {});
  assert.equal(h.entries.length, 2);
});

test("Back closes the layer once and keeps the filters", async () => {
  const h = fake();
  const closed = [];
  h.layers.open(() => closed.push("a"));
  h.filter("?f.a=1", "replace");
  await h.back();
  assert.deepEqual(closed, ["a"]);
  assert.equal(h.win.location.search, "?f.a=1");
  assert.equal(h.at(), 0);
});

test("StrictMode: open, release, open again leaves one entry and one live layer", async () => {
  const h = fake();
  const closed = [];
  const r1 = h.layers.open(() => closed.push("1"));
  r1();
  h.layers.open(() => closed.push("2"));
  await tick(30);
  assert.equal(h.at(), 1, "one entry above the page");
  assert.equal(h.entries.length, 2, "no stale forward entry");
  await h.back();
  assert.deepEqual(closed, ["2"]);
  assert.equal(h.at(), 0);
});

test("a close followed at once by an open (fast reopen) does not leave a stale entry", async () => {
  const h = fake();
  const r1 = h.layers.open(() => {});
  h.filter("?f.a=1", "replace");
  r1();
  const closed = [];
  h.layers.open(() => closed.push("b")); // before the pop settled
  await tick(30);
  assert.equal(h.at(), 1);
  assert.equal(h.entries.length, 2);
  assert.equal(h.win.location.search, "?f.a=1");
  await h.back();
  assert.deepEqual(closed, ["b"]);
  assert.equal(h.at(), 0);
});

test("two layers closing in one tick pop both and write back the current query", async () => {
  const h = fake();
  const r1 = h.layers.open(() => {});
  const r2 = h.layers.open(() => {});
  assert.equal(h.entries.length, 3);
  h.filter("?f.a=1&f.a=2", "replace");
  r2();
  r1();
  await tick(30);
  assert.equal(h.at(), 0);
  assert.equal(h.win.location.search, "?f.a=1&f.a=2");
});

test("stacked layers: Back closes the top one only", async () => {
  const h = fake();
  const closed = [];
  h.layers.open(() => closed.push("1"));
  h.layers.open(() => closed.push("2"));
  await h.back();
  assert.deepEqual(closed, ["2"]);
  assert.equal(h.at(), 1);
  await h.back();
  assert.deepEqual(closed, ["2", "1"]);
  assert.equal(h.at(), 0);
});

test("a filter pushed while the layer is open: Back undoes it first, closing by hand pops every entry", async () => {
  const h = fake();
  const closed = [];
  h.layers.open(() => closed.push("a"));
  h.filter("?f.a=1", "push");
  h.filter("?f.a=1&f.a=2", "push");
  assert.equal(h.entries.length, 4);
  await h.back();
  assert.deepEqual(closed, [], "the layer stays");
  assert.equal(h.win.location.search, "?f.a=1");
  await h.back();
  assert.deepEqual(closed, [], "the layer stays");
  assert.equal(h.win.location.search, "");
  await h.back();
  assert.deepEqual(closed, ["a"]);
  assert.equal(h.at(), 0);

  const g = fake();
  const release = g.layers.open(() => {});
  g.filter("?f.a=1", "push");
  g.filter("?f.a=1&f.a=2", "push");
  release();
  await tick(30);
  assert.equal(g.at(), 0, "back on the page's own entry");
  assert.equal(g.win.location.search, "?f.a=1&f.a=2");
});

test("Forward after Back over a pushed filter keeps the layer and puts the filter back (#399)", async () => {
  const h = fake();
  const closed = [];
  h.layers.open(() => closed.push("a"));
  h.filter("?f.a=1", "push");
  h.filter("?f.a=1&f.a=2", "replace"); // a write on the pushed entry drops its state: it is noted again
  await h.back();
  await h.forward();
  assert.deepEqual(closed, []);
  assert.equal(h.win.location.search, "?f.a=1&f.a=2");

  const g = fake();
  const shut = [];
  g.layers.open(() => shut.push("a"));
  g.filter("?f.a=1", "push");
  g.filter("?f.a=1&f.a=2", "push");
  await g.go(-2);
  assert.deepEqual(shut, [], "back on the layer's own entry");
  await g.go(2);
  assert.deepEqual(shut, []);
  await g.back();
  await g.back();
  await g.back();
  assert.deepEqual(shut, ["a"]);
  assert.equal(g.at(), 0);
});

test("marks left in history.state by an earlier load do not keep a new layer open (#399)", async () => {
  // open a sheet, reload (the entry keeps its state, ids start over), open a sheet, Back
  const before = fake();
  before.layers.open(() => {});
  before.filter("?f.a=1", "push");
  const old = before.entries.slice(1).map((e) => e.state);
  for (const state of old) {
    const h = fake();
    h.entries[0].state = state;
    const closed = [];
    h.layers.open(() => closed.push("a"));
    assert.equal(h.win.history.state.__semiAbove, undefined, "the entry below's note is not copied");
    await h.back();
    assert.deepEqual(closed, ["a"]);
  }
});

test("leaving the route: the layer's entry is not a Back stop", async () => {
  const h = fake();
  const release = h.layers.open(() => {});
  h.navigate("/other");
  release(); // the sheet unmounts with its page
  await tick(10);
  assert.equal(h.win.location.pathname, "/other");
  assert.equal(h.entries.length, 3);
  await h.back(); // onto the layer's entry: stepped over
  await tick(10);
  assert.equal(h.at(), 0);
  assert.equal(h.win.location.pathname, "/list");
});

test("a layer released before it got its entry pushes and pops nothing", async () => {
  const h = fake();
  const r1 = h.layers.open(() => {});
  r1(); // pop queued
  const r2 = h.layers.open(() => {}); // push queued behind it
  r2();
  await tick(30);
  assert.equal(h.at(), 0);
  assert.equal(h.entries.length, 2, "one stale forward entry from r1 at most, never a layer");
});
