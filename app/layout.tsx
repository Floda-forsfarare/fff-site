import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import logo from "@/images/logotyp.png";
import { MenuDisclosure } from "@/components/menu-disclosure";
import { PageTopLink } from "@/components/page-top-link";
import { FACEBOOK_URL, JOIN_HREF, navigation, sponsors } from "@/content/site";
import "./watercolor.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Floda Forsfarare", template: "%s | Floda Forsfarare" },
  description: "Floda Forsfarare är en förening för forspaddling i Dala-Floda med omnejd.",
  // Static files in public/, not app/favicon.ico: Next turns that into a route handler, whose
  // generated type file fails this repo's noUnusedLocals.
  icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
};

function Menu({ className }: { className: string }) {
  return (
    <ul className={className}>
      {navigation.map((link) => (
        <li key={link.href}>
          <NextLink href={link.href}>{link.text}</NextLink>
        </li>
      ))}
    </ul>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // data-scroll-behavior: lets Next jump to the top on navigation although CSS scrolls smoothly.
  return (
    <html lang="sv" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#innehall">
          Hoppa till innehållet
        </a>
        <header className="site-header">
          <div className="site-header__inner">
            <NextLink href="/" className="brand">
              <Image src={logo} alt="" width={44} height={44} />
              <span>Floda Forsfarare</span>
            </NextLink>
            <nav aria-label="Huvudmeny" className="nav">
              {/* Two renderings of one menu: a row on wide screens, a <details> disclosure on
                  narrow ones, so the menu opens without any JavaScript. CSS shows one of them. */}
              <Menu className="nav__row" />
              <MenuDisclosure>
                <summary>Meny</summary>
                <Menu className="nav__column" />
              </MenuDisclosure>
            </nav>
            <PageTopLink className="button button--small" href={JOIN_HREF}>
              Bli medlem
            </PageTopLink>
          </div>
        </header>
        <main id="innehall">{children}</main>
        <footer className="site-footer">
          <div className="site-footer__inner">
            <div>
              <p className="site-footer__name">Floda FF Kanot</p>
              <p>Lissforsvägen 16, 786 95 Dala-Floda</p>
            </div>
            <div>
              <p>
                Telefon <a href="tel:+46706100015">070-610 00 15</a>
              </p>
              <p>
                <a href="mailto:info@flodaforsfarare.se">info@flodaforsfarare.se</a>
              </p>
              <p>
                <a href={FACEBOOK_URL}>Floda Forsfarare på Facebook</a>
              </p>
              <p>
                <NextLink href="/integritet/">Integritetspolicy</NextLink>
              </p>
            </div>
            <div>
              <p>Floda Forsfarare stöds av</p>
              <ul className="sponsors">
                {sponsors.map((sponsor) => (
                  <li key={sponsor.href}>
                    <a href={sponsor.href}>
                      <Image src={sponsor.logo} alt={sponsor.name} height={sponsor.height} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
