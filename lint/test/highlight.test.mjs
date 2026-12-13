// CodeBlock's highlighter (src/highlight.ts): languages, aliases, plain fallbacks, text kept byte for byte (#381).
import { test } from "node:test";
import assert from "node:assert/strict";
import { highlight, resolveLanguage, LANGUAGES, TOKEN_CLASS } from "../../src/highlight.ts";

const types = (code, lang) => highlight(code, lang).filter(([t]) => t).map(([t, s]) => `${t}:${s}`);
const SAMPLES = {
  tsx: 'import { A } from "x";\nexport default function F() {\n  // c\n  return <A size="sm" n={3} />;\n}\n',
  ts: "const a: Array<string> = go(1, true);",
  jsx: "const a = <B x=\"1\" />;",
  js: "let a = `t`; /* c */ a++;",
  json: '{"a": [1, 2.5, true, null], "b": "x"}',
  css: "@import \"x\";\n.a:hover { color: #fff; margin: -4px 1.5rem; --x: 1 }",
  html: '<!doctype html><div class="a" hidden>hi &amp; bye</div><!-- c -->',
  bash: 'A=1 npx foo --bar "x" | grep y # c\nif [ -f $HOME ]; then echo ${B}; fi',
  python: '@d\nclass A(B):\n    def f(self):\n        return print(f"hi", None)  # c\ns = """a\nb"""',
};

test("every language: the text comes back unchanged and something is coloured", () => {
  for (const lang of LANGUAGES) {
    const code = SAMPLES[lang];
    const tokens = highlight(code, lang);
    assert.equal(tokens.map(([, s]) => s).join(""), code, lang);
    assert.ok(tokens.some(([t]) => t), `${lang} has coloured tokens`);
  }
});

test("tokens by language", () => {
  assert.deepEqual(types('import x from "y";', "ts").slice(0, 1), ["keyword:import"]);
  assert.ok(types(SAMPLES.tsx, "tsx").includes("tag:<A"));
  assert.ok(types(SAMPLES.json, "json").includes("attr:\"a\"") && types(SAMPLES.json, "json").includes("string:\"x\""));
  assert.ok(types(SAMPLES.css, "css").includes("attr:color") && types(SAMPLES.css, "css").includes("number:#fff"));
  assert.ok(types(SAMPLES.html, "html").includes("tag:<div") && types(SAMPLES.html, "html").includes("attr:class"));
  assert.ok(types(SAMPLES.bash, "bash").includes("fn:npx") && types(SAMPLES.bash, "bash").includes("attr:--bar") && types(SAMPLES.bash, "bash").includes("comment:# c"));
  assert.ok(types(SAMPLES.python, "python").includes("keyword:def") && types(SAMPLES.python, "python").includes("fn:f"));
  assert.ok(types("a:hover { x: 1 }", "css").every((t) => t !== "attr:a"), "a selector is not a property");
});

test("language comes from the prop, an alias or the title's extension; unknown stays plain", () => {
  assert.equal(resolveLanguage("TypeScript"), "ts");
  assert.equal(resolveLanguage("sh"), "bash");
  assert.equal(resolveLanguage(undefined, "app/globals.css"), "css");
  assert.equal(resolveLanguage("json", "x.css"), "json");
  assert.equal(resolveLanguage(undefined, "Tool input"), null);
  assert.equal(resolveLanguage("cobol"), null);
  assert.deepEqual(highlight("a b", null), [[null, "a b"]]);
  assert.deepEqual(highlight("x".repeat(50_000), "ts"), [[null, "x".repeat(50_000)]]);
});

test("unterminated input does not hang and stays lossless", () => {
  for (const [code, lang] of [["'".repeat(5000), "ts"], ["`a".repeat(3000), "ts"], ['"'.repeat(5000), "python"], ["<a ".repeat(3000), "html"], ["/*", "css"]]) {
    assert.equal(highlight(code, lang).map(([, s]) => s).join(""), code);
  }
});

test("every token type has a themed text utility (no raw colour)", () => {
  for (const cls of Object.values(TOKEN_CLASS)) assert.match(cls, /^text-(muted|body|tone-[a-z]+)$/);
});

test("identifier lookahead stays fast on a long one-line input, and tsx tags need no lookbehind", () => {
  // CPU time of this process, not the clock: a loaded machine stretches the clock and not the work (#398). The guarded
  // regression is a quadratic lookahead, which costs CPU.
  const t = process.cpuUsage();
  highlight("a:".repeat(19_000), "css");
  const { user, system } = process.cpuUsage(t);
  assert.ok(user + system < 1_500_000, `${Math.round((user + system) / 1000)}ms of CPU`);
  assert.ok(types("const a: Array<string> = <B />;", "tsx").includes("tag:<B"));
  assert.ok(!types("const a: Array<string> = 1;", "tsx").includes("tag:<string"));
});

test("highlighting builds no regex per call (no cache to grow, #381 review)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../../src/highlight.ts", import.meta.url), "utf8");
  assert.ok(!/after\(code, end, \//.test(src), "after() takes a hoisted regex, not a literal");
  assert.ok(!/new Map|new RegExp/.test(src.replace(/const sticky[^\n]*\n/, "")), "no per-call cache or constructor");
  const Real = globalThis.RegExp;
  let made = 0;
  globalThis.RegExp = new Proxy(Real, { construct(t, a, n) { made++; return Reflect.construct(t, a, n); } });
  try {
    for (const lang of LANGUAGES) for (let i = 0; i < 50; i++) highlight(SAMPLES[lang], lang);
  } finally {
    globalThis.RegExp = Real;
  }
  assert.equal(made, 0);
  // the copied text is the source: joining the tokens gives it back for every sample, repeated
  for (const lang of LANGUAGES) assert.equal(highlight(SAMPLES[lang], lang).map(([, s]) => s).join(""), SAMPLES[lang]);
});
