import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync as R, existsSync } from "node:fs";
for (const page of ["lancaster-2027", "lancaster-2027-youth"]) test(`the ${page} page asks up front for exactly the files the app loads`, () => {
  const h = R(page + "/index.html", "utf8"), pre = [...h.matchAll(/modulepreload" href="\.\.\/js\/([^"]+)"/g)].map(m => m[1]).sort(), want = new Set([h.match(/src="\.\.\/js\/([^"]+)"/)[1]]);
  for (const f of want) for (const m of R("js/" + f.split("?")[0], "utf8").matchAll(/(?:^|; )import [^"]*?"\.\/([^"]+)"/gm)) want.add(m[1]);
  assert.deepEqual(pre, [...want].sort());
  const sdk = R("js/store.js", "utf8").match(/SDK = "([^"]+)"/)[1]; for (const m of ["app", "auth", "firestore"]) assert.ok(h.includes(`${sdk}firebase-${m}.js`));
  const ev = R("js/events.js", "utf8"); for (const m of h.matchAll(/as="fetch"[^>]*href="\.\.\/([^"?]+)/g)) { assert.ok(existsSync(m[1])); assert.ok(ev.includes(m[1])); }
});
