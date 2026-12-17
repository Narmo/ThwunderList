// Checks avatar lookup and sender authentication in api.js without Thunderbird.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const context = {
  ChromeUtils: { importESModule: () => ({ ExtensionCommon: { ExtensionAPI: class {} } }) },
  // Two-label organisational domains are enough for these fixtures.
  Services: { eTLD: { getBaseDomainFromHost: host => host.split(".").slice(-2).join(".") } },
};
vm.runInNewContext(
  readFileSync(new URL("../experiments/mail-list/api.js", import.meta.url), "utf8"),
  context
);
const check = field => context.senderAuthenticated(field, "paypal.com");

// Gmail: DMARC pass; the SPF comment contains a colon and an address.
assert.equal(check("Authentication-Results: mx.google.com; dkim=pass header.i=@paypal.com header.s=s1 header.b=Ab; spf=pass (google.com: domain of x@paypal.com designates 1.2.3.4 as permitted sender) smtp.mailfrom=x@paypal.com; dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=paypal.com"), true);
// Microsoft: no authserv-id, results packed without spaces.
assert.equal(check("Authentication-Results: spf=pass (sender IP is 1.2.3.4) smtp.mailfrom=paypal.com; dkim=pass (signature was verified) header.d=paypal.com;dmarc=pass action=none header.from=paypal.com;compauth=pass reason=100"), true);
// Relaxed DKIM alignment; the comment's ";" must not split the result.
assert.equal(check("Authentication-Results: mx.example.org; dkim=pass (1024-bit key; unprotected) header.d=news.paypal.com header.s=s1"), true);
// A failing DMARC verdict wins over an unaligned DKIM pass.
assert.equal(check("Authentication-Results: mx.example.org; dkim=pass header.d=evil.com; dmarc=fail (p=REJECT) header.from=paypal.com"), false);
// DKIM pass for another organisation and DMARC pass for another From.
assert.equal(check("Authentication-Results: mx.example.org; dkim=pass header.d=paypal.com.evil.com"), false);
assert.equal(check("Authentication-Results: mx.example.org; dmarc=pass header.from=evil.com"), false);
// Sender-chosen quoted local part must not inject a result.
assert.equal(check('Authentication-Results: mx.example.org; spf=pass smtp.mailfrom="x;dmarc=pass header.from=paypal.com;"@evil.com'), false);
assert.equal(check("Authentication-Results: mx.example.org; none"), false);

// A broken first match and a photo-less duplicate must not mask a synced alias.
const email = "alice@example.org";
const file = "file:///Photos/missing.jpg";
const embedded = "data:image/png;base64,iVBORw0KGgo=";
const link = "https://photos.example.org/alice";
context.Services.io = { newURI: url => ({ port: -1, asciiHost: new URL(url).hostname, specIgnoringRef: url }) };
context.Services.eTLD.hasKnownPublicSuffixFromHost = host => host.endsWith(".org");
context.Services.eTLD.getBaseDomain = () => "example.org";
context.MailServices = { ab: { directories: [
  { childCards: [{ emailAddresses: [email] }, { emailAddresses: [email], photoURL: file }] },
  { get childCards() { throw new Error("search-only directory"); } },
  { childCards: [
    { emailAddresses: [email], photoURL: "http://photos.example.org/alice" },
    { emailAddresses: [email], getProperty: () => "file:///not-a-contact-photo" },
    {
      emailAddresses: ["primary@example.org", " ALICE@example.org "], photoURL: link,
      supportsVCard: true,
      vCardProperties: { getAllEntries: () => [{ value: link }, { value: embedded }] },
    },
  ] },
] } };
const local = context.indexContactPhotos(false).get(email);
assert.deepEqual([...local.local], [file, embedded]);
assert.equal(local.links.size, 0);
assert.deepEqual([...context.indexContactPhotos(true).get(email).links], [link]);
