/**
 * A stand-in for fff-api, for `next dev` without an API only.
 * The figures are example data, the same as fff-api's dev server, not the club's real prices, and the
 * form says so while it runs on them. Never loaded in production: the form imports this module
 * only when no API is configured, and a production build without one shows no form at all.
 *
 * It takes payment the way NEXT_PUBLIC_SIGNUP says: "manual" as fff-api's dev server does by
 * default, or "card", where a signup goes straight to the thanks page Stripe would send a paid
 * checkout back to. No payment page is shown and nothing is paid.
 */
import type { Draft, MemberApi, Offer, Quote, SignupResult } from "./member-api.ts";

type Band = "adult" | "junior" | "pensioner";

/** `ages`: who may choose the plan, by the age turned during the season, as in fff-api's src/club.ts. */
const PLANS: readonly { code: string; name: string; priceKr: number; household: boolean; band: Band; ages?: { min?: number; max?: number } }[] = [
  { code: "senior", name: "Vuxen", priceKr: 450, household: false, band: "adult" },
  { code: "junior", name: "Junior", priceKr: 300, household: false, band: "junior", ages: { max: 19 } },
  { code: "pensionar", name: "Pensionär", priceKr: 300, household: false, band: "pensioner", ages: { min: 65 } },
  { code: "familj", name: "Familj", priceKr: 600, household: true, band: "adult" },
];

/** The adult gym price for the whole season, whenever you join. */
const ADULT_GYM_KR = 800;
/** Juniors pay half; pensioners pay as adults (the board, 2026-12-02), as in fff-api. */
const JUNIOR_DISCOUNT_PCT = 50;

const BAND_LABEL = { under12: "under 12", junior: "junior", adult: "vuxen", pensioner: "pensionär" } as const;

/** Where Stripe sends a paid checkout back to (fff-api's src/club.ts, thanksPath). */
const THANKS_PATH = "/foreningen/bli-medlem-i-floda-forsfarare/klart/";

export function mockMemberApi(now: Date = new Date(), payment: "manual" | "card" = "manual"): MemberApi {
  // The next season is on sale from 1 December, as in fff-api.
  const season = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const gymKr = { adult: ADULT_GYM_KR, junior: Math.round(ADULT_GYM_KR * (1 - JUNIOR_DISCOUNT_PCT / 100)), pensioner: ADULT_GYM_KR };

  // Paying later is on offer from 1 December to 28 January, as in fff-api.
  const manual = { swish: "123 001 91 90", bankgiro: "344-4718", payLaterBy: now.getMonth() === 11 ? `${season}-01-28` : now.getMonth() === 0 && now.getDate() <= 28 ? `${season}-01-28` : null };

  const offer: Offer = {
    club: "Floda Forsfarare",
    season,
    open: true,
    plans: PLANS.map(({ code, name, priceKr, household, ages }) => ({
      code,
      name,
      priceKr,
      household,
      bornFrom: ages?.max === undefined ? null : season - ages.max,
      bornUntil: ages?.min === undefined ? null : season - ages.min,
    })),
    gymKr,
    stadgarUrl: null,
    manual: payment === "manual" ? manual : null,
    privacyUrl: "https://www.flodaforsfarare.se/integritet/",
  };

  const quote = (draft: Draft): Quote => {
    const plan = PLANS.find((p) => p.code === draft.planCode);
    if (!plan) throw new Error("Okänd medlemskapstyp.");
    const lines = [{ label: `Medlemskap ${plan.name} (säsong ${season})`, amountKr: plan.priceKr }];
    for (const p of draft.people) {
      if (!p.gym) continue;
      // Age wins for children; adults take the plan's band. Same rule as fff-api's gymBand.
      const age = p.birthYear > 0 ? season - p.birthYear : Number.POSITIVE_INFINITY;
      const band = age < 12 ? "under12" : age < 20 ? "junior" : plan.band;
      const amountKr = band === "under12" ? 0 : gymKr[band];
      lines.push({ label: `Gymaccess ${p.firstName} ${p.lastName} (${BAND_LABEL[band]})`.replace(/\s+/g, " "), amountKr });
    }
    for (const p of draft.people) {
      if (p.tavlingslicens) lines.push({ label: `Tävlingslicens ${p.firstName} ${p.lastName}`.trim(), amountKr: 0 });
    }
    return { lines, totalKr: lines.reduce((sum, line) => sum + line.amountKr, 0) };
  };

  const pause = <T,>(value: T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value), 250));

  return {
    offer: () => pause(offer),
    quote: async (draft) => pause(quote(draft)),
    // Nothing is sent in test mode: the form shows its last page with a made-up reference, or by
    // card goes to the thanks page as if the payment had gone through.
    signup: (request) =>
      pause<SignupResult>(
        payment === "card"
          ? { ok: true, kind: "checkout", checkoutUrl: THANKS_PATH }
          : { ok: true, kind: "manual", reference: "FFF-TEST00", totalKr: quote(request).totalKr, swish: manual.swish, bankgiro: manual.bankgiro, payLaterBy: request.payLater ? manual.payLaterBy : null },
      ),
  };
}
