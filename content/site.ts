/**
 * All site content, as data. Ported from the old WordPress site on 2026-11-09 through a
 * quarantine: text was extracted as plain strings and photos were re-encoded, so no markup
 * from the compromised site reaches this file. Everything here is rendered as React text
 * (escaped); there is no HTML string anywhere.
 */
import type { StaticImageData } from "next/image";
import greenKayak from "@/images/forspaddlare-gron-kajak.jpg";
import lissforsToday from "@/images/lissfors-idag-bred.jpg";
import lissforsAerial from "@/images/lissfors-forr-flygbild.jpg";
import lissforsBridge from "@/images/lissfors-forr-stenbron.jpg";
import lissforsJoinery from "@/images/lissfors-forr-snickerifabriken.jpg";
import lissforsPond from "@/images/lissfors-forr-dammen.jpg";
import lissforsSawdust from "@/images/lissfors-forr-spanhogen.jpg";
import lissforsFlood from "@/images/lissfors-forr-hogt-vatten.jpg";
import lissforsSluices from "@/images/lissfors-forr-dammluckorna.jpg";
import lissforsRapids from "@/images/lissfors-forr-forsen.jpg";
import lissforsGathering from "@/images/lissfors-forr-bussar.jpg";
import bridge from "@/images/paddlare-under-stenbron.jpg";
import course from "@/images/forspaddlingskurs.jpg";
import beginners from "@/images/nyborjarkurs.jpg";
import youthTraining from "@/images/ungdomstraning.jpg";
import youthBeach from "@/images/ungdomstraning-stranden.jpg";
import slalomSplash from "@/images/kanotslalom-stank.jpg";
import slalomGates from "@/images/kanotslalom-portar.jpg";
import canoe from "@/images/kanadensare.jpg";
import canoeTrip from "@/images/kanadensare-tur.jpg";
import touring from "@/images/langfard-havskajaker.jpg";
import clubhouse from "@/images/klubbhuset.jpg";
import artHero from "@/images/art-hero.jpg";
import artHeroPhone from "@/images/art-hero-phone.jpg";
import artWorld from "@/images/art-world.jpg";
import artHyr from "@/images/art-hyr.jpg";
import artBridge from "@/images/art-bridge.jpg";
import artMedlem from "@/images/art-medlem.jpg";
import artBoende from "@/images/art-boende.jpg";
import artTavlingar from "@/images/art-tavlingar.jpg";
import leksandsSparbank from "@/images/sponsor-leksands-sparbank.svg";
import lfDalarnas from "@/images/sponsor-lf-dalarnas.svg";

/** The club's name in its membership API (fff-api), which takes the payments and hands out the gym keys. */
export const CLUB_SLUG = "floda-forsfarare";
/** Where a visitor is sent when the membership form cannot be shown. */
export const CONTACT_EMAIL = "info@flodaforsfarare.se";
/**
 * Every "Bli medlem" on the site leads to the top of the membership page, not to its form
 * (#anmalan), so the text above the form is read first.
 */
export const JOIN_HREF = "/foreningen/bli-medlem-i-floda-forsfarare/";
export const FACEBOOK_URL = "https://www.facebook.com/flodaforsfarare";
const CALENDAR_URL =
  "https://calendar.google.com/calendar/embed?src=v9bqtqhs9gvmv1kamfpa6aqp5k9r96hp%40import.calendar.google.com&ctz=Europe%2FStockholm";

export type Link = { readonly text: string; readonly href: string };
export type Inline = string | Link;
/** A photograph of the club (shown as a journal snapshot) or a watercolor illustration. */
export type Picture = { readonly src: StaticImageData; readonly alt: string };
/** A PDF in public/dokument/. Shown only once the file is actually there (see Documents). */
export type Doc = { readonly title: string; readonly file: string };

export type Block =
  | { readonly kind: "paragraph"; readonly content: readonly Inline[] }
  | { readonly kind: "subheading"; readonly text: string }
  | { readonly kind: "list"; readonly items: readonly (readonly Inline[])[] }
  | { readonly kind: "facts"; readonly rows: readonly (readonly [string, readonly Inline[]])[] }
  | { readonly kind: "documents"; readonly docs: readonly Doc[] }
  | { readonly kind: "links"; readonly links: readonly Link[] }
  | { readonly kind: "photo"; readonly picture: Picture; readonly caption: string }
  | { readonly kind: "illustration"; readonly picture: Picture }
  | { readonly kind: "join"; readonly text: string; readonly picture: Picture; readonly caption: string }
  /** The membership form (components/member-form.tsx). */
  | { readonly kind: "signup" };

export type Section = {
  readonly title?: string;
  readonly blocks: readonly Block[];
};

export type Page = {
  /** URL segments; [] is the start page. Kept identical to the old WordPress URLs. */
  readonly path: readonly string[];
  readonly title: string;
  readonly description: string;
  /** The picture the page opens on: a watercolor, or the photo of Lissfors today. */
  readonly art: Picture;
  readonly intro?: string;
  readonly sections: readonly Section[];
};

/**
 * The route drawn over the start page's watercolor, in that image's own pixel coordinates.
 * `path` follows the river; each waypoint is a ring on it that leads into the site.
 *
 * Phones get a portrait painting of the same valley (`phone.art`) with the route along its river,
 * in that image's pixels; there each waypoint's tag hangs beside its ring rather than above it.
 */
export type PhoneStop = { readonly x: number; readonly y: number; readonly side: "left" | "right" };
export type Waypoint = {
  readonly text: string;
  readonly href: string;
  readonly x: number;
  readonly y: number;
  readonly phone: PhoneStop;
};
export type Route = {
  readonly path: string;
  readonly waypoints: readonly Waypoint[];
  readonly phone: { readonly art: Picture; readonly path: string };
};

const p = (...content: Inline[]): Block => ({ kind: "paragraph", content });
const tel = (number: string): Link => ({
  text: number,
  href: `tel:+46${number.replace(/\D/g, "").replace(/^0/, "")}`,
});

const photos = {
  greenKayak: { src: greenKayak, alt: "Paddlare i grön forskajak och orange torrdräkt svänger i forsande vatten" },
  bridge: { src: bridge, alt: "Fyra paddlare i forskajaker under en gammal stenvalvsbro, med fors i förgrunden" },
  course: { src: course, alt: "Leende paddlare i grön kajak bland stenblock i forsen, en kurskamrat i blå kajak i förgrunden" },
  beginners: { src: beginners, alt: "Leende paddlare i gul hjälm och flytväst i en blå forskajak" },
  youthTraining: {
    src: youthTraining,
    alt: "Barn och ledare i färgglada forskajaker på en lugn älvsträcka med lövskog på andra stranden, FFF står på en av paddlarna",
  },
  youthBeach: {
    src: youthBeach,
    alt: "Barn i hjälm och flytväst sitter i färgglada forskajaker på en sandstrand och lyssnar på en ledare som står i vattnet, med en brygga till höger",
  },
  slalomSplash: {
    src: slalomSplash,
    alt: "Slalompaddlare i grön kajak och gulgrön paddeljacka tar sig mellan portstängerna i forsande vatten, omgiven av vattenstänk",
  },
  slalomGates: {
    src: slalomGates,
    alt: "Slalompaddlare i vit jacka och hjälm lutar sig bakåt i en grön kajak bredvid portstängerna i forsande vatten, med en paddlare till i bakgrunden",
  },
  canoe: { src: canoe, alt: "Två paddlare i flytväst i en röd kanadensare på blankt vatten under en molnig himmel" },
  canoeTrip: {
    src: canoeTrip,
    alt: "Kanadensare på rad längs ett smalt vattendrag mellan höga gräsbankar, sett bakifrån från den sista kanoten",
  },
  touring: {
    src: touring,
    alt: "Ett femtontal paddlare i havskajaker ligger sida vid sida på vattnet och håller upp paddlarna, med granskog på stranden bakom",
  },
  clubhouse: {
    src: clubhouse,
    alt: "Det röda klubbhuset med skylten Floda Forsfarare på gaveln och en trätrappa upp till dörren, med vattnet bakom kala björkar",
  },
} satisfies Record<string, Picture>;

// Lissfors: a drone photo of today, and old photos of the mills and the sawmill, lent by Lars Redhe
// in the village, who agreed to their being published here; the club's page thanks him.
const lissfors = {
  today: {
    src: lissforsToday,
    alt: "Drönarbild över Lissfors en sommardag: forsen med slalomportar, det röda klubbhuset med tält, kajaker på gräset vid stranden och en grupp paddlare i lugnvattnet",
  },
  aerial: {
    src: lissforsAerial,
    alt: "Svartvit flygbild över Lissfors: älven, stenvalvsbron, timmer i dammen, byggnaderna vid fallet, brädgården och en stor spånhög",
  },
  bridge: { src: lissforsBridge, alt: "Svartvitt foto av stenvalvsbron med två valv, med timmer i vattnet nedanför och hus bakom bron" },
  joinery: {
    src: lissforsJoinery,
    alt: "Svartvitt gruppfoto av ett trettiotal män och pojkar framför en byggnad med skylten Lissfors snickerifabrik, möbel- och byggnadstillverkning",
  },
  pond: { src: lissforsPond, alt: "Svartvitt foto av byggnaderna vid dammen som speglar sig i det stilla vattnet, med en hög spånhög till höger" },
  sawdust: { src: lissforsSawdust, alt: "Svartvitt foto av en grupp män i keps och hatt som står på en spånhög, en av dem med pipa" },
  flood: { src: lissforsFlood, alt: "Svartvitt foto av högt vatten vid Lissfors, med byggnader vid vattenbrynet och brädstaplar längs ett spår på stranden" },
  sluices: { src: lissforsSluices, alt: "Svartvitt foto av vatten som forsar över dammluckorna, med två hus och skog bakom" },
  rapids: {
    src: lissforsRapids,
    alt: "Svartvitt foto av högt vatten som forsar förbi en byggnad vid stranden, med brädhögar, en ränna och en fabriksskorsten bakom",
  },
  gathering: {
    src: lissforsGathering,
    alt: "Svartvitt foto av mycket folk, gamla bilar och två bussar på vägen vid dammen, med timmer i vattnet i förgrunden",
  },
} satisfies Record<string, Picture>;

// Watercolors generated for the site (Krea 2 in ComfyUI). Decorative, so they carry an alt text
// only where the picture says something the page text does not.
const art = {
  hero: {
    src: artHero,
    alt: "Akvarell av en älvdal med skogsklädda kullar, en fors och ett rött klubbhus med tält vid stranden",
  },
  world: {
    src: artWorld,
    alt: "Akvarell av klubbens värld i en cirkel: älven med fors, det röda klubbhuset med brygga och tält, och två paddlare",
  },
  hyr: { src: artHyr, alt: "" },
  // Painted from the club's own photo of the stone bridge (img2img), so it shows the real bridge.
  bridge: { src: artBridge, alt: "Akvarell av den gamla stenvalvsbron med tre paddlare under högra valvet" },
  medlem: {
    src: artMedlem,
    alt: "Akvarell av en glad grupp paddlare i olika åldrar i färgglada kajaker och en röd kanadensare nedanför forsen, med ett rött klubbhus på pålar vid stranden",
  },
  boende: { src: artBoende, alt: "Akvarell av det röda klubbhuset vid älven i blå skymning, med tält och brygga" },
  tavlingar: { src: artTavlingar, alt: "Akvarell av en slalombana med portar som hänger över forsen" },
} satisfies Record<string, Picture>;

/**
 * Start page route, in pixels of art.hero (1568 × 672). It starts in the still water in front,
 * runs up through the rapids and ends at the red clubhouse with the tents.
 */
export const heroRoute: Route = {
  path: "M 360 588 C 450 572 520 545 590 528 S 690 482 745 462 S 900 425 1020 412",
  // In pixels of the portrait painting (840 × 1256): from the still water at the bottom, past the
  // foot of the rapids, through them, and behind them to the clubhouse on the far bank.
  phone: {
    art: {
      src: artHeroPhone,
      alt: "Akvarell av en älvdal med skogsklädda kullar, en fors och ett rött klubbhus med tält vid stranden",
    },
    path: "M 380 940 C 470 925 570 860 600 800 C 630 740 560 690 520 650 C 480 610 455 570 430 540 C 405 510 385 485 365 470",
  },
  waypoints: [
    {
      text: "Bli medlem",
      href: "/foreningen/bli-medlem-i-floda-forsfarare/",
      x: 360,
      y: 588,
      phone: { x: 380, y: 940, side: "right" },
    },
    { text: "Hyr kajak", href: "/foreningen/hyr-kanot-och-kajak/", x: 590, y: 528, phone: { x: 600, y: 800, side: "left" } },
    { text: "Tävlingar", href: "/tavlingar/", x: 745, y: 462, phone: { x: 520, y: 650, side: "left" } },
    {
      text: "Bo vid Lissfors",
      href: "/foreningen/boka-boende-i-klubbhus-eller-talt/",
      x: 1020,
      y: 412,
      phone: { x: 365, y: 470, side: "right" },
    },
  ],
};

const annualMeeting2026: Section = {
  title: "Årsmöte 2026",
  blocks: [
    p("Den 5 mars 2026 har vi årsmöte i Klubbhuset, klockan 18.30–20.30."),
    { kind: "documents", docs: [{ title: "Kallelse årsmöte 5 mars 2026", file: "Inbjudan-Arsmote-Floda-FF-2026.pdf" }] },
    p(
      "Vid årsmötet väljer vi de som ska leda arbetet i klubben under året och styrelsen presenterar verksamhetsberättelse, verksamhetsplan, föreningens ekonomiska läge och en budget för året. Årsmötet brukar också erbjuda bra möjligheter till diskussion kring olika idéer om utveckling av föreningen och vår verksamhet.",
    ),
    p("Vi bjuder på matigt fika och ser fram emot att träffas! Varmt välkomna!"),
  ],
};

/**
 * What membership and the gym cost, on the membership page whenever the club's own form is not
 * there to say it (NEXT_PUBLIC_SIGNUP "closed" or "mina-foreningar"). The fees are fff-api's
 * (src/club.ts), which the form shows. Keeping Mina föreningar's prices, and the text below, in
 * step with what it does is by hand (docs/drift.md).
 */
export const FEES: readonly Block[] = [
  { kind: "subheading", text: "Avgifter" },
  {
    kind: "list",
    items: [
      ["Vuxen: 450 kr per år."],
      ["Junior, till och med det år du fyller 19: 300 kr per år."],
      ["Pensionär, från det år du fyller 65: 300 kr per år."],
      ["Familj, hela hushållet: 600 kr per år."],
    ],
  },
  p(
    "Gymmet kostar extra per person och följer inte med medlemskapet: 800 kr för vuxna och pensionärer och 400 kr för juniorer, för hela året till och med 31 december. Barn under 12 tränar gratis i vuxens sällskap.",
  ),
];

/**
 * The membership page's "Anmälan" while members sign up in Mina föreningar (NEXT_PUBLIC_SIGNUP
 * "mina-foreningar"); components/page-view.tsx puts the button to it below.
 */
export const SIGNUP_IN_MINA_FORENINGAR: readonly Block[] = [
  p("Du anmäler dig och betalar i Mina föreningar."),
  ...FEES,
  { kind: "subheading", text: "Så går det till" },
  {
    kind: "list",
    items: [
      ["Välj medlemskap i Mina föreningar och fyll i uppgifterna."],
      ["Betala i Mina föreningar."],
      ["Frågor? Mejla ", { text: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` }, "."],
    ],
  },
];

export const pages: readonly Page[] = [
  {
    path: [],
    title: "Floda Forsfarare",
    description:
      "Floda Forsfarare är en förening för paddling i Dala-Floda med omnejd, för alla åldrar: från lugnt tempo på slätvatten till tävling på elitnivå.",
    art: art.hero,
    intro: "Forspaddling i Dala-Floda sedan 1976.",
    sections: [
      {
        title: "Välkommen",
        blocks: [
          p(
            "Floda Forsfarare är en förening för paddling i Dala-Floda med omnejd. Vi bedriver verksamhet för alla åldrar oavsett om du vill paddla på lugnt vatten eller tävla på elitnivå.",
            " Gilla vår ",
            { text: "sida på Facebook", href: FACEBOOK_URL },
            ". Mycket av vår info förmedlas där.",
          ),
          // To replace with a video once Erik has the original file (self-hosted, no Facebook tracking).
          // The clip is the club's reel at https://www.facebook.com/reel/1433922385453375/
          { kind: "illustration", picture: art.world },
        ],
      },
      {
        ...annualMeeting2026,
        blocks: [
          ...annualMeeting2026.blocks,
          p(
            { text: "Klubbinfo", href: "/foreningen/klubbinfo/" },
            " har mer om styrelsens verksamhetsberättelse, verksamhetsplanen och förslagen till årsmötet.",
          ),
        ],
      },
      {
        title: "Bli medlem",
        blocks: [
          {
            kind: "join",
            text: "Gå med i en aktiv och inkluderande kajakklubb. Vi har träningar för alla åldrar och nivåer.",
            picture: photos.bridge,
            caption: "Micke guidar ner paddlare för Lissforsen",
          },
        ],
      },
    ],
  },
  {
    path: ["foreningen"],
    title: "Föreningen",
    description:
      "Om föreningen Floda Forsfarare och Lissfors: medlemskap, klubbinfo, uthyrning av kanot och kajak, boende i klubbhuset och platsens historia.",
    art: lissfors.today,
    intro: "Här finner ni info om föreningen.",
    sections: [
      {
        blocks: [
          {
            kind: "links",
            links: [
              { text: "Bli medlem i Floda Forsfarare", href: "/foreningen/bli-medlem-i-floda-forsfarare/" },
              { text: "Klubbinfo", href: "/foreningen/klubbinfo/" },
              { text: "Hyr kanot och kajak", href: "/foreningen/hyr-kanot-och-kajak/" },
              { text: "Boka boende i klubbhus eller tält", href: "/foreningen/boka-boende-i-klubbhus-eller-talt/" },
            ],
          },
        ],
      },
      {
        title: "Föreningen i dag",
        blocks: [
          p(
            "Floda Forsfarare är en förening för paddling i Dala-Floda med omnejd, för alla åldrar: från lugnt tempo på slätvatten till tävling på elitnivå. Sedan 1976 är Lissfors vårt hem.",
          ),
          p(
            "Forsen nedanför dammen är vår träningsplats: här tränar barn, ungdomar och vuxna, här går våra kurser, och här har SM i kanotslalom avgjorts.",
          ),
          { kind: "photo", picture: photos.youthBeach, caption: "" },
          { kind: "photo", picture: photos.youthTraining, caption: "Ungdomsträning på älven" },
          { kind: "photo", picture: photos.slalomSplash, caption: "" },
          { kind: "photo", picture: photos.slalomGates, caption: "" },
          p(
            "Vi paddlar också kanadensare och havskajak, och har en grupp för långfärd. Som medlem använder du klubbens utrustning gratis vid klubbens aktiviteter, och kanadensare och havskajaker går också att ",
            { text: "hyra", href: "/foreningen/hyr-kanot-och-kajak/" },
            ".",
          ),
          { kind: "photo", picture: photos.canoe, caption: "" },
          { kind: "photo", picture: photos.canoeTrip, caption: "" },
          { kind: "photo", picture: photos.touring, caption: "" },
          p(
            "I november 2026 utsåg forspaddlingskommittén Lissfors till nationell arena för forspaddling. Här finns en anläggning och lokaler för tränings- och lägerverksamhet: i klubbhuset finns sovplatser, kök, dusch och bastu, och man kan tälta vid upptaget. Här finns också ett fullt utrustat gym som i första hand används av lokala medlemmar.",
          ),
          { kind: "photo", picture: photos.clubhouse, caption: "" },
          p("Välkommen hit, för att paddla, träna eller bara se på forsen från stenbron."),
        ],
      },
      {
        title: "Historia",
        blocks: [
          { kind: "subheading", text: "Vattnets kraft sedan 1850-talet" },
          p(
            "Vid Lissfors har vattnets kraft använts för olika verksamheter sedan 1850-talet, från början för kvarnverksamhet. År 1900 byggdes stenvalvsbron till Hagön, och 1915 byggdes ett vattenkraftverk. Sannolikt byggdes också hålldammen vid den tiden. I direkt anslutning till kraftverket ligger en träbyggnad som tidigare var sågverk, hyvleri och snickeri.",
          ),
          { kind: "photo", picture: lissfors.aerial, caption: "Lissfors från luften förr i tiden" },
          { kind: "photo", picture: lissfors.bridge, caption: "Stenvalvsbron till Hagön, byggd år 1900" },
          { kind: "photo", picture: lissfors.joinery, caption: "Arbetare utanför Lissfors snickerifabrik, möbel- och byggnadstillverkning" },
          { kind: "photo", picture: lissfors.sluices, caption: "" },
          { kind: "subheading", text: "En kulturmiljö med höga värden" },
          p(
            "I ett samrådsyttrande om kulturlämningar från 2001 beskrivs platsen så här: ”Sammantaget bär miljön en prägel av det tidiga 1900-talets småskaliga industrialism.” I Dalarnas museums inventering ”Kulturmiljöer i Gagnefs kommun” är miljön klassad som en kulturmiljö med höga värden.",
          ),
          { kind: "photo", picture: lissfors.pond, caption: "Byggnaderna vid dammen" },
          { kind: "photo", picture: lissfors.sawdust, caption: "Arbetare" },
          { kind: "photo", picture: lissfors.flood, caption: "Högt vatten vid Lissfors" },
          { kind: "photo", picture: lissfors.rapids, caption: "" },
          { kind: "photo", picture: lissfors.gathering, caption: "" },
          p("Tack till Lars Redhe för de gamla bilderna från Lissfors."),
        ],
      },
    ],
  },
  {
    path: ["foreningen", "klubbinfo"],
    title: "Klubbinfo",
    description: "Årsmöte, årsmöteshandlingar och fakta om Floda FF Kanot: adress, kontakt, bankgiro och Swish.",
    art: art.bridge,
    sections: [
      annualMeeting2026,
      {
        title: "Årsmötes\u00ADhandlingar", // soft hyphen: one word is wider than a phone at heading size
        blocks: [
          {
            kind: "documents",
            docs: [
              { title: "Styrelsens verksamhetsberättelse 2022", file: "Styrelsens-Versamhetsberattelse-FFF-for-2022.pdf" },
              { title: "Förslag till årsmötet 16 mars 2023: reviderade stadgar", file: "Styrelsens-forslag-rev-stadgar-2023.pdf" },
              { title: "Verksamhetsplan 2023", file: "Verksamhetsplan_2023.pdf" },
            ],
          },
        ],
      },
      {
        title: "Floda FF Kanot",
        blocks: [
          {
            kind: "facts",
            rows: [
              ["Bildad", ["1976"]],
              ["Föreningsnummer", ["12295-24"]],
              ["Organisationsnummer", ["882601-1572"]],
              ["Postadress", ["Lissforsvägen 16, 786 95 Dala-Floda"]],
              ["Fakturaadress", ["Lissforsvägen 16, 786 95 Dala-Floda"]],
              ["Telefon", [tel("070-610 00 15")]],
              ["E-post", [{ text: "info@flodaforsfarare.se", href: "mailto:info@flodaforsfarare.se" }]],
              ["Bankgiro", ["344-4718"]],
              ["Swish", ["123 001 91 90"]],
            ],
          },
        ],
      },
    ],
  },
  {
    path: ["foreningen", "bli-medlem-i-floda-forsfarare"],
    title: "Bli medlem i Floda Forsfarare",
    description: "Bli medlem i Floda Forsfarare, en aktiv och inkluderande kajakklubb i Dala-Floda med träningar för alla åldrar och nivåer.",
    art: art.medlem,
    intro:
      "Gå med i en aktiv och inkluderande kajakklubb. Vi har träningar för alla åldrar och nivåer, på älven och i klubbens eget gym i Lissfors. Gymmet är öppet varje dag 06.00–22.00: du kommer in i klubbhuset med mobilen och i gymmet med en kod, bokar pass på högst en och en halv timme och kan få kvitto för friskvårdsbidrag. Är du ny på styrketräning får du en gratis introduktion.",
    sections: [
      {
        title: "Anmälan",
        blocks: [{ kind: "signup" }],
      },
      {
        title: "Detta ingår",
        blocks: [
          { kind: "list", items: [["Möjlighet att få en tävlingslicens."]] },
          { kind: "photo", picture: photos.course, caption: "" },
        ],
      },
      {
        title: "Barn i gymmet",
        blocks: [p("Barn under 12 år får inte vara i gymmet på egen hand utan måste vara i vuxens sällskap.")],
      },
    ],
  },
  {
    path: ["foreningen", "bli-medlem-i-floda-forsfarare", "klart"],
    title: "Välkommen till Floda Forsfarare",
    description: "Tack för din anmälan till Floda Forsfarare.",
    art: art.medlem,
    intro: "Tack för din anmälan! Så snart betalningen är registrerad är du medlem.",
    sections: [
      {
        title: "Det här händer nu",
        blocks: [
          {
            kind: "list",
            items: [
              ["Ett kvitto kommer till e-postadressen du angav."],
              [
                "Nyckeln till klubbhuset kommer i appen Parakey. Är du ny i Parakey får du först en inbjudan från Parakey till din e-post.",
              ],
              ["Har du valt gym: koden till gymmets kodlås och löpande information kommer i gymmets Messenger-grupp."],
              ["Gymmet är öppet varje dag 06.00–22.00. Pass bokas på högst en och en halv timme."],
              ["Frågor? Mejla ", { text: "info@flodaforsfarare.se", href: "mailto:info@flodaforsfarare.se" }, "."],
            ],
          },
          {
            kind: "links",
            links: [
              { text: "Till startsidan", href: "/" },
              { text: "Kalendern", href: "/kalender-floda-ff/" },
            ],
          },
        ],
      },
    ],
  },
  {
    path: ["foreningen", "hyr-kanot-och-kajak"],
    title: "Hyr kanot och kajak",
    description: "Medlemmar i Floda FF lånar klubbens utrustning gratis vid klubbaktiviteter och hyr kanot och kajak för egna utflykter.",
    art: art.hyr,
    sections: [
      {
        title: "Låna och hyra",
        blocks: [
          p(
            "Som medlem i Floda FF använder du klubbens utrustning gratis vid klubbens aktiviteter oavsett var de genomförs. Om du tävlar för klubben får du också använda klubbens utrustning vid själva tävlingen utan kostnad. Om du vill paddla i Lissfors eller på älven kring Lissfors lånar du också utrustning gratis. Vill du däremot ta med dig utrustning för att göra utflykter till andra platser så tar klubben ut hyra för hela paket enligt nedan. OBS att detta endast gäller för medlemmar och att all paddling sker på egen risk. Floda FF hyr inte ut till ickemedlemmar.",
          ),
          { kind: "photo", picture: photos.beginners, caption: "" },
        ],
      },
      {
        title: "Forspaddlings\u00ADutrustning", // soft hyphen, as above
        blocks: [
          p("Boka forspaddlingsutrustning med Erik Zadik Rehn, ", tel("070-610 00 15"), "."),
          {
            kind: "list",
            items: [
              ["Forskajak i plast, inkl. paddel, flytväst, hjälm och kapell: 200 kr/dygn."],
              ["Kanotslalom- och störtloppskajak, inkl. paddel, hjälm och kapell: 200 kr/dygn."],
            ],
          },
          p("OBS! Om du hyr forskajaker för att paddla fors krävs att du, eller ditt sällskap, har kunskaper nog att hantera paddlingen säkert."),
        ],
      },
      {
        title: "Kanadensare och havskajak",
        blocks: [
          p("Du bokar kanadensare och havskajaker genom att höra av dig till Jens Sarlin, ", tel("070-695 81 83"), "."),
          {
            kind: "list",
            items: [
              ["Kanadensare, inkl. paddel och flytväst: 200 kr/dygn."],
              ["Havskajak Prijon Skegyak, inkl. paddel, flytväst och kapell: 200 kr/dygn."],
            ],
          },
          p("Ungdomar under 18 år betalar halva priset."),
        ],
      },
      {
        title: "Skadad utrustning",
        blocks: [
          p("Skadad eller bortappad utrustning ersätts av den som hyr så att utrustningen återställs i befintligt skick. Betala enkelt med Swish till 123 001 91 90."),
        ],
      },
    ],
  },
  {
    path: ["foreningen", "boka-boende-i-klubbhus-eller-talt"],
    title: "Boka boende i klubbhus eller tält",
    description: "Bo i Floda Forsfarares klubbhus vid Lissfors eller tälta vid upptaget. Priser, bokning och avbokningsregler.",
    art: art.boende,
    sections: [
      {
        title: "Boende vid Lissfors",
        blocks: [
          p(
            "I klubbhuset vid Lissfors finns ett sovrum med 10 sängplatser, kök, dusch och bastu. Om ni bokar minst två veckor i förväg finns det dessutom möjlighet att nyttja vår stora sal där det finns 10 sängar till och gott om golvyta för den som har med eget liggunderlag. Kostnaden för boende är:",
          ),
          {
            kind: "list",
            items: [["0–7 år bor gratis i förälders sällskap."], ["8–18 år: 150 kr/dygn."], ["19 år och äldre: 250 kr/dygn."]],
          },
        ],
      },
      {
        title: "Tälta och boka",
        blocks: [
          p(
            "Det finns möjlighet att tälta mellan klubbhuset och bryggan vid upptaget. Kostnad för tält är samma som för att bo i klubbhuset, då har man tillgång till klubbhuset på samma villkor som de som bor inne i klubbhuset. För att kontrollera tillgänglighet och boka övernattning, kontakta Anna Zetterqvist på Kajaktiv på ",
            tel("0241-223 61"),
            " eller ",
            { text: "info@kajaktiv.se", href: "mailto:info@kajaktiv.se" },
            ".",
          ),
        ],
      },
      {
        title: "Städning och avbokning",
        blocks: [
          p("Klubbhuset ska städas enligt instruktion i bokningsbekräftelsen. Bristfällig städning debiteras med 1 500 kr."),
          p(
            "Under säsongen är det många som vill bo i klubbhuset och det är därför viktigt att vi får in avbokningar i god tid så att vi kan meddela de som eventuellt står på kö.",
          ),
          {
            kind: "list",
            items: [
              ["Avbokning måste ske minst en vecka i förväg, annars debiterar vi full avgift, dvs. 200 kr/natt gånger antal bokade platser."],
              ["Betalning ska ske innan ankomst till bankgiro 344-4718 eller med Swish 123 001 91 90."],
              ["Det kan vara andra inbokade samtidigt som ni får samsas med."],
              ["Ta med lakan eller sovsäck. Underlakan ska alltid användas."],
              ["Nyckel: klubbhuset har kodlås. Koden får ni när ni bokar."],
              ["Om du kommer sent på kvällen, tänk på att det kan ligga andra och sova i klubbhuset."],
            ],
          },
        ],
      },
      {
        title: "Utrustning och uppdrag",
        blocks: [
          p(
            "Medlemmar använder klubbens utrustning (kajak, paddel, våtdräkt, flytväst, kapell, hjälm) gratis i Lissfors på egen hand och även i andra forsar om man deltar i klubbens organiserade aktiviteter. Medlemmar i Floda Forsfarare som är i Lissfors för att utföra sina förtroendeuppdrag eller för att exempelvis leda träningsläger i Floda Forsfarares regi har möjlighet att bo i klubbhuset eller tälta utan kostnad. Detta gäller dock bara under förutsättning att uppdraget är avstämt med styrelsen.",
          ),
        ],
      },
    ],
  },
  {
    path: ["tavlingar"],
    title: "Tävlingar",
    description: "Resultat från SM i kanotslalom, störtlopp och kajakcross i Dala-Floda.",
    art: art.tavlingar,
    sections: [
      {
        title: "Resultat SM 2024",
        blocks: [
          {
            kind: "documents",
            docs: [
              { title: "Resultat kanotslalom SM 2024", file: "Resultat-Kanotslalom-SM-2024.pdf" },
              { title: "Resultat kanot störtlopp SM 2024", file: "Resultat-Kanot-Stortlopp-SM-2024.pdf" },
              { title: "Resultat kajakcross SM 2024", file: "Resultat-Kajakcross-SM-2024.pdf" },
            ],
          },
          p("Tidigare års tävlingar finns i ", { text: "arkivet", href: "/arkiv/" }, "."),
          { kind: "photo", picture: photos.greenKayak, caption: "" },
        ],
      },
    ],
  },
  {
    path: ["medlemsbrev"],
    title: "Medlemsbrev",
    description: "Medlemsbrev från Floda Forsfarare.",
    art: art.world,
    sections: [
      {
        blocks: [
          {
            kind: "documents",
            docs: [
              { title: "Medlemsbrev 2025", file: "Medlemsbrev_FFF_2025.pdf" },
              { title: "Medlemsbrev 2023", file: "Medlemsbrev_2023.pdf" },
            ],
          },
          p("Nästa medlemsbrev laddas upp här. "),
        ],
      },
    ],
  },
  {
    path: ["kalender-floda-ff"],
    title: "Kalender",
    description: "Floda Forsfarares kalender med planerade klubbaktiviteter.",
    art: art.hero,
    intro: "Här ser du klubbens planerade aktiviteter.",
    sections: [
      {
        blocks: [
          { kind: "links", links: [{ text: "Öppna klubbens kalender", href: CALENDAR_URL }] },
          p("Kalendern öppnas i Google Kalender."),
        ],
      },
    ],
  },
  {
    path: ["arkiv"],
    title: "Arkiv",
    description: "Stadgar och information och resultat från tidigare SM i Dala-Floda.",
    art: art.bridge,
    intro: "I arkivet hittar du stadgar och information från tidigare tävlingar.",
    sections: [
      {
        title: "Stadgar",
        blocks: [{ kind: "documents", docs: [{ title: "Stadgar Floda FF", file: "stadgar_floda_ff_20230316.pdf" }] }],
      },
      {
        title: "SM 2022",
        blocks: [
          p("Välkomna till Dala-Floda för tävlingar i kanotslalom och extreme slalom samt SM i störtlopp."),
          { kind: "subheading", text: "Program, preliminärt" },
          {
            kind: "list",
            items: [
              ["Fredag 9/9 18.00: Lissfors, fri träning i slalombanan"],
              ["Lördag 10/9 11.00: Lissfors, kanotslalom första start"],
              ["Lördag 10/9 16.30: Lissfors, extreme slalom"],
              ["Söndag 11/9 09.30: Käringforsen, störtlopp första start"],
            ],
          },
          p(
            "Anmälan (samtliga grenar) gärna klubbvis, senast söndag 4 september till ",
            { text: "anmalan@flodaforsfarare.se", href: "mailto:anmalan@flodaforsfarare.se" },
            ". Efteranmälningar mot dubbel avgift t.o.m. torsdag 8/9. Klasser: dam och herr, K1, C1, C2, kategorier 12, 14, 16, 18, senior, H40, H50, H60, H70 och lag (klasser kan slås ihop vid få anmälningar). Anmälan gärna i excelformat eller som tabell.",
          ),
          p(
            "Avgifter: ungdomar till och med H/D 16 betalar 150 kr per tävling och klass, H/D 18 och äldre 220 kr per tävling och klass. Startavgifter betalas till Floda Forsfarare, bankgiro 344-4718 eller Swish 123 001 91 90. Avgifter ska vara betalda före start.",
          ),
          p("Medföljande som inte deltar och kan eller vill hjälpa till som portdomare får gärna höra av sig."),
          p(
            "För aktuell tävlingsinformation, PM, startlistor och resultat, se ",
            { text: "flodaforsfarare.se", href: "/" },
            ". PM läggs ut cirka en vecka före tävlingarna. Eventuella frågor och funderingar till ",
            { text: "anmalan@flodaforsfarare.se", href: "mailto:anmalan@flodaforsfarare.se" },
            ".",
          ),
          p(
            "Information om boende och aktiviteter: ",
            { text: "Kajaktiv", href: "https://kajaktiv.se/" },
            ", ",
            { text: "Visit Dala-Floda", href: "https://www.facebook.com/visitdalafloda/" },
            " och ",
            { text: "Visit Dalarna", href: "https://www.visitdalarna.se/" },
            ". Önskemål om boende i klubblokalen vid Lissfors under tävlingshelgen anges senast vid anmälan (först till kvarn), klubbvis med antal och datum.",
          ),
          p(
            "Lissfors är navet för arrangemanget, där körs slalom och extreme slalom och där finns sekretariatet. Störtloppet planeras att köras i Käringforsen med två startomgångar (tävlingsplatsen kan ändras vid extrema flöden).",
          ),
        ],
      },
      {
        title: "SM 2021",
        blocks: [
          p(
            "SM 2021 är genomfört. Tack alla ni som kom hit och gjorde detta till ännu en fantastisk helg i Dala-Floda. Resultaten från tävlingarna hittar ni nedan.",
          ),
          {
            kind: "documents",
            docs: [
              { title: "Resultat kanotslalom", file: "resultat-sm-2021-kanotslalom.pdf" },
              { title: "Resultat störtlopp", file: "resultat-sm-2021-stortlopp.pdf" },
              { title: "Resultat kajakcross", file: "resultat-sm-2021-kajakcross.pdf" },
              { title: "Resultat freestyle", file: "resultat-sm-2021-freestyle.pdf" },
              { title: "Startlista kanotslalom", file: "startlista-kanotslalom-sm-2021.pdf" },
              { title: "Banskiss kanotslalom", file: "banskiss-kanotslalom-sm-2021.pdf" },
              { title: "PM kanotslalom", file: "sm-fors-2021-pm-slalom-02.pdf" },
            ],
          },
        ],
      },
      {
        title: "SM 2020",
        blocks: [
          {
            kind: "documents",
            docs: [
              { title: "Resultat kanotslalom", file: "resultat-kanotslalom-sm-2020.pdf" },
              { title: "Resultat störtlopp", file: "resultat-stortlopp-sm-2020.pdf" },
              { title: "Startlista slalom", file: "startlista-slalom-prel.pdf" },
              { title: "PM slalom", file: "sm-fors-2020-pm-slalom-01.pdf" },
              { title: "Startlista störtlopp", file: "startlista-stortlopp-prel.pdf" },
              { title: "PM störtlopp", file: "sm-fors-2020-pm-stortlopp-01-1.pdf" },
            ],
          },
          { kind: "subheading", text: "Program i översikt" },
          {
            kind: "list",
            items: [
              ["Fredag 25/9 16.30: störtlopp sprint, startomgång 1"],
              ["Fredag 25/9 17.30: störtlopp sprint, startomgång 2"],
              ["Lördag 26/9 10.00: kanotslalom, start åk 1"],
              ["Lördag 26/9 16.00: freestyle"],
              ["Söndag 27/9 09.00: kajakcross, kval"],
              ["Söndag 27/9 11.00: kajakcross, finaler"],
            ],
          },
          p("Alla tävlingar planeras att genomföras i Lissfors."),
          p(
            "Anmälan (samtliga grenar) senast 13 september till hakan.syrja@gmail.com. Ange tävling, namn, kategori (K1, C1 m.fl.), åldersklass och klubb i anmälan.",
          ),
          p(
            "P.g.a. rådande pandemi och behovet att planera för åtgärder kommer inga efteranmälningar att accepteras. Tävlande ska inneha giltig tävlingslicens. Vi är tacksamma för alla som anmäler sig i god tid, det underlättar planering och ger ett bättre arrangemang!",
          ),
          p(
            "Avgifter: startavgift per tävling är 80 kr för ungdomar till och med H/D 16 och 120 kr för H/D 18 och äldre. Startavgifter betalas till Floda Forsfarare, bankgiro 344-4718 eller Swish 123 001 91 90. Avgifter ska vara betalda före start.",
          ),
          p("Information: särskild information med anledning av pågående pandemi kommer att skickas ut till klubbar som anmält deltagare."),
        ],
      },
    ],
  },
  // The membership form links here (fff-api, src/club.ts: privacyUrl). The facts behind each
  // statement, and the board's own register, are kept with the club's data protection documents.
  {
    path: ["integritet"],
    title: "Integritetspolicy",
    description: "Så hanterar Floda Forsfarare personuppgifter om medlemmar och om den som anmäler sig.",
    art: art.world,
    intro: "Så här hanterar vi dina personuppgifter när du blir medlem.",
    sections: [
      {
        title: "Vem som ansvarar",
        blocks: [
          p(
            "Floda Forsfarare (Floda FF Kanot), organisationsnummer 882601-1572, ",
            { text: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
          ),
        ],
      },
      {
        title: "Vad vi samlar in",
        blocks: [
          p(
            "För varje person i anmälan: namn, personnummer, e-post, mobilnummer, medlemskap, paddlingsgrupper, tävlingslicens och gym. För barn under 18 år även målsmans namn och kontaktuppgift. Till det kommer avgiften och om du har betalat.",
          ),
        ],
      },
      {
        title: "Varför",
        blocks: [
          {
            kind: "list",
            items: [
              [
                "Sköta ditt medlemskap: registrera dig, ta betalt, skicka en bekräftelse och ge dig en nyckel till klubbhuset. Det är en del av medlemskapet, som är ett avtal mellan dig och föreningen.",
              ],
              [
                "Registrera dig i IdrottsArenan, idrottsrörelsens medlemssystem, där personnumret behövs. Även det är en del av medlemskapet. Vi använder det också för att räkna ut din ålder, som avgör avgiften och om en målsman behövs, och för att hitta dubbletter.",
              ],
              ["Bokföra din betalning, som bokföringslagen kräver."],
              [
                "Hålla tjänsten säker, till exempel begränsa hur många anmälningar som görs från samma IP-adress. Det grundar sig på föreningens berättigade intresse.",
              ],
            ],
          },
          p("Utan de uppgifter som formuläret kräver kan vi inte registrera dig."),
        ],
      },
      {
        title: "Vilka som får uppgifterna",
        blocks: [
          {
            kind: "list",
            items: [
              ["Styrelsen."],
              ["Riksidrottsförbundet och Svenska Kanotförbundet, via IdrottsArenan."],
              ["Parakey, som sköter nyckeln till klubbhuset. Parakey får bara e-postadressen till nyckeln."],
              ["Bankerna, när du betalar med Swish eller bankgiro."],
              [
                "Leverantörer av webbplats, e-post, lagring och loggar, som arbetar för vår räkning. Några av dem är amerikanska bolag, och då skyddas uppgifterna av EU-U.S. Data Privacy Framework eller av EU:s standardavtalsklausuler.",
              ],
            ],
          },
          p(
            "Vilka leverantörerna är, och en kopia av skyddsåtgärderna, får du om du skriver till ",
            { text: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
            ".",
          ),
        ],
      },
      {
        title: "Hur länge vi sparar uppgifterna",
        blocks: [
          {
            kind: "list",
            items: [
              ["Medlemsuppgifter: under medlemskapet och ett år efter."],
              ["Anmälningar som inte betalas: högst tre månader."],
              [
                "Betalningar: sju år efter utgången av det kalenderår då räkenskapsåret avslutades, som bokföringslagen kräver.",
              ],
              [
                "Nyckeln till klubbhuset: gäller säsongen ut, till 31 december. Slutar du, eller betalas inte anmälan, tar vi bort den tidigare.",
              ],
              ["Bekräftelsemejl och tekniska loggar: högst 30 dagar."],
              ["I IdrottsArenan gäller idrottsrörelsens egna regler."],
            ],
          },
        ],
      },
      {
        title: "Dina rättigheter",
        blocks: [
          p(
            "Du kan få veta vilka uppgifter vi har om dig och få dem rättade, raderade eller begränsade, eller få ut dem för att flytta dem. Du kan också invända mot det vi gör med stöd av berättigat intresse. Skriv till ",
            { text: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
            ". Vi svarar så fort vi kan. Tycker du att vi gör fel kan du lägga ett ärende hos ",
            { text: "Integritetsskyddsmyndigheten (IMY)", href: "https://www.imy.se/" },
            ".",
          ),
        ],
      },
      {
        title: "Kakor",
        blocks: [p("Webbplatsen använder inga kakor och ingen besöksstatistik.")],
      },
      {
        blocks: [p("Senast uppdaterad 2 december 2026.")],
      },
    ],
  },
];

/** The menu, in the old site's order. "Bli medlem" is not here: it is the header's own button. */
export const navigation: readonly Link[] = [
  { text: "Tävlingar", href: "/tavlingar/" },
  { text: "Föreningen", href: "/foreningen/" },
  { text: "Klubbinfo", href: "/foreningen/klubbinfo/" },
  { text: "Hyr kanot och kajak", href: "/foreningen/hyr-kanot-och-kajak/" },
  { text: "Boende", href: "/foreningen/boka-boende-i-klubbhus-eller-talt/" },
  { text: "Medlemsbrev", href: "/medlemsbrev/" },
  { text: "Kalender", href: "/kalender-floda-ff/" },
  { text: "Arkiv", href: "/arkiv/" },
];

/** A sponsor in the footer. `height` is the logo's display height in CSS pixels, set per logo so they read as one size. */
export type Sponsor = { readonly name: string; readonly href: string; readonly logo: StaticImageData; readonly height: number };

// Logos taken from each sponsor's own website on 2026-11-10 and rebuilt from a whitelist of
// shapes, fills and gradients (DECISIONS.md). test/pages.test.ts keeps every SVG to that whitelist.
export const sponsors: readonly Sponsor[] = [
  { name: "Leksands Sparbank", href: "https://www.leksandssparbank.se/", logo: leksandsSparbank, height: 44 },
  { name: "LF Dalarnas", href: "https://www.lansforsakringar.se/dalarna/", logo: lfDalarnas, height: 26 },
];

export const findPage = (slug: readonly string[]): Page | undefined =>
  pages.find((page) => page.path.join("/") === slug.join("/"));
