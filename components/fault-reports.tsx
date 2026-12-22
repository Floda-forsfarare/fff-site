"use client";

import { type FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  MAX_DESCRIPTION,
  MAX_NAME,
  MAX_PHOTOS,
  MAX_WHAT,
  dayInWords,
  demoReportsApi,
  httpReportsApi,
  reportForm,
  type FaultReport,
  type ReportsApi,
  type ReportsSetup,
} from "@/lib/reports-api";

/**
 * The clubhouse's form for a fault report and its list of noted ones (lib/reports-api.ts). Two
 * components, one per section of the page; the form tells the list it sent something with this
 * event, and the list fetches itself again.
 */
const SENT = "fault-report-sent";

type Setup = Exclude<ReportsSetup, { readonly mode: "closed" }>;

const apiOf = (setup: Setup): ReportsApi => (setup.mode === "open" ? httpReportsApi(setup.api) : demoReportsApi());

/** False while the page is prerendered and hydrated, true after: what needs script is drawn only then. */
const noSubscription = () => () => {};
const useHydrated = (): boolean =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

type Load = { readonly state: "loading" } | { readonly state: "failed" } | { readonly state: "ready"; readonly reports: readonly FaultReport[] };

export function FaultReportList({ setup }: { readonly setup: Setup }) {
  const api = useMemo(() => apiOf(setup), [setup]);
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let live = true;
    const fetchList = () =>
      api.list().then(
        (reports) => live && setLoad({ state: "ready", reports }),
        // A list already shown stays: only the first fetch failing says so.
        () => live && setLoad((current) => (current.state === "ready" ? current : { state: "failed" })),
      );
    void fetchList();
    window.addEventListener(SENT, fetchList);
    return () => {
      live = false;
      window.removeEventListener(SENT, fetchList);
    };
  }, [api]);

  // Also what the prerendered page shows.
  if (load.state === "loading") return <p className="signup__note">Hämtar noterade felanmälningar…</p>;
  if (load.state === "failed") {
    return (
      <p className="signup__note" role="alert">
        Listan kunde inte hämtas just nu. Försök igen om en stund.
      </p>
    );
  }
  return (
    <>
      {setup.mode === "demo" && <p className="signup__note">Testläge: anmälningarna här är exempel.</p>}
      {load.reports.length === 0 ? (
        <p>Inga noterade felanmälningar just nu.</p>
      ) : (
        <ul className="fault-reports">
          {load.reports.map((report, i) => (
            // A reference can be in the sheet twice (a row written again, or copied by hand).
            <li key={`${report.reference}-${i}`} className="fault-report">
              <div className="fault-report__head">
                <h3 className="fault-report__what">{report.what}</h3>
                <span className="fault-report__status">{report.status}</span>
              </div>
              {report.description && <p className="fault-report__description">{report.description}</p>}
              {report.reportedOn && <p className="hint">Anmäld {dayInWords(report.reportedOn)}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ---------- The form ----------

/** A photo just chosen, as a thumbnail: one the browser cannot show (HEIC on a computer, say) as its name. */
function Thumbnail({ file }: { readonly file: File }) {
  const image = useRef<HTMLImageElement>(null);
  const [unreadable, setUnreadable] = useState(false);
  // The address is the browser's own for the file, made and let go with the thumbnail.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  if (unreadable) return <span className="photo-picker__name">{file.name}</span>;
  // A blob: address of a photo on the phone: next/image has nothing to fetch or make smaller.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={image} alt="" onError={() => setUnreadable(true)} />;
}

/**
 * The photos: a wide field to tap, from the camera or the phone's pictures, or to drop photos on from
 * a computer, and what was chosen as thumbnails, each with a way to take it off. More are added to
 * those already chosen; the field gives way once there are MAX_PHOTOS, and sending says if there are
 * more than that. While a report is being sent nothing is added: it would not go with it.
 */
function PhotoPicker({ photos, setPhotos, disabled }: { readonly photos: readonly File[]; readonly setPhotos: (photos: readonly File[]) => void; readonly disabled: boolean }) {
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // A button taken off, or the field gone at MAX_PHOTOS, would leave a keyboard's focus nowhere.
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    picker.current?.focus();
  }, [photos]);
  const add = (files: readonly File[]) => {
    if (disabled || files.length === 0) return;
    // Only from the field itself: a drop while typing elsewhere leaves the focus where it is.
    refocus.current = photos.length + files.length >= MAX_PHOTOS && input.current !== null && document.activeElement === input.current;
    setPhotos([...photos, ...files]);
  };
  const remove = (i: number) => {
    refocus.current = true;
    setPhotos(photos.filter((_, j) => j !== i));
  };
  return (
    <div ref={picker} className="photo-picker" role="group" aria-label="Bilder" tabIndex={-1}>
      {photos.length > 0 && (
        <ul className="photo-picker__chosen">
          {photos.map((file, i) => (
            <li key={`${file.name}-${file.lastModified}-${i}`} className="photo-picker__photo">
              <Thumbnail file={file} />
              <button type="button" className="photo-picker__remove" aria-label={`Ta bort bild ${i + 1}, ${file.name}`} onClick={() => remove(i)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {photos.length < MAX_PHOTOS && (
        <label
          className={over ? "photo-picker__zone photo-picker__zone--over" : "photo-picker__zone"}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            // A drop is anything dragged in: only photos. The dialog is already steered by accept.
            add([...event.dataTransfer.files].filter((file) => file.type.startsWith("image/")));
          }}
        >
          <svg className="photo-picker__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h3l2-2.5h6L17 7h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          Lägg till bilder
          <input
            ref={input}
            className="photo-picker__input"
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              // Unfiltered: a photo the browser has no type for (HEIC, say) still goes, and shows its name.
              add([...(event.target.files ?? [])]);
              // Empty again, so the same photo can be chosen once more after it was taken off.
              event.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}

type Turnstile = {
  readonly render: (container: HTMLElement, options: Record<string, unknown>) => string;
  readonly reset: (widgetId: string) => void;
  readonly remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/**
 * Cloudflare Turnstile, loaded as soon as the form is drawn, when the page is hydrated (whether or
 * not a report is sent; the privacy page says so), and only on the page for fault reports: the
 * site's other pages load no script but their own (test/pages.test.ts).
 */
const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let turnstileLoading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  turnstileLoading ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement("script");
    script.src = TURNSTILE_SRC;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not start")));
    script.onerror = () => {
      // Tried again on the next draw of the form.
      turnstileLoading = null;
      reject(new Error("Turnstile did not load"));
    };
    document.head.append(script);
  });
  return turnstileLoading;
}

/** How long a report sent before the robot check is done waits for it, before it says so. */
const CHECK_WAIT_MS = 20_000;

/** A photo's longest side, once the form has made it smaller: plenty to see what is wrong. */
const MAX_SIDE = 2048;

/**
 * A photo as the form sends it: at most MAX_SIDE pixels on its longest side, as JPEG. That keeps a
 * phone's 10 MB photo well under the API's limit, and leaves out what the file says besides the
 * picture, such as where it was taken. A photo the browser cannot read goes as it is, that included,
 * and the API says whether it takes it.
 */
async function shrink(file: File): Promise<Blob> {
  try {
    // Upright as the camera says. An older browser that does not know the option throws, and is asked
    // again without it: a photo on its side beats one sent whole with where it was taken.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    // JPEG has no transparency: what was see-through in a PNG becomes white, not black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))) ?? file;
  } catch {
    return file;
  }
}

/**
 * The form: one line on what needs doing is all it asks for (Erik, 2026-12-18: reporting must be
 * easy, from a phone that has just read the QR code in the clubhouse). Photos may come with it; a
 * description, a name and an email wait behind "Vill du berätta mer?", and the board asks for the
 * rest afterwards if it needs to. The reporter also chooses whether the list shows it: it does unless
 * they say no, since the list is there to stop the same thing being reported twice.
 */
export function FaultReportForm({ setup, contactEmail }: { readonly setup: Setup; readonly contactEmail: string }) {
  const api = useMemo(() => apiOf(setup), [setup]);
  const hydrated = useHydrated();
  const [what, setWhat] = useState("");
  const [description, setDescription] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [photos, setPhotos] = useState<readonly File[]>([]);
  const [listed, setListed] = useState(true);
  const [captchaFailed, setCaptchaFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<readonly string[]>([]);
  /** The report just sent: the form gives way to a thank-you. */
  const [sent, setSent] = useState<{ readonly reference: string; readonly listed: boolean } | null>(null);
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  /** The robot check's token, once it has one, and the reports waiting for it. */
  const token = useRef<string | null>(null);
  const waiting = useRef<((value: string | null) => void)[]>([]);
  const errorsRef = useRef<HTMLDivElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  // The robot check, drawn into the form whenever the form is shown. In the invisible widget a
  // person never sees it: a report sent before it is done waits for it (submit, below).
  const siteKey = setup.mode === "open" ? setup.siteKey : null;
  const formShown = hydrated && sent === null;
  useEffect(() => {
    if (siteKey === null || !formShown) return;
    let cancelled = false;
    let id: string | null = null;
    const settle = (value: string | null) => {
      token.current = value;
      for (const wake of waiting.current.splice(0)) wake(value);
    };
    loadTurnstile().then(
      (turnstile) => {
        if (cancelled || !widget.current) return;
        id = turnstile.render(widget.current, {
          sitekey: siteKey,
          language: "sv",
          size: "flexible",
          // A widget in managed mode shows itself only when Cloudflare needs a click.
          appearance: "interaction-only",
          // The form sends the token itself (submit, below), so no hidden field of Turnstile's own.
          "response-field": false,
          callback: (value: string) => {
            setCaptchaFailed(false);
            settle(value);
          },
          // Turnstile fetches a new token by itself; until then there is none to send.
          "expired-callback": () => (token.current = null),
          "error-callback": () => {
            setCaptchaFailed(true);
            settle(null);
          },
        });
        widgetId.current = id;
      },
      () => {
        if (cancelled) return;
        setCaptchaFailed(true);
        settle(null);
      },
    );
    return () => {
      cancelled = true;
      if (id !== null) window.turnstile?.remove(id);
      widgetId.current = null;
      settle(null);
    };
  }, [siteKey, formShown]);

  useEffect(() => {
    if (errors.length > 0) errorsRef.current?.focus();
  }, [errors]);
  useEffect(() => {
    if (sent !== null) sentRef.current?.focus();
  }, [sent]);

  // Also what the prerendered page shows, and what it shows without script.
  if (!hydrated) {
    return (
      <p className="signup__note">
        Formuläret för felanmälan visas här. Visas det inte kan du mejla <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
      </p>
    );
  }

  if (sent !== null) {
    return (
      <div ref={sentRef} tabIndex={-1} className="signup__received" role="status">
        <h3>Tack! Anmälan är skickad.</h3>
        <p>
          {sent.listed ? "Styrelsen har fått den, och sätter status i listan nedan när något händer." : "Styrelsen har fått den. Den visas inte i listan på sidan."} Den har referensen{" "}
          <span className="amount">{sent.reference}</span>.
        </p>
        {setup.mode === "demo" && <p className="hint">Testläge: ingenting skickades.</p>}
        <p>
          <button type="button" className="text-button" onClick={() => setSent(null)}>
            Anmäl något mer
          </button>
        </p>
      </div>
    );
  }

  /** The token, now or once the check is done; null if it fails or takes too long. */
  const passedCheck = (): Promise<string | null> =>
    token.current !== null
      ? Promise.resolve(token.current)
      : new Promise((resolve) => {
          const wake = (value: string | null) => {
            clearTimeout(timer);
            resolve(value);
          };
          const timer = setTimeout(() => {
            waiting.current = waiting.current.filter((w) => w !== wake);
            resolve(null);
          }, CHECK_WAIT_MS);
          waiting.current.push(wake);
        });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const problems = [
      ...(what.trim() ? [] : ["Skriv vad som behöver åtgärdas."]),
      ...(photos.length > MAX_PHOTOS ? [`Välj högst ${MAX_PHOTOS} bilder.`] : []),
    ];
    if (problems.length > 0) return setErrors(problems);
    setSending(true);
    setErrors([]);
    const passed = siteKey === null || captchaFailed ? null : await passedCheck();
    if (siteKey !== null && passed === null) {
      setSending(false);
      return setErrors([`Robotkontrollen blev inte klar. Försök igen om en stund, eller mejla ${contactEmail}.`]);
    }
    const data = reportForm({ what, description, name, email, listed }, passed);
    for (const [i, file] of photos.entries()) {
      const photo = await shrink(file);
      data.append("photos", photo, photo === file ? file.name : `bild-${i + 1}.jpg`);
    }
    const result = await api.send(data);
    setSending(false);
    // A token passes once: whatever the answer, the next try needs a new one.
    if (widgetId.current !== null) {
      token.current = null;
      window.turnstile?.reset(widgetId.current);
    }
    if (!result.ok) return setErrors(result.errors);
    setWhat("");
    setDescription("");
    setName("");
    setEmail("");
    setPhotos([]);
    setListed(true);
    setSent({ reference: result.reference, listed });
    window.dispatchEvent(new Event(SENT));
  }

  return (
    <>
      {setup.mode === "demo" && <p className="signup__note">Testläge: formuläret skickar ingenting.</p>}
      <form className="report-form" method="post" noValidate onSubmit={submit}>
        <fieldset className="signup__all" disabled={sending}>
          <div className="report-form__fields">
            <label className="field">
              <span className="field__label">Vad behöver åtgärdas?</span>
              <input className="input" value={what} maxLength={MAX_WHAT} required onChange={(e) => setWhat(e.target.value)} />
              <span className="hint">Beskriv det som är trasigt eller behöver tittas på.</span>
            </label>
            <PhotoPicker photos={photos} setPhotos={setPhotos} disabled={sending} />
            <details className="report-form__more">
              <summary>Vill du berätta mer?</summary>
              <div className="report-form__fields">
                <label className="field">
                  <span className="field__label">Beskrivning</span>
                  <textarea className="input" value={description} maxLength={MAX_DESCRIPTION} rows={4} onChange={(e) => setDescription(e.target.value)} />
                  <span className="hint">Skriv inga namn eller andra personuppgifter här.</span>
                </label>
                <div className="fields">
                  <label className="field">
                    <span className="field__label">Ditt namn</span>
                    <input className="input" value={name} maxLength={MAX_NAME} autoComplete="name" onChange={(e) => setName(e.target.value)} />
                  </label>
                  <label className="field">
                    <span className="field__label">Din e-post</span>
                    <input className="input" type="email" value={email} maxLength={254} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
                  </label>
                </div>
                <p className="hint">Namn och e-post ser bara styrelsen, om den behöver fråga dig något. De visas aldrig på sidan.</p>
              </div>
            </details>
            <label className="check">
              <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} />
              <span>Visa anmälan i listan på sidan</span>
            </label>
          </div>
          {siteKey !== null && (
            <>
              <div ref={widget} className="report-form__captcha" />
              {captchaFailed && (
                <p className="signup__note" role="alert">
                  Robotkontrollen gick inte att köra. Ladda om sidan, eller mejla <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
                </p>
              )}
            </>
          )}
          {errors.length > 0 && (
            <div ref={errorsRef} tabIndex={-1} className="signup__errors" role="alert">
              <p>Anmälan gick inte igenom:</p>
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          <button type="submit" className="button report-form__send">
            {sending ? "Skickar…" : "Skicka"}
          </button>
        </fieldset>
      </form>
    </>
  );
}
