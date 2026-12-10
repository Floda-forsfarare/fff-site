/**
 * The membership form's rules, the contract with fff-api, and the test-mode stand-in.
 * No build needed: Node runs this file and the modules it imports directly (type stripping).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { apiOrigin, isCheckoutUrl, parseOffer, paymentOf, signupFrom, parseQuote, parseSignupResponse, type Offer } from "../lib/member-api.ts";
import { mockMemberApi } from "../lib/member-api-mock.ts";
import {
  PADDLING_GROUPS,
  allProblems,
  choosePlan,
  emptyPerson,
  needsOwnKeyEmail,
  nextPerson,
  firstIncomplete,
  initialState,
  planLimit,
  gymPricesInWords,
  problems,
  formatPersonnummer,
  formatPhone,
  openUpTo,
  PARTS,
  parsePersonnummer,
  shouldSettle,
  toDraft,
  toRequest,
  type FormState,
  type PersonDraft,
} from "../lib/signup-form.ts";

const offer: Offer = {
  club: "Floda Forsfarare",
  season: 2026,
  open: true,
  plans: [
    { code: "senior", name: "Vuxen", priceKr: 450, household: false, bornFrom: null, bornUntil: null },
    { code: "familj", name: "Familj", priceKr: 600, household: true, bornFrom: null, bornUntil: null },
  ],
  gymKr: { adult: 400, junior: 200, pensioner: 200 },
  stadgarUrl: null,
  privacyUrl: "https://www.flodaforsfarare.se/integritet/",
  manual: { swish: "123 001 91 90", bankgiro: "344-4718", payLaterBy: "2027-01-28" },
};

/**
 * A personnummer with a correct check digit. Tests take theirs from Skatteverket's list of test
 * numbers, apart from dates that cannot be issued (30 February, a birth date in the future). A test
 * person's phone number comes from the range PTS keeps for fiction (070-174 06 05 to 99); the
 * formatPhone tests also use other numbers, belonging to no test person, to show how a number may
 * be written.
 */
function pnr(yyyymmdd: string, serial = "239"): string {
  const nine = `${yyyymmdd.slice(2)}${serial}`;
  let sum = 0;
  for (let i = 0; i < nine.length; i++) {
    const n = Number(nine[i]) * (i % 2 === 0 ? 2 : 1);
    sum += n > 9 ? n - 9 : n;
  }
  return `${yyyymmdd}-${serial}${(10 - (sum % 10)) % 10}`;
}

const adult = (patch: Partial<PersonDraft> = {}): PersonDraft => ({
  ...emptyPerson(),
  firstName: "Nils",
  lastName: "Svensson",
  personnummer: pnr("19850314"),
  email: "nils@example.se",
  phone: "070-174 06 05",
  ...patch,
});

const complete = (patch: Partial<FormState> = {}): FormState => ({
  planCode: "familj",
  people: [adult()],
  stadgar: true,
  stadning: true,
  payLater: false,
  ...patch,
});

test("an empty form opens on the membership choice", () => {
  assert.equal(firstIncomplete(initialState(), offer), 0);
  assert.deepEqual(problems(initialState(), offer, "plan"), ["Välj ett medlemskap."]);
});

test("the parts open in order as each is completed", () => {
  const start = choosePlan(initialState(), offer, "familj");
  assert.equal(firstIncomplete(start, offer), 1);
  assert.equal(firstIncomplete({ ...start, people: [adult()] }, offer), 3);
  assert.equal(firstIncomplete(complete(), offer), 4);
  assert.deepEqual(allProblems(complete(), offer), []);
});

test("the one filling in the form needs an e-mail address; everyone else from 18, gym or not, for the clubhouse key", () => {
  const noMail = complete({ people: [adult({ email: "" }), adult({ firstName: "Maja", personnummer: pnr("19860101"), email: "" })] });
  assert.deepEqual(allProblems(noMail, offer), ["Fyll i din e-postadress.", "Fyll i e-post för Maja: nyckeln till klubbhuset skickas dit."]);
  for (const gym of [true, false]) {
    const evaNoMail = complete({ people: [adult(), adult({ firstName: "Karin", personnummer: pnr("19860101"), email: "", gym })] });
    assert.deepEqual(problems(evaNoMail, offer, "people"), ["Fyll i e-post för Karin: nyckeln till klubbhuset skickas dit."], `gym ${gym}`);
    assert.deepEqual(problems(evaNoMail, offer, "training"), [], "asked for where the address is filled in, not at the gym");
    assert.ok(needsOwnKeyEmail(evaNoMail.people, 1, offer.season));
  }

  // 2026 - 2012 = 14: the key goes to the one who signs up.
  const child = { ...nextPerson([adult()]), firstName: "Maja", personnummer: pnr("20120607"), gym: true };
  assert.deepEqual(allProblems(complete({ people: [adult(), child] }), offer), []);
  assert.ok(!needsOwnKeyEmail([adult(), child], 1, offer.season));
  assert.ok(!needsOwnKeyEmail([adult()], 0, offer.season), "the one signing up always gives an address, in the people part");
});

test("a minor needs a guardian, by the season's year like the server", () => {
  // 2026 - 2009 = 17: a minor all season, whatever the birthday.
  const minor = complete({ people: [adult(), adult({ firstName: "Maja", personnummer: pnr("20090607") })] });
  assert.deepEqual(problems(minor, offer, "people"), ["Maja är under 18, så målsman behöver fyllas i."]);
  const withGuardian = complete({
    people: [adult(), adult({ firstName: "Maja", personnummer: pnr("20090607"), guardianName: "Nils", guardianContact: "070-174 06 15" })],
  });
  assert.deepEqual(problems(withGuardian, offer, "people"), []);
  assert.deepEqual(problems(complete({ people: [adult(), adult({ personnummer: pnr("20080607") })] }), offer, "people"), []);
});

test("a personnummer has twelve digits, a real date, a correct check digit and is not in the future", () => {
  // Two published examples, to anchor the helper against something it did not compute.
  assert.deepEqual(parsePersonnummer("19120211-9150"), { digits: "191202119150", birthYear: 1912 });
  assert.deepEqual(parsePersonnummer(" 198112282390 "), { digits: "198112282390", birthYear: 1981 });
  for (const personnummer of ["1985", "850314-2390", "19120211-9151", pnr("20230230"), pnr("20270101"), "abcd"]) {
    assert.deepEqual(allProblems(complete({ people: [adult({ personnummer })] }), offer), ["Ditt personnummer stämmer inte. Kontrollera siffrorna."], personnummer);
  }
  assert.deepEqual(allProblems(complete({ people: [adult({ personnummer: " " })] }), offer), ["Fyll i personnummer för dig."]);
  assert.deepEqual(allProblems(complete({ people: [adult(), adult({ firstName: "Karin", personnummer: "1985" })] }), offer), ["Personnumret för Karin stämmer inte. Kontrollera siffrorna."]);
});

test("a personnummer may be written the usual ways, and is read the same", () => {
  const today = new Date(2026, 10, 15, 12);
  for (const written of ["19850314-2393", "198503142393", "850314-2393", "8503142393", " 850314 2393 ", "19850314 2393", "850314\u20132393"]) {
    assert.deepEqual(parsePersonnummer(written, today), { digits: "198503142393", birthYear: 1985 }, written);
  }
  // Ten digits: the century that makes the person at most a hundred years old, or older with "+".
  assert.equal(parsePersonnummer("120607-2397", today)?.birthYear, 2012);
  assert.equal(parsePersonnummer(pnr("19261116", "925").slice(2), today)?.birthYear, 1926, "99 years old, a day short of a hundred");
  assert.equal(parsePersonnummer(pnr("20261115").slice(2), today)?.birthYear, 2026, "born today");
  assert.deepEqual(parsePersonnummer("120211+9150", today), { digits: "191202119150", birthYear: 1912 });
  // "+" from the year one turns a hundred, by the year and not the birthday (Skatteverket).
  const turnsHundredInDecember = pnr("19261204", "902").slice(2);
  assert.equal(parsePersonnummer(turnsHundredInDecember.replace("-", "+"), today)?.birthYear, 1926);
  assert.equal(parsePersonnummer(turnsHundredInDecember, today)?.birthYear, 1926, "still read right with the dash");
  assert.equal(parsePersonnummer(pnr("19270108", "916").slice(2).replace("-", "+"), today), null, "turns a hundred next year: no plus yet");
  for (const dash of ["\uFF0D", "\uFE63", "\u2212", "\u2014"]) assert.equal(parsePersonnummer(`850314${dash}2393`, today)?.birthYear, 1985, dash);
  assert.equal(parsePersonnummer("120607-2389", today)?.birthYear, 2012);
  assert.equal(parsePersonnummer("19120211+9150", today), null, "twelve digits never take a plus");
  assert.equal(parsePersonnummer("850314-23930", today), null);

  // Shown back in full once it is read, so the century chosen is there to see.
  assert.equal(formatPersonnummer(" 850314 2393", today), "19850314-2393");
  assert.equal(formatPersonnummer("8503", today), "8503", "left as typed until it is a personnummer");
});

test("the personnummer goes with the signup and never with a quote", () => {
  const state = complete();
  assert.equal(toRequest(state, offer).people[0]?.personnummer, pnr("19850314").replace("-", ""));
  assert.ok(!JSON.stringify(toDraft(state, offer)).includes("personnummer"));
  assert.equal(toDraft(state, offer).people[0]?.birthYear, 1985);
});

test("paddling needs at least one group", () => {
  const state = complete({ people: [adult({ wantsPaddling: true })] });
  assert.deepEqual(problems(state, offer, "training"), ["Välj minst en paddlingsgrupp för dig."]);
});

test("both consents are needed", () => {
  assert.equal(problems(complete({ stadgar: false, stadning: false }), offer, "club").length, 2);
});

test("switching to a single membership keeps only the first person", () => {
  const family = complete({ people: [adult(), adult({ firstName: "Maja" })] });
  assert.equal(choosePlan(family, offer, "senior").people.length, 1);
  assert.equal(choosePlan(family, offer, "familj").people.length, 2);
});

test("the request trims, sends years as numbers, and leaves out what is not asked for", () => {
  const state = complete({
    people: [
      adult({ firstName: " Nils ", paddlingGroups: ["langfard"], wantsPaddling: false, guardianName: "nobody" }),
    ],
  });
  const request = toRequest(state, offer);
  const person = request.people[0];
  assert.equal(person?.firstName, "Nils");
  assert.equal(person?.birthYear, 1985);
  assert.deepEqual(person?.paddlingGroups, []);
  assert.equal(person?.guardianName, "");
  assert.equal(request.stadgarConsent, true);
});

test("an offer is parsed strictly", () => {
  const json = JSON.parse(JSON.stringify(offer));
  assert.deepEqual(parseOffer(json), offer);
  assert.throws(() => parseOffer({ ...json, privacyUrl: "javascript:alert(1)" }));
  assert.throws(() => parseOffer({ ...json, stadgarUrl: "http://example.se/stadgar.pdf" }));
  assert.throws(() => parseOffer({ ...json, plans: [{ code: "x", name: "X", priceKr: -1, household: false }] }));
  assert.throws(() => parseOffer({ ...json, season: "2026" }));
  assert.throws(() => parseOffer({ ...json, plans: [{ code: "x", name: "X", priceKr: 1, household: false, bornFrom: "2007" }] }));
  assert.equal(parseOffer({ ...json, plans: [{ code: "x", name: "X", priceKr: 1, household: false, bornFrom: 1896 }] }).plans[0]?.bornFrom, 1896, "a wide limit is still a limit, not a broken form");
  const older = { ...json, plans: json.plans.map((p: Record<string, unknown>) => ({ code: p["code"], name: p["name"], priceKr: p["priceKr"], household: p["household"] })) };
  assert.deepEqual(parseOffer(older), offer, "an API that sends no birth years has no limits");
});

test("a plan held to an age says so, and refuses someone outside it in the API's words", () => {
  const junior = { code: "junior", name: "Junior", priceKr: 300, household: false, bornFrom: 2007, bornUntil: null };
  const pensioner = { code: "pensionar", name: "Pensionär", priceKr: 300, household: false, bornFrom: null, bornUntil: 1961 };
  const limited: Offer = { ...offer, plans: [...offer.plans, junior, pensioner] };
  assert.equal(planLimit(junior, 2026)?.label, "född 2007 eller senare");
  assert.equal(planLimit(pensioner, 2026)?.label, "född 1961 eller tidigare");
  assert.equal(planLimit(offer.plans[0]!, 2026), null, "Vuxen has none");

  const as = (planCode: string, personnummer: string) =>
    problems({ ...initialState(), planCode, people: [{ ...emptyPerson(), firstName: "Nils", lastName: "Svensson", personnummer, email: "nils@example.se", phone: "070-174 06 05" }] }, limited, "people");
  assert.deepEqual(as("junior", pnr("19850314")), ["Junior gäller den som fyller högst 19 år under 2026, alltså född 2007 eller senare."]);
  assert.ok(!as("pensionar", pnr("19610112", "265")).some((p) => p.startsWith("Pensionär")), "turns 65 in 2026");
  assert.deepEqual(as("pensionar", pnr("19620108", "269")), ["Pensionär gäller den som fyller minst 65 år under 2026, alltså född 1961 eller tidigare."]);
});

test("a quote whose total is not the sum of its lines is refused", () => {
  const lines = [{ label: "Medlemskap Vuxen", amountKr: 450 }];
  assert.equal(parseQuote({ lines, totalKr: 450 }).totalKr, 450);
  assert.throws(() => parseQuote({ lines, totalKr: 0 }));
});

test("a signup may only send the visitor to Stripe's checkout", () => {
  assert.ok(isCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_123"));
  assert.ok(!isCheckoutUrl("https://checkout.stripe.com.evil.example/pay"));
  assert.ok(!isCheckoutUrl("http://checkout.stripe.com/c/pay"));
  assert.deepEqual(parseSignupResponse(200, { url: "https://checkout.stripe.com/c/pay/cs_1", totalKr: 450 }), {
    ok: true,
    kind: "checkout",
    checkoutUrl: "https://checkout.stripe.com/c/pay/cs_1",
  });
  assert.equal(parseSignupResponse(200, { url: "https://evil.example/" }).ok, false);
  assert.deepEqual(parseSignupResponse(400, { errors: ["Stadge-samtycket krävs."] }), {
    ok: false,
    fixable: true,
    errors: ["Stadge-samtycket krävs."],
  });
  assert.equal(parseSignupResponse(500, "not json").ok, false);
});

test("test mode prices the gym by age and plan like the API, and sells the next season from December", async () => {
  const api = mockMemberApi(new Date(2026, 11, 11)); // December: the 2027 season, adult gym 800 kr
  const person = (firstName: string, birthYear: number) => ({
    ...toRequest(complete(), offer).people[0]!,
    firstName,
    birthYear,
    gym: true,
  });
  const quote = await api.quote({
    planCode: "familj",
    people: [person("Nils", 1985), person("Maja", 2010), person("Olle", 2018)],
  });
  assert.deepEqual(
    quote.lines.map((l) => l.amountKr),
    [600, 800, 400, 0],
  );
  assert.equal(quote.totalKr, 1800);
  assert.equal((await api.offer()).season, 2027);
  assert.equal((await mockMemberApi(new Date(2026, 10, 30)).offer()).manual?.payLaterBy, null, "November: this season, nothing to pay later");
  assert.deepEqual(await api.signup(toRequest(complete({ payLater: true }), offer)), { ok: true, kind: "manual", reference: "FFF-TEST00", totalKr: 600, swish: "123 001 91 90", bankgiro: "344-4718", payLaterBy: "2027-01-28" });
  assert.equal(((await api.signup(toRequest(complete(), offer))) as { payLaterBy: unknown }).payLaterBy, null);
  assert.deepEqual((await api.offer()).manual, { swish: "123 001 91 90", bankgiro: "344-4718", payLaterBy: "2027-01-28" });
});

// ---------- Found by review ----------

test("a quote is sent only what the price depends on", () => {
  const state = complete({ people: [adult({ gym: true, email: "nils@example.se" }), adult({ firstName: "Maja", personnummer: pnr("20120607"), guardianName: "Nils Svensson", guardianContact: "070-174 06 06", wantsPaddling: true, paddlingGroups: ["strommare"] })] });
  const draft = toDraft(state, offer);
  assert.deepEqual(Object.keys(draft.people[1] ?? {}).sort(), ["birthYear", "firstName", "gym", "lastName", "tavlingslicens"]);
  for (const kept of ["nils@example.se", "070-174 06 06", "Nils Svensson", "strommare"]) assert.ok(!JSON.stringify(draft).includes(kept), kept);
  assert.equal(toRequest(state, offer).people[1]?.guardianContact, "070-174 06 06", "the signup itself still carries them");
});

test("every problem is listed once", () => {
  const list = allProblems(complete({ people: [adult({ gym: true, email: "anna@x" })] }), offer);
  assert.deepEqual(list.filter((p) => p.includes("ser inte rätt ut")).length, 1);
  assert.equal(new Set(list).size, list.length);
});

test("the API address is an origin: a path in it is refused, not dropped", () => {
  assert.equal(apiOrigin("https://medlem.example.se"), "https://medlem.example.se");
  assert.equal(apiOrigin("http://localhost:8787/"), "http://localhost:8787");
  for (const base of ["https://host.example/fff", "https://host.example/?x=1", "https://host.example/#a"]) assert.throws(() => apiOrigin(base), /origin/, base);
  assert.throws(() => apiOrigin("http://host.example"), /https/);
});

test("the way to sign up is closed unless chosen, and refuses settings it does not use", () => {
  const api = "https://medlem.example.se";
  const mina = "https://minaforeningar.example/floda";
  assert.deepEqual(signupFrom({}, true), { mode: "closed" }, "unset is closed");
  assert.deepEqual(signupFrom({ signup: " " }, false), { mode: "closed" });
  assert.deepEqual(signupFrom({ signup: "manual", memberApi: `${api}/` }, true), { mode: "manual", api });
  assert.deepEqual(signupFrom({ signup: "card", memberApi: api }, true), { mode: "card", api });
  assert.deepEqual(signupFrom({ signup: "card" }, false), { mode: "card", api: null }, "next dev runs the form on the test data");
  assert.deepEqual(signupFrom({ signup: "mina-foreningar", minaForeningar: ` ${mina} ` }, true), { mode: "mina-foreningar", url: mina });
  // What stops the build: an unknown way, a missing address, an address the way does not use.
  assert.throws(() => signupFrom({ signup: "swish" }, true), /must be "closed", "manual", "card", "mina-foreningar"/);
  assert.throws(() => signupFrom({ signup: "manual" }, true), /needs NEXT_PUBLIC_MEMBER_API/);
  assert.throws(() => signupFrom({ signup: "mina-foreningar" }, false), /needs NEXT_PUBLIC_MINA_FORENINGAR_URL/);
  assert.throws(() => signupFrom({ signup: "mina-foreningar", minaForeningar: "http://minaforeningar.example/floda" }, true), /https/);
  assert.throws(() => signupFrom({ memberApi: api }, true), /"closed", which does not use NEXT_PUBLIC_MEMBER_API/, "an API left set while closed");
  assert.throws(() => signupFrom({ minaForeningar: mina }, true), /does not use NEXT_PUBLIC_MINA_FORENINGAR_URL/);
  assert.throws(() => signupFrom({ signup: "card", memberApi: api, minaForeningar: mina }, true), /does not use NEXT_PUBLIC_MINA_FORENINGAR_URL/);
  assert.throws(() => signupFrom({ signup: "mina-foreningar", memberApi: api, minaForeningar: mina }, true), /does not use NEXT_PUBLIC_MEMBER_API/);
  assert.throws(() => signupFrom({ signup: "manual", memberApi: "http://medlem.example.se" }, true), /https/);
});

test("the test data takes payment by card the way the club's form then does: straight to the thanks page", async () => {
  const api = mockMemberApi(new Date(2026, 11, 11), "card");
  const offer = await api.offer();
  assert.equal(offer.manual, null, "by card, the offer has nothing to pay by hand");
  const result = await api.signup({ planCode: "senior" } as Parameters<typeof api.signup>[0]);
  assert.deepEqual(result, { ok: true, kind: "checkout", checkoutUrl: "/foreningen/bli-medlem-i-floda-forsfarare/klart/" });
  assert.notEqual((await mockMemberApi(new Date(2026, 11, 11)).offer()).manual, null, "by hand unless told otherwise");
});

test("the form opens only when the API takes payment the way the site was built for", async () => {
  // components/member-form.tsx compares this with NEXT_PUBLIC_SIGNUP, and stays closed when they differ.
  assert.equal(paymentOf(await mockMemberApi(new Date(2026, 11, 11), "manual").offer()), "manual");
  assert.equal(paymentOf(await mockMemberApi(new Date(2026, 11, 11), "card").offer()), "card");
});

// ---------- Payment by hand ----------

test("an offer says how to pay by hand, or that it leads to a checkout", () => {
  const json = JSON.parse(JSON.stringify(offer));
  assert.deepEqual(parseOffer(json).manual, { swish: "123 001 91 90", bankgiro: "344-4718", payLaterBy: "2027-01-28" });
  assert.equal(parseOffer({ ...json, manual: null }).manual, null);
  assert.equal(parseOffer({ ...json, manual: undefined }).manual, null, "an API that does not know the field means a checkout");
  assert.equal(parseOffer({ ...json, manual: { ...json.manual, payLaterBy: null } }).manual?.payLaterBy, null);
  // What is shown as "pay to this number" must be a number, and a date a date.
  for (const manual of [{ ...json.manual, swish: "<b>123</b>" }, { ...json.manual, bankgiro: "see https://evil.example" }, { ...json.manual, payLaterBy: "soon" }, { ...json.manual, payLaterBy: "2027-13-45" }, "yes"]) {
    assert.throws(() => parseOffer({ ...json, manual }), JSON.stringify(manual));
  }
});

test("a signup by hand is answered with a reference, the amount and how to pay", () => {
  const reply = { reference: "FFF-1A2B3C4D", totalKr: 1200, swish: "123 001 91 90", bankgiro: "344-4718", payLaterBy: "2027-01-28" };
  assert.deepEqual(parseSignupResponse(200, reply), { ok: true, kind: "manual", ...reply });
  assert.equal((parseSignupResponse(200, { ...reply, payLaterBy: null }) as { payLaterBy: unknown }).payLaterBy, null);
  // Everything in it is shown as "pay this, to this number, with this code": each must be what it claims.
  for (const body of [{ ...reply, totalKr: undefined }, { ...reply, reference: "<script>" }, { ...reply, totalKr: -5 }, { ...reply, reference: undefined }, { ...reply, swish: "call 0900-EVIL" }, { ...reply, bankgiro: undefined }, { ...reply, payLaterBy: "soon" }, { ...reply, payLaterBy: "2027-02-30" }]) {
    assert.equal(parseSignupResponse(200, body).ok, false, JSON.stringify(body));
  }
});

test("the one filling in the form needs a mobile number; others may leave it out", () => {
  const without = allProblems(complete({ people: [adult({ phone: " " })] }), offer);
  assert.deepEqual(without, ["Fyll i ditt mobilnummer."]);
  assert.deepEqual(allProblems(complete({ people: [adult({ phone: "ring mig" })] }), offer), ["Mobilnumret för dig ser inte rätt ut."]);
  assert.deepEqual(allProblems(complete({ people: [adult({ phone: "+46 70-174 06 05" }), adult({ firstName: "Karin", personnummer: pnr("19860101"), email: "karin@example.se", phone: "" })] }), offer), []);
  assert.equal(toRequest(complete({ people: [adult({ phone: " 070-174 06 05 " })] }), offer).people[0]?.phone, "070-174 06 05");
  assert.ok(!JSON.stringify(toDraft(complete(), offer)).includes("070"), "not in a quote");
});

test("paying later is sent only when the club offers it", () => {
  assert.equal(toRequest(complete({ payLater: true }), offer).payLater, true);
  assert.equal(toRequest(complete({ payLater: false }), offer).payLater, false);
  assert.equal(toRequest(complete({ payLater: true }), { ...offer, manual: { swish: "1", bankgiro: "2", payLaterBy: null } }).payLater, false);
  assert.equal(toRequest(complete({ payLater: true }), { ...offer, manual: null }).payLater, false);
});

// ---------- A household: the others start from the one who signs up ----------

test("a person added to a household starts with the family name, and the one signing up as guardian", () => {
  const added = nextPerson([adult({ lastName: " Svensson " })]);
  assert.deepEqual([added.lastName, added.guardianIsFirst, added.firstName, added.email, added.phone], ["Svensson", true, "", "", ""]);
  assert.equal(emptyPerson().guardianIsFirst, false, "the one signing up is nobody's ward by default");
});

test("a child's guardian is the one signing up unless said otherwise, and follows later changes", () => {
  const child = { ...nextPerson([adult()]), firstName: "Maja", personnummer: pnr("20120607") };
  const state = complete({ people: [adult(), child] });
  assert.deepEqual(allProblems(state, offer), [], "nothing to type for the guardian");
  const sent = toRequest(state, offer).people[1];
  assert.deepEqual([sent?.guardianName, sent?.guardianContact], ["Nils Svensson", "070-174 06 05"]);

  // Derived when sent, not copied when added: a number corrected afterwards is the one that goes.
  const corrected = complete({ people: [adult({ phone: "070-174 06 77" }), child] });
  assert.equal(toRequest(corrected, offer).people[1]?.guardianContact, "070-174 06 77");

  const other = complete({ people: [adult(), { ...child, guardianIsFirst: false }] });
  assert.deepEqual(allProblems(other, offer), ["Maja är under 18, så målsman behöver fyllas i."]);
  const named = complete({ people: [adult(), { ...child, guardianIsFirst: false, guardianName: "Karin Svensson", guardianContact: "karin@example.se" }] });
  assert.deepEqual([toRequest(named, offer).people[1]?.guardianName, toRequest(named, offer).people[1]?.guardianContact], ["Karin Svensson", "karin@example.se"]);
});

test("a guardian's name built from two long names still fits what the API takes", () => {
  const long = adult({ firstName: "A".repeat(150), lastName: "B".repeat(150) });
  const child = { ...nextPerson([long]), firstName: "Maja", personnummer: pnr("20120607") };
  assert.equal(toRequest(complete({ people: [long, child] }), offer).people[1]?.guardianName.length, 200);
});

test("cutting a long guardian name never splits a character in two", () => {
  // The cut falls between the two halves of the emoji.
  const long = adult({ firstName: "A".repeat(198), lastName: "\u{1F600}B" });
  const child = { ...nextPerson([long]), firstName: "Maja", personnummer: pnr("20120607") };
  const name = toRequest(complete({ people: [long, child] }), offer).people[1]?.guardianName ?? "";
  assert.ok(name.length <= 200);
  assert.doesNotMatch(name, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/, "no half of a surrogate pair at the end");
  assert.equal(name, "A".repeat(198));
});

test("a minor signing up cannot be the guardian, and an adult in the household gets none", () => {
  const young = adult({ personnummer: pnr("20100101"), guardianName: "Karin Svensson", guardianContact: "070-174 06 33" });
  const sibling = { ...nextPerson([young]), firstName: "Maja", personnummer: pnr("20120607") };
  assert.deepEqual(allProblems(complete({ people: [young, sibling] }), offer), ["Maja är under 18, så målsman behöver fyllas i."]);

  const partner = { ...nextPerson([adult()]), firstName: "Karin", personnummer: pnr("19860101") };
  const sent = toRequest(complete({ people: [adult(), partner] }), offer).people[1];
  assert.deepEqual([sent?.guardianName, sent?.guardianContact], ["", ""]);
});

test("a failed signup says whether the visitor can fix it", () => {
  assert.deepEqual(parseSignupResponse(400, { errors: ["Du behöver godkänna stadgarna."] }), { ok: false, fixable: true, errors: ["Du behöver godkänna stadgarna."] });
  for (const [status, body] of [[502, { errors: ["Anmälan kunde inte tas emot just nu. Försök igen om en stund."] }], [409, { errors: ["Stängd."] }], [429, { errors: ["Vänta."] }], [500, "not json"], [200, { url: "https://evil.example/" }]] as const) {
    const result = parseSignupResponse(status, body);
    assert.equal(result.ok === false && result.fixable, false, `${status}`);
  }
});

// ---------- One part at a time: a part with a fault holds back the rest ----------

test("the same personnummer twice is found by the form, at the person who repeats it", () => {
  const twice = complete({ people: [adult(), adult({ firstName: "Maja", personnummer: "850314 2393" })] });
  assert.deepEqual(allProblems(twice, offer), ["Personnumret för Maja är samma som för dig."]);
  assert.equal(firstIncomplete(twice, offer), PARTS.indexOf("people"));
});

test("the form opens as soon as a part is complete, and closes behind a fault once a field is left", () => {
  const people = PARTS.indexOf("people");
  const pay = PARTS.indexOf("pay");
  const done = complete();
  assert.equal(openUpTo(0, done, offer, false), pay, "complete: open to the end at once");

  // A new person in the household: the rest closes until they are filled in.
  const added = complete({ people: [adult(), nextPerson([adult()])] });
  assert.equal(openUpTo(pay, added, offer, true), people);

  // Mid-word in an address the rest stays where it was, so nothing jumps while typing ...
  const typing = complete({ people: [adult({ email: "nils@exa" })] });
  assert.equal(openUpTo(pay, typing, offer, false), pay);
  // ... and closes when the field is left with the fault still there.
  assert.equal(openUpTo(pay, typing, offer, true), people);
  assert.equal(openUpTo(people, done, offer, true), pay, "fixed: open again");
});

test("a blur to nowhere settles the form even when the faults list is not on the page", () => {
  assert.equal(shouldSettle(null, null), true);
  const list = {};
  assert.equal(shouldSettle(list, list), false);
  assert.equal(shouldSettle({}, list), true);
});

// ---------- Phone numbers in one form, as fff-api keeps them ----------

test("a phone number is shown and sent in one form however it was written", () => {
  for (const written of ["0701740605", "070-174 06 05", "+46701740605", "46701740605", "0046 70 174 06 05", "+46 (0)70-174 06 05"]) {
    assert.equal(formatPhone(written), "070-174 06 05", written);
  }
  assert.equal(formatPhone("+47 912 34 567"), "+4791234567");
  for (const written of ["46 070 174 06 05", "460701740605"]) assert.equal(formatPhone(written), "070-174 06 05", written);
  for (const written of ["463 555 1234", "46-1234567"]) assert.equal(formatPhone(written), written, "46 without a plus is Sweden only in front of a mobile");
  assert.equal(formatPhone("+46 0070 174 06 05"), "+4600701740605", "a zero too many: every digit kept");
  assert.equal(formatPhone("070 (0)12 34 56"), "070-012 34 56", "(0) is the trunk zero only right after the country code");
  assert.equal(formatPhone("+44-(0)20 7946 0958"), "+442079460958");
  // Leaving the field formats it, and so does the API: a second time must change nothing.
  for (const written of ["+46 0070 174 06 05", "+46 00 1234567", "+46701740605", "0241-123 45", "+47 912 34 567", "46 070 174 06 05"]) {
    assert.equal(formatPhone(formatPhone(written)), formatPhone(written), written);
  }
  assert.equal(formatPhone("0241-123 45"), "024112345");
  assert.equal(formatPhone("ring mig"), "ring mig");

  const state = complete({ people: [adult({ phone: "+46 (0)70-174 06 05" }), { ...nextPerson([adult()]), firstName: "Maja", personnummer: pnr("20120607") }] });
  assert.deepEqual(allProblems(state, offer), [], "written with brackets, and still a number");
  const sent = toRequest(state, offer).people;
  assert.deepEqual([sent[0]?.phone, sent[1]?.guardianContact], ["070-174 06 05", "070-174 06 05"]);
});

test("the gym prices are said once per price, the groups that pay it named together", () => {
  const kr = (amount: number) => `${amount} kr`;
  assert.equal(gymPricesInWords({ adult: 800, junior: 400, pensioner: 800 }, kr), "800 kr för vuxna och pensionärer, 400 kr för juniorer", "the board's prices of 2026-12-02");
  assert.equal(gymPricesInWords({ adult: 800, junior: 400, pensioner: 400 }, kr), "800 kr för vuxna, 400 kr för juniorer och pensionärer");
  assert.equal(gymPricesInWords({ adult: 800, junior: 400, pensioner: 600 }, kr), "800 kr för vuxna, 400 kr för juniorer och 600 kr för pensionärer");
  assert.equal(gymPricesInWords({ adult: 500, junior: 500, pensioner: 500 }, kr), "500 kr för vuxna, juniorer och pensionärer");
});

test("the form offers the club's eight paddling groups, each with what it is for", () => {
  assert.deepEqual(PADDLING_GROUPS.map((g) => [g.code, g.label]), [
    ["fors", "Fors"], ["strommare", "Strömmare"], ["vagare", "Vågare"], ["forsare", "Forsare"],
    ["kanotslalom", "Kanotslalom"], ["langfard", "Långfärd"], ["freestyle", "Freestyle"], ["multisport", "Multisport"],
  ], "the same codes as fff-api's PADDLING_GROUPS");
  assert.ok(PADDLING_GROUPS.every((g) => g.hint.endsWith(".")));
});

