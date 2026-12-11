"use client";

import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { httpMemberApi, paymentOf, type MemberApi, type Offer, type Quote, type SignupResult } from "@/lib/member-api";
import {
  MAX_PEOPLE,
  PADDLING_GROUPS,
  PARTS,
  allProblems,
  birthYearOf,
  choosePlan,
  firstCanBeGuardian,
  formatPersonnummer,
  formatPhone,
  gymPricesInWords,
  needsOwnKeyEmail,
  nextPerson,
  planLimit,
  openUpTo,
  initialState,
  isMinor,
  problems,
  toDraft,
  toRequest,
  whoAt,
  type FormState,
  shouldSettle,
  type Part,
  type PersonDraft,
} from "@/lib/signup-form";

type Props = {
  /** The membership API's origin (fff-api), or null to run on the test data in lib/member-api-mock.ts. */
  readonly apiBase: string | null;
  /**
   * How signups are paid (NEXT_PUBLIC_SIGNUP): by hand, or by card. The API decides it for itself
   * (fff-api's PAYMENT), and the form opens only when the two agree.
   */
  readonly payment: "manual" | "card";
  readonly slug: string;
  /** Offered whenever this form cannot reach the API. */
  readonly contactEmail: string;
};

type Load = { readonly state: "loading" } | { readonly state: "failed" } | { readonly state: "ready"; readonly offer: Offer };

/** As long as the part-closes animation in app/globals.css. */
const CLOSE_MS = 350;

const kr = (amount: number): string => `${new Intl.NumberFormat("sv-SE").format(amount)} kr`;
/** "2027-01-28" as "28 januari". */
const longDate = (isoDate: string): string => new Intl.DateTimeFormat("sv-SE", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${isoDate}T12:00:00Z`));

const PART_TITLE: Record<Part, string> = {
  plan: "Välj medlemskap",
  people: "Vem blir medlem?",
  training: "Gym och paddling",
  club: "Föreningen",
  pay: "Betala",
};

/**
 * The membership form: one page that grows a part at a time, drawn as the route the site uses
 * everywhere else. A part opens once the one before it is complete. Going back and leaving
 * something incomplete closes what comes after it until it is put right (see openUpTo), so the
 * fault is shown where it is and never first at the end.
 */
export function MemberForm({ apiBase, payment, slug, contactEmail }: Props) {
  const [api, setApi] = useState<MemberApi | null>(null);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [form, setForm] = useState<FormState>(initialState);
  const [reached, setReached] = useState(0);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteFailed, setQuoteFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<readonly string[]>([]);
  /** Whether the errors are about what was filled in, or a failure on our side the visitor cannot fix. */
  const [fixable, setFixable] = useState(true);
  /** Set once a signup with payment by hand has been taken: the form gives way to how to pay. */
  const [received, setReceived] = useState<(Extract<SignupResult, { kind: "manual" }> & { readonly email: string }) | null>(null);
  const receivedRef = useRef<HTMLDivElement>(null);
  // Move focus, and with it the view and a screen reader, to the payment details when they appear.
  useEffect(() => {
    if (received) receivedRef.current?.focus();
  }, [received]);
  // Stripe sends a cancelled payment back with ?avbruten=1. Read on the client only; the server
  // render is the loading state, which does not show it.
  const [cancelled] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("avbruten"),
  );
  // Back from Stripe's checkout, the browser may restore this page as it was left: mid-submit,
  // with the form disabled. Make it usable again.
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => void (event.persisted && setSubmitting(false));
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);
  const errorsRef = useRef<HTMLDivElement>(null);
  const testMode = apiBase === null;

  // The API and the offer are fetched in the browser: the season on sale changes on 1 December,
  // and a page built once must not keep selling the old one.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const client =
          apiBase === null ? (await import("@/lib/member-api-mock")).mockMemberApi(new Date(), payment) : httpMemberApi(apiBase, slug);
        const offer = await client.offer();
        // A site built for one way to pay against an API set up for the other stays closed, rather
        // than show a form that says one thing and does another.
        if (paymentOf(offer) !== payment) {
          throw new Error(`The API takes payment "${paymentOf(offer)}", but the site was built for "${payment}" (NEXT_PUBLIC_SIGNUP)`);
        }
        if (!live) return;
        setApi(client);
        setLoad({ state: "ready", offer });
      } catch (error) {
        // In the browser's console, for whoever wonders why the form says signup is closed.
        console.error(error);
        if (live) setLoad({ state: "failed" });
      }
    })();
    return () => {
      live = false;
    };
  }, [apiBase, payment, slug]);

  // A visitor sent to the form (#anmalan) was taken there while it was still loading, when the page
  // was too short to bring it to the top. Once the offer is in and the page has its full length,
  // the form is brought into view again, the same way the browser did it first.
  useEffect(() => {
    if (load.state === "ready" && window.location.hash === "#anmalan") document.getElementById("anmalan")?.scrollIntoView({ block: "start" });
  }, [load.state]);

  const offer = load.state === "ready" ? load.offer : null;
  const draft = useMemo(() => (offer && form.planCode ? toDraft(form, offer) : null), [form, offer]);

  // The total comes from the API, priced the way the payment will be. Asked a moment after
  // the last change rather than on every keystroke.
  useEffect(() => {
    if (!api || !draft) return;
    let live = true;
    const timer = setTimeout(() => {
      api
        .quote(draft)
        .then((q) => {
          if (!live) return;
          setQuote(q);
          setQuoteFailed(false);
        })
        .catch(() => {
          if (live) setQuoteFailed(true);
        });
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [api, draft]);

  const open = offer ? openUpTo(reached, form, offer, false) : 0;
  // Parts that close behind a fault stay a moment to fold away (.signup__part[data-closing]), the
  // opening in reverse, and are then removed. `shown` is how far parts are still on the page.
  const [shown, setShown] = useState(0);
  if (open > shown) setShown(open);
  useEffect(() => {
    if (shown <= open) return;
    const timer = setTimeout(() => setShown(open), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open, shown]);

  // Also what the prerendered page shows, so it is the way in without script too.
  if (load.state === "loading") {
    return (
      <div id="anmalan" className="signup">
        <p className="signup__note">
          Hämtar föreningens medlemskap… Visas inget formulär kan du mejla <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      </div>
    );
  }
  if (load.state === "failed" || !offer) {
    return (
      <div id="anmalan" className="signup">
        <p className="signup__note" role="alert">
          Anmälan är tillfälligt stängd: det gick inte att hämta medlemskapen just nu. Försök igen om en stund eller mejla{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      </div>
    );
  }
  if (!offer.open) {
    return (
      <div id="anmalan" className="signup">
        <p className="signup__note">Anmälan till säsong {offer.season + 1} har inte öppnat än. Välkommen tillbaka lite senare!</p>
      </div>
    );
  }

  if (received) {
    return (
      <div id="anmalan" className="signup">
        <div ref={receivedRef} tabIndex={-1} className="signup__received" role="status">
          <h3>Tack, din anmälan är mottagen!</h3>
          <p>Betala med Swish eller bankgiro och ange referensen, så ser kassören att betalningen är din.</p>
          <div className="receipt">
            <ul>
              <li>
                <span>Swish</span>
                <span className="amount">{received.swish}</span>
              </li>
              <li>
                <span>Bankgiro</span>
                <span className="amount">{received.bankgiro}</span>
              </li>
              <li>
                <span>Referens</span>
                <span className="amount">{received.reference}</span>
              </li>
              <li className="receipt__total">
                <span>Att betala</span>
                <span className="amount">{kr(received.totalKr)}</span>
              </li>
            </ul>
          </div>
          <p>
            {received.payLaterBy
              ? `Betala senast ${longDate(received.payLaterBy)}.`
              : "Betala så snart du kan: medlemskapet gäller när betalningen har kommit in."}
          </p>
          <p className="hint">Samma uppgifter har skickats till {received.email || "din e-post"}.</p>
        </div>
      </div>
    );
  }

  const plan = offer.plans.find((p) => p.code === form.planCode);
  const payLaterBy = offer.manual?.payLaterBy ?? null;
  /**
   * Close what follows a fault now. The list from the last press of the button lives in the last
   * part, so it goes when that part closes: shown again later it would announce a fault since put right.
   */
  const settle = (state: FormState) => {
    const to = openUpTo(reached, state, offer, true);
    setReached(to);
    if (to < PARTS.indexOf("pay")) setErrors([]);
  };
  /** Every change goes through here. `now`: settle at once, as when a person is added or removed. */
  const update = (next: FormState, now = false) => {
    setForm(next);
    if (now) settle(next);
    else setReached((r) => openUpTo(r, next, offer, false));
  };
  const setPerson = (i: number, patch: Partial<PersonDraft>) =>
    update({ ...form, people: form.people.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // While the last part folds away its button is still on the page; Enter in a field could press it.
    if (!api || submitting || shown > open) return;
    const blocking = allProblems(form, offer);
    if (blocking.length > 0) {
      setErrors(blocking);
      setFixable(true);
      // After the state update has rendered the list: a hidden element cannot take focus.
      setTimeout(() => errorsRef.current?.focus(), 0);
      return;
    }
    setSubmitting(true);
    setErrors([]);
    try {
      const request = toRequest(form, offer);
      const result = await api.signup(request);
      if (result.ok && result.kind === "checkout") {
        window.location.assign(result.checkoutUrl);
        return;
      }
      if (result.ok) {
        // Everything shown next comes from the answer itself, not from the offer this page loaded with.
        setReceived({ ...result, email: request.people[0]?.email ?? "" });
        setSubmitting(false);
        return;
      }
      setErrors(result.errors);
      setFixable(result.fixable);
    } catch {
      setErrors(["Anmälan gick inte att skicka. Kontrollera uppkopplingen och försök igen."]);
      setFixable(false);
    }
    setSubmitting(false);
    // After the state update has rendered the list.
    setTimeout(() => errorsRef.current?.focus(), 0);
  };

  const part = (name: Part, children: ReactNode) => {
    const index = PARTS.indexOf(name);
    if (index > Math.max(open, shown)) return null;
    // Still on the page only to fold away: out of reach for focus and screen readers meanwhile.
    const closing = index > open;
    const todo = problems(form, offer, name);
    // A stop is filled in once its part is complete, and empties again if something there is undone.
    const done = name !== "pay" && todo.length === 0;
    return (
      <li className="signup__part" data-done={done ? "" : undefined} data-closing={closing ? "" : undefined} inert={closing}>
        <div className="signup__part-body">
          <h3 id={`part-${name}`}>{PART_TITLE[name]}</h3>
          {children}
          {todo.length > 0 && name !== "plan" && <p className="signup__todo">Kvar här: {todo[0]}</p>}
        </div>
      </li>
    );
  };

  const personCard = (p: PersonDraft, i: number) => {
    const year = birthYearOf(p, offer.season);
    const own = i === 0;
    const auto = (token: string) => (own ? token : "off");
    return (
      <fieldset key={i} className="person">
        <legend>{own ? "Du" : `Person ${i + 1}`}</legend>
        <div className="fields">
          <Field label="Förnamn">
            <input className="input" value={p.firstName} autoComplete={auto("given-name")} required
              onChange={(e) => setPerson(i, { firstName: e.target.value })} />
          </Field>
          <Field label="Efternamn">
            <input className="input" value={p.lastName} autoComplete={auto("family-name")} required
              onChange={(e) => setPerson(i, { lastName: e.target.value })} />
          </Field>
          <Field label="Personnummer"
            hint={year > 0 ? `Född ${year}${isMinor(year, offer.season) ? ", under 18 år" : ""}.` : "ÅÅÅÅMMDD-NNNN eller ÅÅMMDD-NNNN."}>
            <input className="input" value={p.personnummer} inputMode="numeric" autoComplete="off"
              // Written out in full when the field is left, so the century read from ten digits shows.
              onBlur={() => setPerson(i, { personnummer: formatPersonnummer(p.personnummer) })}
              required onChange={(e) => setPerson(i, { personnummer: e.target.value })} />
          </Field>
          <Field label="E-post"
            hint={
              own
                ? "Bekräftelsen och din nyckel till klubbhuset kommer hit."
                : year === 0
                  ? "Krävs från 18 år: nyckeln till klubbhuset skickas hit. Under 18 går den annars till dig."
                  : isMinor(year, offer.season)
                    ? "Frivilligt. Utan adress går nyckeln till klubbhuset till dig."
                    : "Krävs: nyckeln till klubbhuset skickas hit."
            }>
            <input className="input" type="email" value={p.email} autoComplete={auto("email")}
              required={own || needsOwnKeyEmail(form.people, i, offer.season)}
              onChange={(e) => setPerson(i, { email: e.target.value })} />
          </Field>
          <Field label="Mobil" {...(own ? {} : { hint: "Frivilligt." })}>
            <input className="input" type="tel" value={p.phone} autoComplete={auto("tel")} required={own}
              onChange={(e) => setPerson(i, { phone: e.target.value })}
              // Written out in the form it is kept in, when the field is left.
              onBlur={() => setPerson(i, { phone: formatPhone(p.phone) })} />
          </Field>
        </div>
        {isMinor(year, offer.season) && (
          <div className="fields fields--guardian">
            <p className="hint">Under 18 år: en målsman behövs.</p>
            {firstCanBeGuardian(form.people, i, offer.season) && (
              <Check checked={p.guardianIsFirst} onChange={(guardianIsFirst) => setPerson(i, { guardianIsFirst })}
                hint="Ditt namn och mobilnummer används.">
                Jag är målsman
              </Check>
            )}
            {!(p.guardianIsFirst && firstCanBeGuardian(form.people, i, offer.season)) && (
              <>
                <Field label="Målsmans namn">
                  <input className="input" value={p.guardianName} autoComplete="off" required
                    onChange={(e) => setPerson(i, { guardianName: e.target.value })} />
                </Field>
                <Field label="Målsmans telefon eller e-post">
                  <input className="input" value={p.guardianContact} autoComplete="off" required
                    onChange={(e) => setPerson(i, { guardianContact: e.target.value })} />
                </Field>
              </>
            )}
          </div>
        )}
        {!own && (
          <button type="button" className="text-button"
            onClick={() => update({ ...form, people: form.people.filter((_, j) => j !== i) }, true)}>
            Ta bort {p.firstName.trim() || `person ${i + 1}`}
          </button>
        )}
      </fieldset>
    );
  };

  const trainingCard = (p: PersonDraft, i: number) => {
    const name = i === 0 ? "Du" : p.firstName.trim() || `Person ${i + 1}`;
    return (
      <fieldset key={i} className="person person--slim">
        <legend>{name}</legend>
        <Check checked={p.gym} onChange={(gym) => setPerson(i, { gym })}>
          Gymaccess
        </Check>
        <Check checked={p.wantsPaddling} onChange={(wantsPaddling) => setPerson(i, { wantsPaddling })}
          hint="Hjälper föreningen att planera träningarna och söka aktivitetsstöd.">
          Vill träna paddling
        </Check>
        {p.wantsPaddling && (
          <div className="groups" role="group" aria-label={`Paddlingsgrupper för ${whoAt(form.people, i)}`}>
            {PADDLING_GROUPS.map((g) => (
              <Check key={g.code} checked={p.paddlingGroups.includes(g.code)} hint={g.hint}
                onChange={(on) =>
                  setPerson(i, {
                    paddlingGroups: on ? [...p.paddlingGroups, g.code] : p.paddlingGroups.filter((c) => c !== g.code),
                  })
                }>
                {g.label}
              </Check>
            ))}
          </div>
        )}
        <Check checked={p.tavlingslicens} onChange={(tavlingslicens) => setPerson(i, { tavlingslicens })}
          hint="Gratis. Medlemsavgiften behöver vara betald senast sista februari.">
          Tävlingslicens
        </Check>
      </fieldset>
    );
  };

  const total = quote?.totalKr ?? plan?.priceKr ?? 0;
  const ready = api !== null;

  return (
    <div id="anmalan" className="signup">
      {testMode && (
        <p className="signup__note">
          Testläge: priserna är exempel och ingen anmälan skickas.
          {payment === "card" && " Betalningen hoppas över: du kommer direkt till tack-sidan."}
        </p>
      )}
      {cancelled && (
        <p className="signup__note" role="status">
          Betalningen avbröts och inget har dragits. Fyll i formuläret igen när du vill.
        </p>
      )}
      {/* Leaving any field settles how far the form is open: a fault left behind closes what follows.
          Not when the button has just sent focus to its own list of faults, which must stay put. */}
      <form className="signup__form" method="post" noValidate onSubmit={submit}
        onBlur={(event) => shouldSettle(event.relatedTarget, errorsRef.current) && settle(form)}>
        <fieldset className="signup__all" disabled={!ready || submitting}>
          <ol className="signup__route">
            {part(
              "plan",
              <>
                <div className="plans" role="radiogroup" aria-labelledby="part-plan">
                  {offer.plans.map((p) => (
                    <label key={p.code} className="plan">
                      <input type="radio" name="plan" value={p.code} checked={form.planCode === p.code}
                        onChange={() => update(choosePlan(form, offer, p.code))} />
                      <span className="plan__name">{p.name}</span>
                      <span className="plan__price">{kr(p.priceKr)} per år</span>
                      <span className="plan__note">
                        {p.household ? `Hela hushållet, upp till ${MAX_PEOPLE} personer` : "En person"}
                        {planLimit(p, offer.season) ? `, ${planLimit(p, offer.season)?.label}` : ""}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="hint">Gymmet väljer du per person längre ner. Det kostar extra och följer inte med medlemskapet.</p>
              </>,
            )}
            {part(
              "people",
              <>
                <p>
                  Du som anmäler är kontaktperson. Bekräftelsen går till din e-post. Alla får en nyckel till klubbhuset i
                  appen Parakey: från 18 år på sin egen e-post, under 18 annars på din.
                </p>
                {form.people.map(personCard)}
                {plan?.household && form.people.length < MAX_PEOPLE && (
                  <button type="button" className="add-button" onClick={() => update({ ...form, people: [...form.people, nextPerson(form.people)] }, true)}>
                    Lägg till en person i hushållet
                  </button>
                )}
              </>,
            )}
            {part(
              "training",
              <>
                <p>
                  Gymaccess kostar {gymPricesInWords(offer.gymKr, kr)} för hela {offer.season}, till och med 31 december. Barn under 12 tränar gratis i vuxens sällskap.
                  {offer.season > new Date().getFullYear() && " Går du med nu ingår också resten av december."}
                </p>
                {form.people.map(trainingCard)}
              </>,
            )}
            {part(
              "club",
              <>
                <p>Floda Forsfarare är en ideell förening. Medlemskapet håller forspaddlingen, gymmet och klubbhuset igång.</p>
                <Check checked={form.stadgar} onChange={(stadgar) => update({ ...form, stadgar })}>
                  Jag ansöker om medlemskap i Floda Forsfarare och godkänner{" "}
                  {offer.stadgarUrl ? (
                    <a href={offer.stadgarUrl} target="_blank" rel="noopener noreferrer">
                      stadgarna
                    </a>
                  ) : (
                    "stadgarna"
                  )}
                  .
                </Check>
                <Check checked={form.stadning} onChange={(stadning) => update({ ...form, stadning })}>
                  Jag hjälper till vid vår- och höststädningen.
                </Check>
                <p className="hint">
                  Uppgifterna används bara för att sköta ditt medlemskap.{" "}
                  <a href={offer.privacyUrl} target="_blank" rel="noopener noreferrer">
                    Så hanteras dina personuppgifter
                  </a>
                </p>
              </>,
            )}
            {/* By `shown`, not `open`: the total takes over only once the closing receipt has folded away. */}
            {shown < PARTS.indexOf("pay") && plan && (
              <li className="signup__sum" aria-hidden="true">
                <span>Hittills</span>
                {/* Keyed by the amount, so a new total is a new element and its tick plays. */}
                <span key={total} className="amount amount--tick">{kr(total)}</span>
              </li>
            )}
            {part(
              "pay",
              <>
                <div className="receipt">
                  <ul>
                    {(quote?.lines ?? []).map((line, i) => (
                      // Two people with the same name give two lines with the same label.
                      <li key={`${i} ${line.label}`}>
                        <span>{line.label}</span>
                        <span className="amount">{kr(line.amountKr)}</span>
                      </li>
                    ))}
                    <li className="receipt__total">
                      <span>Totalt</span>
                      <span className="amount" aria-live="polite">
                        {kr(total)}
                      </span>
                    </li>
                  </ul>
                </div>
                {quoteFailed && <p className="hint">Totalen kunde inte räknas om just nu. Den kontrolleras igen när du skickar anmälan.</p>}
                {offer.manual ? (
                  <>
                    <p className="hint">
                      Du betalar med Swish eller bankgiro. Uppgifterna visas när du har skickat anmälan och kommer också till{" "}
                      {form.people[0]?.email.trim() || "din e-post"}.
                    </p>
                    {payLaterBy && (
                      <Check checked={form.payLater} onChange={(payLater) => update({ ...form, payLater })}
                        hint="Anmälan går då inte att ångra, eftersom nyckeln till klubbhuset kommer direkt.">
                        Jag vill betala senast {longDate(payLaterBy)}
                      </Check>
                    )}
                  </>
                ) : (
                  <p className="hint">
                    Du betalar med kort hos Stripe, och pengarna går direkt till Floda Forsfarare. Kvittot kommer till{" "}
                    {form.people[0]?.email.trim() || "din e-post"}.
                  </p>
                )}
                <div ref={errorsRef} tabIndex={-1} className="signup__errors" role="alert" hidden={errors.length === 0}>
                  {errors.length > 0 && (
                    <>
                      <p>{fixable ? "Det här behöver rättas innan anmälan kan skickas:" : "Anmälan gick inte igenom:"}</p>
                      <ul>
                        {errors.map((e, i) => (
                          <li key={`${i} ${e}`}>{e}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
                <button type="submit" className="button signup__pay">
                  {submitting ? "Skickar…" : offer.manual ? `Skicka anmälan, ${kr(total)}` : `Till betalning, ${kr(total)}`}
                </button>
              </>,
            )}
          </ol>
        </fieldset>
      </form>
    </div>
  );
}

function Field({ label, hint, children }: { readonly label: string; readonly hint?: string; readonly children: ReactNode }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

function Check({
  checked,
  onChange,
  hint,
  children,
}: {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly hint?: string;
  readonly children: ReactNode;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {children}
        {hint && <span className="hint">{hint}</span>}
      </span>
    </label>
  );
}
