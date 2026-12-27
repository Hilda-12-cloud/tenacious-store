import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const notice = "Preview only: shipping quotes and payment are disabled here to protect live orders. Express options will appear after a separate test shipping service is connected.";

test("Pages preview blocks live quote and payment actions before calling the production Worker", () => {
  const html = read("checkout.html");
  assert.match(html, /location\.hostname\.endsWith\("\.tenacious-store\.pages\.dev"\)/);
  const handler = html.slice(html.indexOf("async function handlePaymentStep()"), html.indexOf("async function verifyReturnedPayment()"));
  assert.ok(handler.indexOf("if (IS_PAGES_PREVIEW)") >= 0);
  assert.ok(handler.indexOf("return;") < handler.indexOf("requestQuote("));
  const verify = html.slice(html.indexOf("async function verifyReturnedPayment()"), html.indexOf("updateOtherCountryField();\nloadOrderSummary();"));
  assert.ok(verify.indexOf("if (IS_PAGES_PREVIEW) return;") >= 0);
  assert.match(html, /previewWarning\.hidden = false/);
  assert.match(html, /payButton\.disabled = true/);
  assert.ok(html.includes(notice));
});

test("preview safety notice is translated in every published website language", () => {
  for (const code of ["en", "fr", "es", "tw", "pt", "ar", "de"]) {
    const locale = JSON.parse(read(`locales/${code}.json`));
    assert.ok(locale[notice], `${code} preview warning missing`);
    assert.ok(locale["Preview — payment disabled"], `${code} disabled-button label missing`);
    if (code !== "en") assert.notEqual(locale[notice], notice, `${code} preview warning untranslated`);
  }
});
