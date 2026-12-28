import { existsSync } from "node:fs";
import path from "node:path";
import { Fragment, type CSSProperties } from "react";
import Image, { getImageProps } from "next/image";
import NextLink from "next/link";
import { FaultReportForm, FaultReportList } from "@/components/fault-reports";
import { MemberForm } from "@/components/member-form";
import { signupFrom } from "@/lib/member-api";
import { qrPath } from "@/lib/qr";
import { reportsFromEnv } from "@/lib/reports-api";
import {
  CLUB_SLUG,
  JOIN_HREF,
  CONTACT_EMAIL,
  FEES,
  SIGNUP_IN_MINA_FORENINGAR,
  heroRoute,
  type Block,
  type Doc,
  type Inline,
  type Link,
  type Page,
  type Picture,
  type Section,
} from "@/content/site";

/** Internal paths go through next/link; mail, phone and other sites are plain anchors. */
function Anchor({ link, className }: { link: Link; className?: string }) {
  return link.href.startsWith("/") ? (
    <NextLink href={link.href} className={className}>
      {link.text}
    </NextLink>
  ) : (
    <a href={link.href} className={className}>
      {link.text}
    </a>
  );
}

function Text({ content }: { content: readonly Inline[] }) {
  return content.map((part, i) => (
    <Fragment key={i}>{typeof part === "string" ? part : <Anchor link={part} />}</Fragment>
  ));
}

const DOCUMENTS_DIR = path.join(process.cwd(), "public", "dokument");

const presentDocs = (docs: readonly Doc[]): Doc[] => docs.filter((doc) => existsSync(path.join(DOCUMENTS_DIR, doc.file)));

/** A section whose only content is documents that are not there yet would render as an empty heading. */
const isEmpty = (section: Section): boolean =>
  section.blocks.every((block) => block.kind === "documents" && presentDocs(block.docs).length === 0);

const hasJoin = (section: Section): boolean => section.blocks.some((block) => block.kind === "join");

/**
 * Lists only the PDFs that are actually in public/dokument/. The old site's PDFs were not
 * ported (it was compromised); originals are re-added from the club's Google Drive, and each
 * one appears here as soon as it is dropped into the folder. Pages are prerendered, so this
 * check runs at build time and the missing ones are named in the build log.
 */
function Documents({ docs }: { docs: readonly Doc[] }) {
  const present = presentDocs(docs);
  for (const doc of docs) {
    if (!present.includes(doc)) console.warn(`[documents] missing, not listed: public/dokument/${doc.file}`);
  }
  if (present.length === 0) return null;
  return (
    <ul className="documents">
      {present.map((doc) => (
        <li key={doc.file}>
          <a href={`/dokument/${encodeURIComponent(doc.file)}`}>{doc.title}</a>
          <span className="documents__type">PDF</span>
        </li>
      ))}
    </ul>
  );
}

/** A photograph of the club, pinned into the page like a snapshot in a trip journal. */
function Snapshot({ picture }: { picture: Picture }) {
  return (
    <figure className="snapshot">
      <div className="snapshot__frame">
        <Image src={picture.src} alt={picture.alt} sizes="(min-width: 48rem) 34rem, 90vw" placeholder="blur" />
      </div>
    </figure>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "paragraph":
      return (
        <p>
          <Text content={block.content} />
        </p>
      );
    case "subheading":
      return <h3>{block.text}</h3>;
    case "list":
      return (
        <ul className="list">
          {block.items.map((item, i) => (
            <li key={i}>
              <Text content={item} />
            </li>
          ))}
        </ul>
      );
    case "facts":
      return (
        <dl className="facts">
          {block.rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <Text content={value} />
              </dd>
            </div>
          ))}
        </dl>
      );
    case "documents":
      return <Documents docs={block.docs} />;
    case "links":
      return (
        <ul className="waypoints">
          {block.links.map((link) => (
            <li key={link.href}>
              <Anchor link={link} />
            </li>
          ))}
        </ul>
      );
    case "photo":
      return <Snapshot picture={block.picture} />;
    case "illustration":
      return (
        <div className="illustration">
          <Image src={block.picture.src} alt={block.picture.alt} sizes="(min-width: 48rem) 28rem, 85vw" />
        </div>
      );
    case "join":
      return (
        <div className="join">
          <Snapshot picture={block.picture} />
          <div className="join__body">
            <p>{block.text}</p>
            <NextLink className="button" href={JOIN_HREF}>
              Bli medlem
            </NextLink>
          </div>
        </div>
      );
    case "signup":
      return <Signup />;
    case "faultReports":
      return <FaultReports part={block.part} />;
    case "sign":
      return <Sign heading={block.heading} text={block.text} url={block.url} />;
  }
}

/**
 * The clubhouse's form for a fault report and its list of noted ones, the way NEXT_PUBLIC_REPORTS
 * says (lib/reports-api.ts, reportsFrom): closed, with a mail to the club instead; a demo that sends
 * nothing (previews); or open against fff-api. Checked as the page is built, so a wrong setting
 * stops the build rather than reach a visitor.
 */
function FaultReports({ part }: { part: "list" | "form" }) {
  const setup = reportsFromEnv(process.env);
  if (setup.mode === "closed") {
    return part === "list" ? (
      <p className="signup__note">Listan visas här när felanmälan på sidan har öppnat.</p>
    ) : (
      <p className="signup__note">
        Felanmälan på sidan öppnar snart. Till dess: mejla <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> vad som behöver åtgärdas.
      </p>
    );
  }
  return part === "list" ? <FaultReportList setup={setup} /> : <FaultReportForm setup={setup} contactEmail={CONTACT_EMAIL} />;
}

/**
 * A sign to print and put up, with a QR code to `url` drawn as the page is built (lib/qr.ts) and the
 * address written out for a phone that cannot read the code. Printed, the page is the sign alone
 * (globals.css).
 */
function Sign({ heading, text, url }: { heading: string; text: string; url: string }) {
  const qr = qrPath(url);
  return (
    <div className="sign">
      <p className="sign__heading">{heading}</p>
      <p className="sign__text">{text}</p>
      <svg className="sign__qr" viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" role="img" aria-label={`QR-kod till ${url}`}>
        <rect width={qr.size} height={qr.size} fill="#fff" />
        <path d={qr.d} fill="#000" />
      </svg>
      <p className="sign__url">{url.replace(/^https:\/\//, "").replace(/\/$/, "")}</p>
    </div>
  );
}

/**
 * The membership page's "Anmälan", the way NEXT_PUBLIC_SIGNUP says (lib/member-api.ts, signupFrom):
 * closed with the fees, the club's own form paid by hand or by card, or the fees and a button to
 * Mina föreningar. The settings are checked as the page is built, so a wrong one stops the build
 * rather than reach a visitor. The form needs script; everything else here is plain HTML.
 */
function Signup() {
  const signup = signupFrom(
    { signup: process.env.NEXT_PUBLIC_SIGNUP, memberApi: process.env.NEXT_PUBLIC_MEMBER_API, minaForeningar: process.env.NEXT_PUBLIC_MINA_FORENINGAR_URL },
    process.env.NODE_ENV === "production",
  );
  switch (signup.mode) {
    case "closed": {
      // The season on sale, as fff-api's seasonOnSale: from 1 December in Stockholm, the next one.
      // Fixed when the page is built: built before 1 December, it names the old season until the
      // next deploy.
      const [year = 0, month = 0] = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" }).split("-").map(Number);
      const season = month === 12 ? year + 1 : year;
      return (
        <div id="anmalan" className="signup">
          <p className="signup__note">
            {`Anmälan inför ${season} öppnar snart. Frågor? Mejla `}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
          {FEES.map((block, i) => (
            <BlockView key={i} block={block} />
          ))}
        </div>
      );
    }
    case "mina-foreningar":
      return (
        <div id="anmalan" className="signup">
          {SIGNUP_IN_MINA_FORENINGAR.map((block, i) => (
            <BlockView key={i} block={block} />
          ))}
          <p>
            <a className="button signup__elsewhere" href={signup.url}>
              Bli medlem
            </a>
          </p>
        </div>
      );
    case "manual":
    case "card":
      return <MemberForm apiBase={signup.api} payment={signup.mode} slug={CLUB_SLUG} contactEmail={CONTACT_EMAIL} />;
  }
}

function SectionBody({ section }: { section: Section }) {
  return (
    <>
      {section.title && <h2>{section.title}</h2>}
      {section.blocks.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </>
  );
}

/**
 * The start page opens on the valley with the club's route drawn along the river. The route
 * is decorative SVG laid over the image at the image's own aspect ratio, so its coordinates
 * stay on the river; the waypoints are ordinary links positioned in percent of the same box.
 * On narrow screens the route is hidden and the same links follow as a list.
 */
type Stop = { readonly text: string; readonly href: string; readonly x: number; readonly y: number; readonly side?: "left" | "right" };

/** A painted ring around the origin, about 13 in radius: its uneven edge, and the hole the painting shows through. */
const RING =
  "M12.1 -2.6Q13.4 -0.1 11.8 3.2Q10.3 6.5 8.9 8.3Q7.6 10.2 4.2 11.9Q0.7 13.7 -3.2 12.4Q-7.1 11.1 -9.4 8.8Q-11.7 6.5 -12.2 3.8Q-12.8 1.1 -12.7 -2.4Q-12.6 -6.0 -10.4 -8.5Q-8.1 -11.1 -4.7 -12.2Q-1.4 -13.4 2.3 -12.3Q5.9 -11.3 8.3 -8.2Q10.7 -5.1 12.1 -2.6ZM7.5 -2.7Q8.8 -0.9 8.1 1.2Q7.5 3.3 5.8 4.5Q4.1 5.8 1.4 6.2Q-1.4 6.5 -3.0 5.8Q-4.6 5.1 -5.7 3.5Q-6.8 1.8 -7.1 -0.1Q-7.4 -2.1 -6.1 -3.7Q-4.7 -5.3 -3.0 -6.4Q-1.3 -7.4 1.2 -7.7Q3.7 -7.9 5.0 -6.2Q6.3 -4.4 7.5 -2.7Z";

/**
 * One route over one painting, in that painting's pixels: the dashed line drawing itself along the
 * river, a painted ring per waypoint, and the paper tags that link into the site.
 */
function RouteLayer({
  variant,
  width,
  height,
  path,
  ring,
  stops,
}: {
  variant: "wide" | "narrow";
  width: number;
  height: number;
  path: string;
  /** Ring radius in the painting's pixels, so the rings come out the same size on screen. */
  ring: number;
  stops: readonly Stop[];
}) {
  const at = (x: number, y: number) => ({ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%` });
  const mask = `route-reveal-${variant}`;
  return (
    <>
      <svg className={`voyage__route voyage__route--${variant}`} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <defs>
          <mask id={mask} maskUnits="userSpaceOnUse">
            <path className="voyage__reveal" d={path} pathLength={1} />
            {/* The line stops at each ring instead of running through its hole. */}
            {stops.map((stop) => (
              <circle key={stop.href} cx={stop.x} cy={stop.y} r={ring} />
            ))}
          </mask>
        </defs>
        <g mask={`url(#${mask})`}>
          <path className="voyage__shadow" d={path} />
          <path className="voyage__path" d={path} />
        </g>
        {stops.map((stop, i) => (
          <g key={stop.href} transform={`translate(${stop.x} ${stop.y}) rotate(${i * 80}) scale(${ring / 13})`}>
            <g className="voyage__ring" style={{ animationDelay: `${0.9 + i * 0.45}s` }}>
              <path d={RING} fillRule="evenodd" />
            </g>
          </g>
        ))}
      </svg>
      <ul className={`voyage__tags voyage__tags--${variant}`}>
        {stops.map((stop, i) => (
          <li
            key={stop.href}
            className={stop.side && `voyage__tag--${stop.side}`}
            style={{ ...at(stop.x, stop.y), animationDelay: `${0.9 + i * 0.45}s` }}
          >
            <NextLink href={stop.href}>{stop.text}</NextLink>
          </li>
        ))}
      </ul>
    </>
  );
}

function Voyage({ page }: { page: Page }) {
  const wide = page.art.src;
  const narrow = heroRoute.phone.art.src;
  const common = { alt: page.art.alt, fill: true, loading: "eager", fetchPriority: "high" } as const;
  const narrowSizes = "(min-width: 30rem) 30rem, 100vw";
  const {
    props: { src: narrowSrc, srcSet: narrowOptimized },
  } = getImageProps({ ...common, src: narrow, sizes: narrowSizes });
  // An unoptimized export has no srcset, and a <source> without one is skipped: fall back to the file itself.
  const narrowSrcSet = narrowOptimized ?? narrowSrc;
  const {
    props: { alt, ...wideImage },
  } = getImageProps({ ...common, src: wide, sizes: "(min-width: 98rem) 98rem, 100vw" });
  return (
    <section className="voyage" aria-labelledby="voyage-title">
      {/* The ratios are custom properties, not an inline aspect-ratio, so the stylesheet picks one per screen. */}
      <div
        className="voyage__art"
        style={
          {
            "--art-ratio": `${wide.width} / ${wide.height}`,
            "--art-ratio-phone": `${narrow.width} / ${narrow.height}`,
          } as CSSProperties
        }
      >
        {/* One <picture>, so a phone downloads only the portrait painting and a wider screen only the landscape. */}
        <picture>
          <source media="(max-width: 48rem)" srcSet={narrowSrcSet} sizes={narrowSizes} />
          <img alt={alt} {...wideImage} />
        </picture>
        <RouteLayer variant="wide" width={wide.width} height={wide.height} path={heroRoute.path} ring={13} stops={heroRoute.waypoints} />
        <RouteLayer
          variant="narrow"
          width={narrow.width}
          height={narrow.height}
          path={heroRoute.phone.path}
          ring={22}
          stops={heroRoute.waypoints.map((stop) => ({ text: stop.text, href: stop.href, ...stop.phone }))}
        />
        <div className="voyage__title">
          <h1 id="voyage-title">{page.title}</h1>
          {page.intro && <p>{page.intro}</p>}
        </div>
      </div>
    </section>
  );
}

function StartView({ page }: { page: Page }) {
  const sections = page.sections.filter((section) => !isEmpty(section));
  return (
    <>
      <Voyage page={page} />
      {/* The stages are the start page's sequence along the route, hence an ordered list. */}
      <ol className="stages">
        {sections
          .filter((section) => !hasJoin(section))
          .map((section, i) => (
            <li key={i} className="stage">
              <SectionBody section={section} />
            </li>
          ))}
      </ol>
      {sections.filter(hasJoin).map((section, i) => (
        <section key={i} className="night">
          <div className="night__inner">
            <SectionBody section={section} />
          </div>
        </section>
      ))}
    </>
  );
}

function SubpageView({ page }: { page: Page }) {
  return (
    <>
      <header className="page-head">
        <div className="page-head__art">
          <Image
            src={page.art.src}
            alt={page.art.alt}
            fill
            sizes="100vw"
            placeholder="blur"
            loading="eager"
            fetchPriority="high"
          />
        </div>
        <div className="page-head__text">
          <h1>{page.title}</h1>
          {page.intro && <p className="page-head__intro">{page.intro}</p>}
        </div>
      </header>
      {page.sections
        .filter((section) => !isEmpty(section))
        .map((section, i) =>
          hasJoin(section) ? (
            <section key={i} className="night">
              <div className="night__inner">
                <SectionBody section={section} />
              </div>
            </section>
          ) : (
            <section key={i} className="chapter">
              <SectionBody section={section} />
            </section>
          ),
        )}
    </>
  );
}

export function PageView({ page }: { page: Page }) {
  return page.path.length === 0 ? <StartView page={page} /> : <SubpageView page={page} />;
}
