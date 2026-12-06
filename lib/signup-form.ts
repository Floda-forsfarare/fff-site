/**
 * The membership form's rules, kept pure so they can be tested without a browser.
 *
 * They mirror `validateSignup` in fff-api (src/signup.ts) so that a visitor learns what is
 * missing while filling in the form, not only after pressing pay. The server checks everything
 * again and is the one that counts; nothing here decides a price.
 */
import type { Draft, Offer, Plan, SignupPerson, SignupRequest } from "./member-api.ts";

export const MAX_PEOPLE = 8;

/** The club's paddling groups (Erik, 2026-12-03), with the codes fff-api checks (its PADDLING_GROUPS). */
export const PADDLING_GROUPS = [
  { code: "fors", label: "Fors", hint: "En generell grupp för alla som paddlar fors." },
  { code: "strommare", label: "Strömmare", hint: "Nybörjare." },
  { code: "vagare", label: "Vågare", hint: "Har börjat paddla i forsen och har koll på grunderna." },
  { code: "forsare", label: "Forsare", hint: "Paddlar mer fors och har klarat en eskimåroll någon gång." },
  { code: "kanotslalom", label: "Kanotslalom", hint: "Tränar slalom." },
  { code: "langfard", label: "Långfärd", hint: "Paddlar långfärdskajak eller havskajak." },
  { code: "freestyle", label: "Freestyle", hint: "Tränar surf och freestyle." },
  { code: "multisport", label: "Multisport", hint: "Störtlopp, långdistans och mountainbike." },
] as const;

/** A person as typed. */
export type PersonDraft = {
  readonly firstName: string;
  readonly lastName: string;
  readonly personnummer: string;
  readonly email: string;
  readonly phone: string;
  readonly gym: boolean;
  readonly tavlingslicens: boolean;
  readonly wantsPaddling: boolean;
  readonly paddlingGroups: readonly string[];
  readonly guardianName: string;
  readonly guardianContact: string;
  /** The one signing up is this person's guardian. Used only for a minor, and never for the first person. */
  readonly guardianIsFirst: boolean;
};

export type FormState = {
  readonly planCode: string;
  readonly people: readonly PersonDraft[];
  readonly stadgar: boolean;
  readonly stadning: boolean;
  /** Asked for only while the offer has a `payLaterBy`. */
  readonly payLater: boolean;
};

export const emptyPerson = (): PersonDraft => ({
  firstName: "",
  lastName: "",
  personnummer: "",
  email: "",
  phone: "",
  gym: false,
  tavlingslicens: false,
  wantsPaddling: false,
  paddlingGroups: [],
  guardianName: "",
  guardianContact: "",
  guardianIsFirst: false,
});

/**
 * The next person in a household. Nearly always family: the same last name, and if a child, the
 * one signing up as guardian. Both can be changed.
 */
export const nextPerson = (people: readonly PersonDraft[]): PersonDraft => ({ ...emptyPerson(), lastName: people[0]?.lastName.trim() ?? "", guardianIsFirst: true });

export const initialState = (): FormState => ({ planCode: "", people: [emptyPerson()], stadgar: false, stadning: false, payLater: false });

/** The parts of the form, in the order they open. */
export const PARTS = ["plan", "people", "training", "club", "pay"] as const;
export type Part = (typeof PARTS)[number];

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** The same rule as fff-api: digits, spaces and dashes, with an optional leading plus. */
const PHONE = /^\+?[0-9][0-9 -]{5,18}$/;

/**
 * A phone number in one form, however it was written: a Swedish mobile as 070-123 45 67, another
 * Swedish number as its digits, a foreign one as + and its digits; anything else as typed, for
 * PHONE to judge. This is how the form shows a number to the visitor. fff-api's formatPhone
 * (src/signup.ts) reads numbers the same way but stores them as the country code and digits
 * (46701234567); the two write them differently on purpose (DECISIONS.md, 2026-11-25).
 */
export function formatPhone(input: string): string {
  const typed = input.trim();
  // "+46 (0)70": the trunk zero some write in brackets, dropped only right after the country code.
  const compact = typed.replace(/^((?:\+|00)\s*\d{1,3})[\s\-.\u2010-\u2015]*\(0\)/, "$1").replace(/[\s\-().\u2010-\u2015]/g, "");
  let national: string;
  // At most one trunk zero after the country code: "+46 0070" is a mistake, left to the foreign
  // rule below with every digit, so that formatting a formatted number never changes it again.
  if (/^(?:\+|00)460?[1-9]\d{6,10}$/.test(compact)) national = `0${compact.replace(/^(?:\+|00)460?/, "")}`;
  // Without + or 00, 46 is the country code only in front of a mobile number; anything else is
  // kept as typed rather than read as Swedish and losing its first digits.
  else if (/^460?7\d{8}$/.test(compact)) national = `0${compact.replace(/^460?/, "")}`;
  else if (/^(?:\+|00)[1-9]\d{6,14}$/.test(compact)) return `+${compact.replace(/^(?:\+|00)/, "")}`;
  else if (/^0[1-9]\d{5,10}$/.test(compact)) national = compact;
  else return typed;
  return /^07\d{8}$/.test(national) ? `${national.slice(0, 3)}-${national.slice(3, 6)} ${national.slice(6, 8)} ${national.slice(8)}` : national;
}

/**
 * A personnummer as people write it: twelve digits (YYYYMMDD-NNNN) or ten (YYMMDD-NNNN), with or
 * without the dash, with spaces anywhere. Ten digits take the century that makes the person at
 * most a hundred years old today; with "+", which Skatteverket uses from the year one turns a
 * hundred, the latest year at least a hundred years back. The date must be real and the check digit right; samordningsnummer (day plus
 * 60) are accepted. What is sent is always the twelve digits, which is what fff-api takes.
 */
export function parsePersonnummer(input: string, today: Date = new Date()): { readonly digits: string; readonly birthYear: number } | null {
  // Every dash Unicode has (\p{Pd}), and the minus sign, which is not one of them.
  const text = input.replace(/\s/g, "").replace(/[\p{Pd}\u2212]/gu, "-");
  const match = /^(\d{2})?(\d{2})(\d{2})(\d{2})([-+]?)(\d{4})$/.exec(text);
  if (!match) return null;
  const [, cc, yy = "", mm = "", dd = "", separator, last = ""] = match;
  const month = Number(mm);
  const day = Number(dd) > 60 ? Number(dd) - 60 : Number(dd);
  let year: number;
  if (cc !== undefined) {
    if (separator === "+") return null;
    year = Number(cc + yy);
  } else {
    const thisYear = today.getFullYear();
    if (separator === "+") {
      // Counted by the year, not the birthday: the plus is there all year one turns a hundred.
      const limit = thisYear - 100;
      year = limit - (limit % 100) + Number(yy);
      if (year > limit) year -= 100;
    } else {
      year = thisYear - (thisYear % 100) + Number(yy);
      const later = month * 100 + day > (today.getMonth() + 1) * 100 + today.getDate();
      if (year > thisYear || (year === thisYear && later)) year -= 100;
    }
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  // Luhn over the ten-digit form: every other digit doubled, the digits of the products summed.
  const ten = yy + mm + dd + last;
  let sum = 0;
  for (let i = 0; i < ten.length; i++) {
    const n = Number(ten[i]) * (i % 2 === 0 ? 2 : 1);
    sum += n > 9 ? n - 9 : n;
  }
  return sum % 10 === 0 ? { digits: `${year}${mm}${dd}${last}`, birthYear: year } : null;
}

/** Written out in full, YYYYMMDD-NNNN, once it reads as a personnummer; otherwise as typed. */
export function formatPersonnummer(input: string, today: Date = new Date()): string {
  const pnr = parsePersonnummer(input, today);
  return pnr ? `${pnr.digits.slice(0, 8)}-${pnr.digits.slice(8)}` : input;
}

/** The birth year the personnummer gives, or 0 until it is complete and correct. */
export function birthYearOf(person: PersonDraft, season: number): number {
  const year = parsePersonnummer(person.personnummer)?.birthYear ?? 0;
  return year <= season ? year : 0;
}

/** Same year granularity as the server: age is the season minus the birth year. */
export const isMinor = (birthYear: number, season: number): boolean => birthYear > 0 && season - birthYear < 18;

/** Whether the one signing up can stand as guardian for person `i`: someone else, and not known to be a minor. */
export const firstCanBeGuardian = (people: readonly PersonDraft[], i: number, season: number): boolean => {
  const first = people[0];
  return i > 0 && first !== undefined && !isMinor(birthYearOf(first, season), season);
};

/**
 * A minor's guardian: the one signing up when the form says so, read from their own fields at
 * that moment so a later correction there follows along; otherwise what was typed.
 */
export function guardianOf(people: readonly PersonDraft[], i: number, season: number): { readonly name: string; readonly contact: string } {
  const person = people[i];
  const first = people[0];
  if (person?.guardianIsFirst && first && firstCanBeGuardian(people, i, season)) {
    // Two names that each fit the API's limit of 200 characters can be too long together.
    // Cut by UTF-16 units like the API counts, but never between the two halves of one character.
    const name = `${first.firstName.trim()} ${first.lastName.trim()}`.trim().slice(0, 200).replace(/[\uD800-\uDBFF]$/, "").trimEnd();
    return { name, contact: formatPhone(first.phone) || first.email.trim() };
  }
  return { name: person?.guardianName.trim() ?? "", contact: person?.guardianContact.trim() ?? "" };
}

/**
 * Whether person `i` must give an e-mail address of their own for the clubhouse key, which every
 * member gets: from 18 years, as the API decides. Under 18 the key goes to the one signing up; the
 * one signing up always gives an address in any case.
 */
export function needsOwnKeyEmail(people: readonly PersonDraft[], i: number, season: number): boolean {
  const person = people[i];
  if (i === 0 || !person) return false;
  const year = birthYearOf(person, season);
  return year > 0 && !isMinor(year, season);
}

/** How the form addresses a person: "dig" for the one filling it in. */
export const whoAt = (people: readonly PersonDraft[], i: number): string =>
  i === 0 ? "dig" : people[i]?.firstName.trim() || `person ${i + 1}`;

const hasEmail = (person: PersonDraft): boolean => person.email.trim() !== "";
const validEmail = (person: PersonDraft): boolean => EMAIL.test(person.email.trim());

const GYM_GROUPS = { adult: "vuxna", junior: "juniorer", pensioner: "pensionärer" } as const;

/** "a", "a och b", "a, b och c". */
const inWords = (items: readonly string[]): string =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} och ${items.at(-1)}`;

/**
 * The gym prices in words, the groups that pay the same named together, in the order adults,
 * juniors, pensioners: "800 kr för vuxna och pensionärer, 400 kr för juniorer". Two prices are
 * parted by a comma, so the "och" inside a group is the only one.
 */
export function gymPricesInWords(gymKr: Offer["gymKr"], kr: (amount: number) => string): string {
  const byPrice = new Map<number, string[]>();
  for (const group of ["adult", "junior", "pensioner"] as const) byPrice.set(gymKr[group], [...(byPrice.get(gymKr[group]) ?? []), GYM_GROUPS[group]]);
  const prices = [...byPrice].map(([amount, groups]) => `${kr(amount)} för ${inWords(groups)}`);
  return prices.length === 2 ? prices.join(", ") : inWords(prices);
}

/**
 * A plan's age limit, from the offer's birth years: a short label for the choice, and the API's own
 * words for someone outside it. Null for a plan anyone may choose.
 */
export function planLimit(plan: Plan, season: number): { readonly label: string; readonly refusal: string } | null {
  const { bornFrom: from, bornUntil: until, name } = plan;
  if (from !== null && until !== null) {
    return { label: `född ${from} till ${until}`, refusal: `${name} gäller den som fyller ${season - until} till ${season - from} år under ${season}, alltså född ${from} till ${until}.` };
  }
  if (from !== null) return { label: `född ${from} eller senare`, refusal: `${name} gäller den som fyller högst ${season - from} år under ${season}, alltså född ${from} eller senare.` };
  if (until !== null) return { label: `född ${until} eller tidigare`, refusal: `${name} gäller den som fyller minst ${season - until} år under ${season}, alltså född ${until} eller tidigare.` };
  return null;
}

/** Whether someone born in `year` may choose the plan. */
export const planFits = (plan: Plan, year: number): boolean => (plan.bornFrom === null || year >= plan.bornFrom) && (plan.bornUntil === null || year <= plan.bornUntil);

/** What still stops one part from being complete, as sentences a visitor can act on. */
export function problems(state: FormState, offer: Offer, part: Part): string[] {
  const plan = offer.plans.find((p) => p.code === state.planCode);
  const people = state.people;
  const out: string[] = [];
  switch (part) {
    case "plan":
      if (!plan) out.push("Välj ett medlemskap.");
      break;
    case "people":
      if (plan && !plan.household && people.length > 1) out.push(`${plan.name} gäller en person.`);
      if (people.length > MAX_PEOPLE) out.push(`Högst ${MAX_PEOPLE} personer per hushåll.`);
      people.forEach((p, i) => {
        const who = whoAt(people, i);
        if (!p.firstName.trim() || !p.lastName.trim()) out.push(`Fyll i för- och efternamn för ${who}.`);
        // The API refuses the same personnummer twice; say so here, at the person who repeats it.
        const digits = parsePersonnummer(p.personnummer)?.digits;
        const first = digits ? people.findIndex((q) => parsePersonnummer(q.personnummer)?.digits === digits) : i;
        if (first < i) out.push(`Personnumret för ${who} är samma som för ${whoAt(people, first)}.`);
        const year = birthYearOf(p, offer.season);
        if (year === 0) {
          out.push(
            p.personnummer.trim() === ""
              ? `Fyll i personnummer för ${who}.`
              : `${i === 0 ? "Ditt personnummer" : `Personnumret för ${who}`} stämmer inte. Kontrollera siffrorna.`,
          );
        }
        const limit = plan && year > 0 && !planFits(plan, year) ? planLimit(plan, offer.season) : null;
        if (limit) out.push(limit.refusal);
        if (i === 0 && !hasEmail(p)) out.push("Fyll i din e-postadress.");
        if (!hasEmail(p) && needsOwnKeyEmail(people, i, offer.season)) out.push(`Fyll i e-post för ${who}: nyckeln till klubbhuset skickas dit.`);
        if (hasEmail(p) && !validEmail(p)) out.push(`E-postadressen för ${who} ser inte rätt ut.`);
        if (i === 0 && !p.phone.trim()) out.push("Fyll i ditt mobilnummer.");
        if (p.phone.trim() && !PHONE.test(formatPhone(p.phone))) out.push(`Mobilnumret för ${who} ser inte rätt ut.`);
        const guardian = guardianOf(people, i, offer.season);
        if (isMinor(year, offer.season) && (!guardian.name || !guardian.contact)) {
          out.push(`${i === 0 ? "Du" : who} är under 18, så målsman behöver fyllas i.`);
        }
      });
      break;
    case "training":
      people.forEach((p, i) => {
        const who = whoAt(people, i);
        if (p.wantsPaddling && p.paddlingGroups.length === 0) out.push(`Välj minst en paddlingsgrupp för ${who}.`);
      });
      break;
    case "club":
      if (!state.stadgar) out.push("Godkänn stadgarna.");
      if (!state.stadning) out.push("Bekräfta att du hjälper till vid vår- och höststädningen.");
      break;
    case "pay":
      break;
  }
  return out;
}

/** The first part that is not complete yet; the form shows every part up to and including it. */
export function firstIncomplete(state: FormState, offer: Offer): number {
  const index = PARTS.findIndex((part) => problems(state, offer, part).length > 0);
  return index === -1 ? PARTS.length - 1 : index;
}

/**
 * How far the form is open: up to the first part that is not complete, so nobody reaches the end
 * with something to correct further up. It opens as soon as a part is complete, but closes only
 * when `settle` is set (a field is left, a person added or removed): mid-word in an address the
 * parts below must not vanish and come back with every key.
 */
export const openUpTo = (open: number, state: FormState, offer: Offer, settle: boolean): number =>
  settle ? firstIncomplete(state, offer) : Math.max(open, firstIncomplete(state, offer));

/** Everything that would stop the signup, in form order. */
export const allProblems = (state: FormState, offer: Offer): string[] =>
  PARTS.flatMap((part) => problems(state, offer, part));

/** A household plan keeps everyone; switching to a single plan keeps the first person only. */
export function choosePlan(state: FormState, offer: Offer, planCode: string): FormState {
  const plan = offer.plans.find((p) => p.code === planCode);
  const people = plan && !plan.household ? state.people.slice(0, 1) : state.people;
  return { ...state, planCode, people };
}

function toPerson(people: readonly PersonDraft[], i: number, season: number): SignupPerson {
  const p = people[i] ?? emptyPerson();
  const year = birthYearOf(p, season);
  const minor = isMinor(year, season);
  const guardian = guardianOf(people, i, season);
  return {
    firstName: p.firstName.trim(),
    lastName: p.lastName.trim(),
    birthYear: year,
    email: p.email.trim(),
    phone: formatPhone(p.phone),
    gym: p.gym,
    tavlingslicens: p.tavlingslicens,
    wantsPaddling: p.wantsPaddling,
    // Ticked groups are kept while the box is unticked, so they come back if it is ticked again;
    // only the groups of someone who wants to paddle are sent.
    paddlingGroups: p.wantsPaddling ? [...p.paddlingGroups] : [],
    // Only a minor's guardian is the club's business.
    guardianName: minor ? guardian.name : "",
    guardianContact: minor ? guardian.contact : "",
  };
}

/** A quote is asked for at every change, so it carries only what the price depends on: no contact details. */
export const toDraft = (state: FormState, offer: Offer): Draft => ({
  planCode: state.planCode,
  people: state.people.map((p) => ({ firstName: p.firstName.trim(), lastName: p.lastName.trim(), birthYear: birthYearOf(p, offer.season), gym: p.gym, tavlingslicens: p.tavlingslicens })),
});

export const toRequest = (state: FormState, offer: Offer): SignupRequest => ({
  planCode: state.planCode,
  people: state.people.map((p, i) => ({ ...toPerson(state.people, i, offer.season), personnummer: parsePersonnummer(p.personnummer)?.digits ?? "" })),
  stadgarConsent: state.stadgar,
  stadningConsent: state.stadning,
  payLater: state.payLater && (offer.manual?.payLaterBy ?? null) !== null,
});

/** A blur settles the form unless focus just moved to the list of faults. A blur to nowhere (null) always settles. */
export const shouldSettle = (relatedTarget: unknown, errorsEl: unknown) =>
  relatedTarget === null || relatedTarget !== errorsEl;
