# Running the club's website

How flodaforsfarare.se is run: what runs where, who owns which account, where the secrets are,
which DNS records exist, and how the move from Loopia is done. Written for the board; nothing here
needs programming. Last checked: 2026-11-24.

## What runs where

| Part | Service and plan | Repository | What it costs |
|---|---|---|---|
| The website | Cloudflare Workers, static assets (Free) | `fff-site` | Nothing |
| The membership API (form, mail queue) | Cloudflare Workers, one Worker plus an hourly cron (Free) | `fff-api` | Nothing |
| Database (the mail queue, and the member registry that card payment keeps) | Neon Postgres (Free) | `fff-api` (`migrations/`) | Nothing |
| Mail the service sends (signup confirmations, receipts) | Resend (Free: 100 a day, 3,000 a month) | `fff-api` | Nothing |
| Signups, until our own registry takes over | The board's Google spreadsheet, tab "Anmälningar 2027" (tab `Test` during the test period) | `fff-api` | Nothing |
| Logs and alerts | Grafana Cloud (Free) and Cloudflare's Workers Logs | `fff-api` | Nothing |
| Code, deploys and previews | GitHub, GitHub Actions | both | Nothing |
| Clubhouse keys, for every member (the gym inside has a code lock of its own, its code given in the mail of a signup with gym) | Parakey (made by the API once a signup is paid, for the addresses in `PARAKEY_ALLOWED_EMAILS`; removed by hand) | `fff-api` | The club's Parakey plan |
| Card payment, and Swish once Stripe grants it (the board, 2026-12-05) | Stripe | `fff-api` | Stripe's fee per payment |
| The clubhouse's fault reports (the page's form and list, "The clubhouse's fault reports" below) | The API above; the board's spreadsheet "Felanmälan"; Cloudflare R2 for the photos (Free: 10 GB); Cloudflare Turnstile for the robot check (Free) | `fff-api`, `fff-site` | Nothing |
| Newsletters and mass mailings | IdrottsArenan, **never** this service | none | Included in membership of the federation |
| The domain name | Loopia, as registrar only | none | The yearly domain fee |
| DNS | Cloudflare, once moved (see the checklist) | none | Nothing |
| info@ and other mailboxes | To be decided: Google Workspace for Nonprofits, or Cloudflare Email Routing | none | Nothing |

Free plans have limits that this club stays far below, with one exception. Two are worth knowing:
Resend sends at most 100 mails per day (the service stops at 95 and sends the rest the next day),
and Neon's free compute sleeps when idle, so the first query after a quiet spell takes a second
longer. The exception: Workers Free gives an invocation 10 ms of CPU time (waiting on the network
does not count), and the API's hourly cron uses about 20 ms (P90 in Cloudflare's metrics,
2026-12-12), while the requests seen so far used at most about 5. Cloudflare tolerates it so far:
none of the scheduled runs Workers Logs keeps had an outcome other than `ok`, but it may stop a
Worker that goes over every time. Move `fff-api` to Workers Paid if a scheduled run's outcome in
Workers Logs is ever `exceededCpu`. When the alert that the API has gone quiet fires, look there
first, since it has other causes: `mail.drain_failed` (the database could not be reached) or
`log.ship_failed` (Grafana refused the logs).

## Accounts and who owns them

Every account belongs to the club, not to a person: it is registered on a club address, has at
least two board members as administrators, and has two-step sign-in switched on. When someone
leaves the board, they are removed and someone else is added; nothing has to be moved.

| Service | Registered on | Administrators | Two-step sign-in |
|---|---|---|---|
| Cloudflare | a club address | two from the board | required |
| Neon | a club address | two from the board | required |
| Resend | a club address | two from the board | required |
| Stripe | a club address | two from the board | required |
| GitHub (organisation owning both repositories) | a club address | two from the board | required |
| Google (spreadsheet, service account) | the club's Google account | two from the board | required |
| Grafana Cloud | a club address | two from the board | required |
| Parakey | the club's account | as today | as available |
| Loopia (domain only, after the move) | the club's customer number | two from the board | as available |

Fill in the names in the club's own records, not here: this file is public with the code.

## Where the secrets are

A secret is never written in the code, in this file, in a chat or in an e-mail. Each lives in the
service that uses it, and a copy in the club's password manager. `GYM_CODE` and `GYM_BOOKING_URL`
are the exceptions: members get them in the mails of a signup with gym, and the code in the gym's
Messenger group too. They are secrets only to keep them out of the public repositories and the site.

| Secret | Used by | Kept in |
|---|---|---|
| `DATABASE_URL` (Neon, pooled) | the API Worker | Worker secret |
| `DATABASE_URL_UNPOOLED` (Neon, direct) | migrations in CI | GitHub environment `production` (fff-api) |
| `RESEND_API_KEY` ("Sending access", flodaforsfarare.se only) | the API Worker | Worker secret |
| `GOOGLE_SHEET_ID`, `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY` | the API Worker | Worker secrets |
| `OTLP_TOKEN` (Grafana, logs:write only) | the API Worker | Worker secret |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (card payment; test keys until the domain moves) | the API Worker | Worker secrets |
| `SEALING_KEY` (card payment; seals the personnummer, unreadable without it) | the API Worker | Worker secret, and the password manager first |
| `PARAKEY_TOKEN`, `PARAKEY_ALLOWED_EMAILS` (clubhouse keys) | the API Worker | Worker secrets |
| `GYM_CODE` (the code of the gym's lock: the mails of a signup with gym give it, so it is kept out of the public repositories, not from members) | the API Worker | Worker secret |
| `GYM_BOOKING_URL` (the gym's booking calendar: for members only, so only the mails of a signup with gym give it, never the site) | the API Worker | Worker secret |
| `REPORTS_SHEET_ID` (the spreadsheet "Felanmälan"), `TURNSTILE_SECRET` (the report form's robot check) | the API Worker | Worker secrets |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | deploys from CI | GitHub: environment `production` (fff-api), repository secrets (fff-site) |

Plain settings (the site's address, the sender, the spreadsheet's tab) are in each repository's
`wrangler.jsonc` and need no secrecy. So are the site repository's variables (`SIGNUP`,
`MEMBER_API`, `REPORTS`, `REPORTS_API`, `TURNSTILE_SITE_KEY`): Turnstile's site key is public by
design, every visitor's browser is given it.

Setting a Worker secret, from the `fff-api` folder, after signing in with `npx wrangler login`:

```bash
# wrangler secret put: store an encrypted secret on the Worker named in wrangler.jsonc
# The pipe | hands the value from the password manager on stdin, so it is never typed or shown
pass show fff/resend-api-key | npx wrangler secret put RESEND_API_KEY
```

## How changes go live

1. A change is made on a branch and a pull request is opened on GitHub.
2. CI checks it: lint (site), types, tests, and a full build. The site's pull request also gets a
   preview address, shown in the CI log, built without `SIGNUP` so its page says signup opens soon.
   The API has no preview: it would share production's secrets and write to the real spreadsheet.
3. When the pull request is merged to `main`, CI deploys: the site straight away, and during the
   test period the dev site too ("Test period", below); the API after applying any new database
   migrations to Neon.

A migration must work with the code that is still running, because it runs just before the new
code goes out: add a column first, stop using it later, remove it in a later release.

Nothing is deployed from a laptop. To undo a deploy, revert the change on GitHub and merge.

## DNS records

DNS moves from Loopia to Cloudflare (the free plan), because a Cloudflare Worker can only answer on
a domain whose DNS Cloudflare runs. The domain itself stays registered at Loopia.

**DNSSEC must be off at Loopia for a day before the name servers change** (switched off on
2026-12-12); otherwise the whole domain, mail included, stops resolving for most Swedish internet
providers. It is switched on again in Cloudflare after the move.

### Records to carry over, as they are today at Loopia

Mail stays at Loopia until it has a new home, so its records are copied exactly, as "DNS only"
(grey cloud, not proxied).

| Name | Type | Value | Note |
|---|---|---|---|
| `@` | MX 10 | `mailcluster.loopia.se` | until mail moves |
| `@` | MX 20 | `mail2.loopia.se` | until mail moves |
| `@` | TXT | `v=spf1 include:spf.loopia.se -all` | the one SPF record; see below |
| `loopiadkim1713195990._domainkey` | TXT | Loopia's DKIM key, copied whole | until mail moves |
| `_dmarc` | TXT | `v=DMARC1; p=none` | keep; add `rua=` later for reports |
| `_autodiscover._tcp` | SRV | `0 1 443 autodiscover.loopia.com` | mail clients; until mail moves |
| `autoconfig`, `imap`, `pop3`, `smtp`, `mail`, `mail2`, `webmail`, `webbmail` | CNAME | as at Loopia | mail clients; until mail moves |

### Records not carried over

| Name | Why |
|---|---|
| `*` (A 194.9.94.85, 194.9.94.86) | A wildcard: makes every made-up name answer. Nothing needs it. |
| `@` and `www` (A 93.188.2.51, AAAA 2a02:250:0:8::51) | The old WordPress host. Replaced by the Worker's custom domains. |
| `NS ns1/ns2.loopia.se` | Cloudflare's own name servers take their place. |

The zone was checked on 2026-11-24: every record pointed to Loopia, nothing foreign was found. Since
2026-11-30 it also holds Resend's records (`send`, `rsend`, `resend._domainkey`, under "Records to
add").

### Records to add

| Name | Type | Value | Added by |
|---|---|---|---|
| `www` | Worker custom domain | the site's Worker | Cloudflare, when the custom domain is added in `wrangler.jsonc` |
| `@` | AAAA `100::`, proxied | a placeholder address: a Redirect Rule only runs on proxied traffic, so the bare domain needs a proxied record to answer | Cloudflare dashboard |
| `@` | Redirect Rule to `www`, keeping the path and query | Applies only when the hostname equals `flodaforsfarare.se` (never to `www` or `api`): Cloudflare's "Redirect from root to WWW" template, or the expression `concat("https://www.flodaforsfarare.se", http.request.uri.path)` with "Preserve query string" on | Cloudflare dashboard: one address, so the API's CORS sees one origin, and old links to the bare domain land on the same page |
| `api` | Worker custom domain | the API's Worker | Cloudflare, as above |
| `send` | CNAME, DNS only | `send.forge.rmta.net` (as Resend shows it) | from Resend's domain page |
| `rsend` | CNAME, DNS only | `rsend-euw1.forge.rmta.net` (as Resend shows it) | from Resend's domain page |
| `resend._domainkey` | TXT | Resend's DKIM key | from Resend's domain page |
| `_dmarc` | TXT | `v=DMARC1; p=none; rua=mailto:<a club address>` | when someone will read the reports |

Copy Resend's values from its dashboard rather than from this table: they are per domain and region
(this table first listed an MX and a TXT on `send` that Resend never asked for). Choose the EU region
when adding the domain in Resend. The two CNAMEs stay DNS only in Cloudflare: proxied,
they would answer with Cloudflare's addresses instead of Resend's names, and sending stops.

**One SPF record only.** A domain may have exactly one SPF record on each name. Resend's SPF lives
on `send.flodaforsfarare.se`, not on the bare domain, so the bare domain's SPF does not mention
Resend. The bare domain's record lists whoever sends mail as `@flodaforsfarare.se` itself: Loopia
today, the new mail provider after the move (for Google, `include:_spf.google.com`), and
IdrottsArenan only if it sends with our domain as its envelope sender, which is to be checked with
them. DMARC starts at `p=none` (report only), and is tightened once the reports show every sender
passing.

## Moving from Loopia: the checklist

In this order. The web hotel is cancelled last, and only once the site and info@ work elsewhere.
The domain registration is never cancelled.

**Now, whatever else happens**
- [x] Sign in to Loopia with BankID, which is Loopia's two-step sign-in (2026-12-12).
- [ ] Set Loopia's account to take BankID only (Kontoinställningar, Inloggningsuppgifter), so a
      password no longer opens it, and change every other password there (FTP, database,
      mailboxes): the old WordPress site was compromised.
- [ ] Check every mail forward at Loopia goes to an address the board knows (info@ checked on
      2026-12-12).
- [x] Export the zone ("Exportera som zonfil till BIND", at the foot of Loopia's DNS editor) and
      keep the file with the club's records (2026-12-12).

**Accounts and the first deploy**
- [ ] Cloudflare, Neon, Resend, GitHub: on club addresses, two administrators, two-step sign-in.
- [x] Both repositories pushed to the club's GitHub organisation, `Floda-forsfarare` (2026-12-06).
- [ ] GitHub secrets set (see "Where the secrets are"); Worker secrets set. Leave the site's
      variable `IMAGE_TRANSFORMS` unset for now: it belongs to the DNS step. `SIGNUP` and
      `MEMBER_API` are set in the test period below.
- [ ] Choose the account's `workers.dev` subdomain in Cloudflare (Workers & Pages, Account details;
      this club's is `flodaforsfarare`). A Worker answers on `<name>.<subdomain>.workers.dev`: the
      site on `flodaforsfarare-site.flodaforsfarare.workers.dev` (switched off on 2026-12-14, once
      the site was on `www` and the test on a dev site of its own), the API on
      `fff-api.flodaforsfarare.workers.dev`. With another subdomain, use its addresses below.
- [ ] Merge to `main`: CI deploys the API and the site on their `workers.dev` addresses (the site
      has had none of its own since 2026-12-14: it is on `www`, and the test on the dev site). Until
      this first deploy has made the site's Worker, a pull request's preview job fails ("Worker does
      not yet exist"); merge the first change without waiting for it.
- [ ] Check the site loads: on `www` since 2026-12-13, and on its `workers.dev` address until
      2026-12-14. Its membership page says signup opens soon: until the test period below, and on
      `www` until "Opening the form".

**Test period, on `workers.dev`**
- [ ] In the board's spreadsheet, duplicate the tab "Anmälningar 2027", name the copy `Test`, and
      delete its rows below the headings. Test signups land there, never in the real tab.
- [ ] `fff-api`'s `wrangler.jsonc` points the API at the test: `SITE_ORIGIN` is the site's
      `workers.dev` address (the dev site's since 2026-12-13, below) and `GOOGLE_SHEET_TAB` is
      `Test`. Merged to `main`, it is deployed.
- [ ] Set the site repository's variables `SIGNUP` to the way `PAYMENT` is in `fff-api`'s
      `wrangler.jsonc` (`card`, or `manual` from 2026-12-11) and `MEMBER_API` to
      `https://fff-api.flodaforsfarare.workers.dev`, then re-run the deploy job of the latest run on
      `main`: the variables are read only when the site is built. Since 2026-12-13 the test runs on
      the dev site, which CI builds with its own values, not these (below).
- [ ] Open the form on the dev site (on the site's own `workers.dev` address until 2026-12-13,
      which then showed the closed form of `www` and is off since 2026-12-14): it shows the
      memberships, not "Anmälan är tillfälligt stängd". That proves `MEMBER_API` and `SITE_ORIGIN`
      match.
- [ ] Sign up from the form, with one of Skatteverket's test personnummer (open data,
      "Testpersonnummer" on skatteverket.se), never your own. The list starts with the 1890s, which
      the form refuses: pick one born in a year that fits the age you test. With card, the form
      goes on to Stripe's checkout in test mode: pay with the test card ("Card payment through
      Stripe", below). Only then does the row land in `Test`, with "Betald" filled in, and the
      receipt waits in the mail queue until Resend's domain is verified (Mail, below). By hand, see
      the item after next. Until then the API logs `mail.paused` as an error every hour or two, and
      once more for each test signup that queues a mail: expected. An alert rule set up meanwhile may leave out the event `mail.paused` until Resend's
      domain is verified, and never all errors: that would also hide a signup that fails.
- The form is for testers only, but anyone who finds the address can sign up. With card, the
  checkout is in Stripe's test mode, where no real card is charged: nobody pays for real, and there
  is nothing to refund. A signup left unpaid writes no row and is removed after four days.
- From 2026-12-11 to 2026-12-13 the test ran payment by hand instead: `PAYMENT` was "manual" in
  `fff-api`'s `wrangler.jsonc` and `SIGNUP` was `manual` (switching: "How members sign up", below).
  A signup counted at once, with no checkout: its row landed in `Test`, every address in
  `PARAKEY_ALLOWED_EMAILS` got the members' key "Medlemmar 2027", which opens the clubhouse for real
  ("Clubhouse keys for everyone", below), and the confirmation carried the club's real Swish number
  and bankgiro. Refund a payment that came from the test.
- From 2026-12-13, with the real site on `www` and its form closed, the test runs on a dev site of
  its own, https://flodaforsfarare-site-dev.flodaforsfarare.workers.dev: CI's `deploy-dev` job
  builds it from `main` with `SIGNUP` "card" and the API's `workers.dev` address, and deploys it as
  the Worker `flodaforsfarare-site-dev` (`wrangler.jsonc`, `env.dev`, which has no routes, so it
  never takes `www`; the site repository's variables are not read for it). In `fff-api`'s
  `wrangler.jsonc`, `PAYMENT` is "card" and `SITE_ORIGIN` is the dev site, and the Worker secret
  `PARAKEY_ALLOWED_EMAILS` is "everyone" (Erik's choice): every paid test signup gets "Medlemmar
  2027", which opens the clubhouse for real, and anyone who finds the address can pay with Stripe's
  test card, for free, and get it, and with gym the gym's code too once `GYM_CODE` is set, and the
  booking calendar once `GYM_BOOKING_URL` is (so that waits for the end). "End the test period" ends
  the dev site.

**Mail**
- [ ] Decide where info@ lives. Set it up there, and move old mail if it is to be kept.
- [ ] Before verifying Resend's domain: every test mail still in the queue goes out within
      about two hours of verifying it, at an hourly run (so no mail right after verifying is no sign
      of failure). Empty the queue first in Neon's SQL editor (`delete from email_outbox;`),
      unless the testers want those mails. After verification, a test signup paid with the test
      card gets its receipt within seconds, and one left unpaid gets no mail; by hand, every test
      signup gets its confirmation within seconds.
- [ ] Add Resend's records (`send`, `rsend`, `resend._domainkey`) and verify the domain in Resend: until
      then the service's mail waits in its queue and is retried. Once it is verified, take
      `mail.paused` back into any alert rule that left it out: from then on it means a key or the
      domain needs a person, and every confirmation waits until someone acts.

**Prices**
- [x] The membership fees (the annual meeting of 2026, unchanged) and the season on sale (the next
      one from 1 December, December free) in `fff-api`'s `src/club.ts` (2026-12-01).
- [x] The gym prices for the season, the board's (2026-12-02), until it decides new ones: 800 kr
      for adults and pensioners, 400 kr for juniors, nothing below 12 (only in an adult's company).

**DNS**
- [x] Lower the TTL of Loopia's records a day ahead (2026-12-12: 300 on the A and AAAA of `@` and
      the A of `www`; the AAAA of `www` stayed at 3600).
- [x] Switch off DNSSEC at Loopia (2026-12-12).
- [ ] Wait a day, until `.se` has dropped the domain's DS record: `dig +short DS flodaforsfarare.se`
      prints nothing. Not before then may the name servers change.
- [ ] Add the domain to Cloudflare, import the exported zone file, then delete the records under
      "Records not carried over", and compare what is left with "Records to carry over". Then check
      that `send`, `rsend` and `resend._domainkey` came in with the import: a zone exported before
      2026-11-30 lacks them, so export again or add them from "Records to add". `send` and `rsend`
      must be DNS only, and `send` must hold nothing but its CNAME.
- [ ] Change the name servers at Loopia to the two Cloudflare names. From then on neither `www` nor
      the bare domain answers on the web (mail is not affected) for a visitor whose resolver
      already asks Cloudflare, until the next item has put the site and the bare domain's redirect
      in place, and for up to about half an hour after, while resolvers remember the empty answer:
      do the next item as soon as Cloudflare shows the zone as active.
- [ ] Put the site on `www`, with the form closed. The API stays as it is in the test until
      "Opening the form", below.
      1. Close the form: tell the testers the test is over, and delete the site repository's
         variables `SIGNUP` and `MEMBER_API` (both: one left alone stops the build, and the form
         stays up). Switch on Image Transformations for the zone, and set the variable
         `IMAGE_TRANSFORMS` to `on`. The variables are read when the site is built, at the merge
         below. On 2026-12-13 the test went on at a dev site of its own ("Test period", above), so
         `PARAKEY_ALLOWED_EMAILS` stays until "End the test period".
      2. Merge the change that adds the site's custom domain (`www.flodaforsfarare.se`) to its
         `wrangler.jsonc`. Its deploy makes the `www` record and its certificate, and the site on
         `www` and on `workers.dev` then says signup opens soon. From then on `workers.dev` shows no
         images (the photos, the club's logo and the sponsors' logos): they all go through the
         zone's Image Transformations, which do not reach `workers.dev`. A page loaded before the
         deploy still holds the form, and the API still takes its signups into `Test`, as in the
         test. The deploy token must reach the new zone: a token for all zones does, one for named
         zones needs this one added. If the deploy fails on the custom domain, give the token Zone
         Read, DNS Edit and Workers Routes Edit on the zone, and re-run the deploy job of the latest
         run on `main` (an older run deploys nothing: CI deploys only `main`'s latest commit).
         Wrangler deploys the new build before it makes the custom domain, so after such a failure
         the closed form is already live on `workers.dev`. Since 2026-12-14 the site has no
         `workers.dev` address of its own (`workers_dev` is false in its `wrangler.jsonc`); only a
         pull request's preview URL is still there.
      3. Add the proxied `@` record (AAAA `100::`) and the redirect from the bare domain to `www`
         (both in "Records to add").
- [ ] Switch DNSSEC on in Cloudflare and add its DS record at Loopia.

**Check the site**
- [ ] The site at https://www.flodaforsfarare.se, its photos, the old URLs, a 404 for anything else,
      the security headers (`curl -D - https://www.flodaforsfarare.se/`), and the membership page:
      it says signup opens soon.
- [ ] The bare domain: `https://flodaforsfarare.se/foreningen/` and `http://flodaforsfarare.se/foreningen/`
      must both land on `https://www.flodaforsfarare.se/foreningen/`, not on the start page. If the
      `http://` one does not, switch on "Always Use HTTPS" for the zone.
- [ ] Mail still comes in to info@, and Resend's domain page still finds its records.

**Opening the form** (closed since the site went on `www`)
- [ ] End the test period, in one sitting with the next item, in this order:
      1. Shut out the test's address: in `fff-api`'s `wrangler.jsonc`, set `SITE_ORIGIN` to
         `https://www.flodaforsfarare.se` and add the API's custom domain
         (`api.flodaforsfarare.se`), and merge. `GOOGLE_SHEET_TAB` stays `Test` for now. Once it is
         deployed, the API answers only the real site, whose form is still closed, so no page on
         `workers.dev`, one left open included, can reach a checkout any more. That ends the dev
         site: remove the `deploy-dev` job from the site's `ci.yml` and `env.dev` from its
         `wrangler.jsonc`, and delete the Worker `flodaforsfarare-site-dev` in Cloudflare (Workers &
         Pages). In the same change to `fff-api`, take the dev site out of `REPORTS_ORIGINS`;
         once it is deployed, set the site's variable `REPORTS_API` to
         `https://api.flodaforsfarare.se` and take the dev site's hostname off the Turnstile
         widget. Photo links already in the spreadsheet and in mail keep the API's `workers.dev`
         address, which works as long as `workers_dev` is on in `fff-api`'s `wrangler.jsonc`.
      2. Delete the Worker secret `PARAKEY_ALLOWED_EMAILS` (`npx wrangler secret delete
         PARAKEY_ALLOWED_EMAILS`, from the `fff-api` folder): without it the API gives no address a
         key, until "Clubhouse keys for everyone" is done. Then remove the keys test signups made on
         Parakey's "Access key" and, from 2026-12-11, on "Medlemmar 2027": the ones whose alias tag
         starts with `floda-forsfarare-` (a key made by hand has none). A tester who is a member
         then has a key only once one is made by hand, as every member does until "Clubhouse keys
         for everyone" is done: with the secret gone, the API gives none. If Parakey shows no alias
         tags, leave the ones on "Access key" (a test key stops working at the end of its season's
         year by itself, and a guess could take a tester's own key); on "Medlemmar 2027", which
         opens the clubhouse and went to anyone who paid on the dev site with the test card, take
         the addresses from the `Test` tab before step 5 deletes it, and remove every key there that
         is not a member's (when in doubt, remove it and make the member a key by hand).
      3. Put in the live Stripe keys ("Live, when the form opens", below). With the test
         keys still in when the form opens, a member could pay with the test card, pay nothing and
         be let in. From now on a payment with the test card is never recorded: the API refuses its
         webhook, since the signing secret is the live one, and Stripe retries it a few times over a
         few hours. A test checkout opened earlier can still be paid for a day: test money, nothing
         to do.
      4. Empty the registry of the test period's signups in Neon's SQL editor
         (`truncate household, person, payment, federation_outbox;`): they are all tests, and paid
         ones would otherwise stay as members. It comes after the live keys, so no test payment can
         be recorded once it has run. Then look in Stripe's Dashboard, in live mode: it shows no
         payment yet. One that is there came around the closed form: refund it.
      5. Delete the `Test` tab. Then empty the mail queue in Neon's SQL editor
         (`delete from email_outbox;`): it removes what is still waiting, while test mail already
         sent has gone out. Only then give the gym's lock a new code, put it in `GYM_CODE` and the
         password manager, and tell the gym's Messenger group: the code went to anyone who paid on
         the dev site with gym, and mail still waiting is sent with the code in `GYM_CODE` at that
         moment, so a new code set earlier would reach them in a waiting receipt. Set
         `GYM_BOOKING_URL` now too. If it was set during the test, the calendar went the same way:
         see at the booking provider whether it can get a new address and put that in the secret;
         if it cannot, count the old address as public.

      The spreadsheet's version history may still hold the test rows. A real personnummer in the
      `Test` tab, whoever put it there, is a personal data incident for the board to handle, not a
      step in this list.
- [ ] Open the form on the real addresses. First, in `fff-api`'s `wrangler.jsonc`, set
      `GOOGLE_SHEET_TAB` back to `Anmälningar 2027` and `PAYMENT` to "card" (the test may have left
      it "manual", and a `SIGNUP` that does not match keeps the form closed), and merge. Then set
      the site repository's variables `SIGNUP` to `card` and `MEMBER_API` to
      `https://api.flodaforsfarare.se`. They are read only when the site is built: setting them
      deploys nothing, so re-run the deploy job of the latest run on `main` (an older run deploys
      nothing: CI deploys only `main`'s latest commit), or push a new commit to `main`.

**Check, then close**
- [ ] The form at https://www.flodaforsfarare.se: it shows the memberships, loaded from
      `api.flodaforsfarare.se`.
- [ ] The live keys: submit the form once, with a test personnummer, and look at the address of the
      checkout it opens. It holds `cs_live_`, not `cs_test_`: the Worker takes either key, so look.
      Leave without paying: an unpaid signup writes no row and is removed after four days. The
      first real signup is the first row in "Anmälningar 2027".
- [ ] info@ receives and sends from its new home.
- [ ] Remove WordPress, its database and its FTP users at Loopia; then cancel the web hotel,
      keeping the domain.

## How members sign up

The site repository's variable `SIGNUP` chooses the membership page's "Anmälan", one way at a time:

| `SIGNUP` | The membership page | Also needs |
|---|---|---|
| `closed`, or unset | "Anmälan inför 2027 öppnar snart" (the season on sale when the site was built: a deploy after 1 December moves it on), and the fees | nothing |
| `manual` | the club's form; the member pays afterwards by Swish or bankgiro | `MEMBER_API` |
| `card` | the club's form; the member pays by card in Stripe's checkout | `MEMBER_API` |
| `mina-foreningar` | the fees, the steps and the button "Bli medlem", which leads there | `MINA_FORENINGAR_URL` |

- An unknown value, a variable the way needs and lacks, or one it does not use stops the build, and
  the site that is up stays as it was. To switch, set and delete the variables the table says, then
  re-run the deploy job of the latest run on `main`: the variables are read only when the site is
  built.
- `manual` and `card` must match `PAYMENT` in `fff-api`'s `wrangler.jsonc` ("manual" or "card"). If
  they do not, the form says signup is closed, and the browser's console says why.
- Every way can be tried on a laptop before it is chosen: `.env.example` lists the variables, and
  `next dev` without `MEMBER_API` runs the form on example data, by hand or by card.

### Mina föreningar

For a year from 2027 the club tries Mina föreningar: members sign up and pay there. The club's own
form and `fff-api` stay as they are, so the club can go back to `manual` or `card`.

- To switch www to it, set `SIGNUP` to `mina-foreningar` and `MINA_FORENINGAR_URL` to
  `https://minaforeningar.se/g/floda-forsfarare`, then re-run the deploy job. The dev site keeps the
  club's own form.
- `/integritet/` follows `SIGNUP`: with `mina-foreningar` it describes signup there, otherwise the
  club's own form. What it says follows Mina föreningar's own page, `/integritet` below the signup
  address. When that changes, change `content/site.ts`.
- Mina föreningar does not say how long it keeps a signup never paid, so the privacy page does not
  either. Ask, and add it.
- Members who buy gym there get the gym's code and booking calendar by mail after the signup, as the
  clubhouse's page says. `fff-api` does not send that mail.
- The gym's text in that mode names 2027 (`FEES`): change it when the season on sale changes, on
  1 December 2027.
- Every member gets a key to the clubhouse, gym or not, and the site says so. Mina föreningar's own
  pages speak only of a key for those who buy gym (2026-12-23). Ask its operator
  whether the others get one; if not, someone has to give them theirs by hand in Parakey.
- Gym for a pensioner: 400 kr in Mina föreningar, and on the page while signup is there, but 800 kr
  in `fff-api` and with every other `SIGNUP`. The board takes it up at its next meeting (noted
  2026-12-23). When it has decided, make all three the same.
- The fees on the page are `FEES` in `content/site.ts`, the same as `fff-api`'s `src/club.ts`
  but for a pensioner's gym (above). When the annual meeting changes them, change both, and Mina
  föreningar's.

## Card payment through Stripe

The board takes card payment through Stripe (2026-12-05): `PAYMENT` "card" in `fff-api`'s
`wrangler.jsonc`, and payment by hand stays one flag away ("manual"). From 2026-12-11 to 2026-12-13
the test period ran payment by hand; since then it runs card again, on the dev site (above). With
card, a member pays in Stripe's checkout; the clubhouse key and the receipt come once Stripe says
the signup is paid; paying later (by 28 January) is not offered; and a signup never paid stays out
of the board's spreadsheet and is removed after four days.

**During the test period** (the form on `workers.dev`, signups in `Test`), on Stripe's test keys, so
nobody pays for real:

- [x] A Stripe account for the club, card switched on (Payment methods, in the Dashboard's settings).
- [x] In test mode: the secret key (`sk_test_…`), and a webhook endpoint to
      `https://fff-api.flodaforsfarare.workers.dev/api/stripe/webhook` for the events
      `checkout.session.completed` and `checkout.session.async_payment_succeeded`, with its signing
      secret (`whsec_…`), payload format **Snapshot**, on the API version `fff-api` asks for
      (`STRIPE_API_VERSION` in `src/adapters/stripe.ts`, whose comment says what to do if the
      Dashboard offers only a newer one). A Thin event is answered without acting on it, so a paid
      signup would get no membership, key or receipt.
- [x] The sealing key for the personnummer in the registry, in the password manager first (commands
      below), and the Worker secrets `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SEALING_KEY`,
      `PARAKEY_TOKEN` and `PARAKEY_ALLOWED_EMAILS` (the testers' addresses, separated by commas).
- [ ] Pay with Stripe's test card `4242 4242 4242 4242` (any future date, any CVC). The `Test` tab
      gets the rows with "Betald" filled in; every address in `PARAKEY_ALLOWED_EMAILS` gets a
      clubhouse key, gym or not, one per address (a child without an address of their own, and
      people who gave the same one, share a key); the receipt comes with the guide to the clubhouse.
- [ ] Activate the Stripe account for live payments now, not at the move: Stripe's review may take
      days. The club's details and its bank account, two administrators, two-step sign-in. Test
      mode works as before meanwhile.
- [ ] Swish: ask Stripe for access (the form on docs.stripe.com/payments/swish; it was not in the
      Dashboard's list on 2026-11-29). Once granted, check that the webhook endpoint lists both
      events, then switch Swish on in test mode, and in live mode once the account is activated; no
      code changes.

**Live, when the form opens** (the end of the test period, above):

- [ ] In live mode: a webhook endpoint to `https://api.flodaforsfarare.se/api/stripe/webhook`, made
      the same way as the test one (the same two events, Snapshot, the same API version), and its
      signing secret. The live key (`sk_live_…`) and that secret go in the password manager as
      `fff/stripe-live-secret-key` and `fff/stripe-live-webhook-secret`.
- [ ] While the form is closed (step 3 of "End the test period"), from the `fff-api` folder,
      `STRIPE_SECRET_KEY` becomes the live key and `STRIPE_WEBHOOK_SECRET` the live endpoint's
      secret:

```bash
# wrangler secret put: replace the Worker's secret with what comes on stdin. Each put makes a new
#   version of the Worker. Between the two it holds the live key with the test webhook secret,
#   which does no harm: the form is closed, and a test payment's webhook is ignored as a test event
# pass show ... | head -1: the stored value's first line, handed over on stdin so it is never shown
pass show fff/stripe-live-secret-key | head -1 | npx wrangler secret put STRIPE_SECRET_KEY
pass show fff/stripe-live-webhook-secret | head -1 | npx wrangler secret put STRIPE_WEBHOOK_SECRET
```

The sealing key, made once, during the test period:

```bash
# openssl rand -base64 32: 32 random bytes written as base64, the sealing key
# pass insert -m: store what comes on stdin as one entry, without showing it
openssl rand -base64 32 | pass insert -m fff/sealing-key

# wrangler secret put: store an encrypted secret on the Worker named in wrangler.jsonc
# pass show ... | head -1: the stored key's first line, handed over on stdin so it is never shown
pass show fff/sealing-key | head -1 | npx wrangler secret put SEALING_KEY
```

## Clubhouse keys for everyone

The API grants the clubhouse key to every member, gym or not (the board, 2026-11-30, 2026-12-01 and
2026-12-05): with card once Stripe says the signup is paid, by hand at signup, before payment. One
key per address, the member's own (required from 18) or the main contact's. Parakey sends its own
invitation to an address it has no account for; one that already has an account finds the key in the
app. The key works as long as the season's access, to New Year after the season. The gym inside has
a code lock of its own. Since 2026-12-17 the mails of a signup with gym give its code, from the
Worker secret `GYM_CODE` (`npx wrangler secret put GYM_CODE`, from the `fff-api` folder); without
the secret they say the code comes in the gym's Messenger group. When the lock gets a new code, put
it in the secret and the password manager: every mail still waiting gets the new one, while mails
already sent keep the old. One exception: a mail the API sends again within a day of Resend taking
it (after a time-out, say) is refused, with an alert; that member already has it, with the old code.
Keep the secret set: the page after a card payment says the code is in the receipt. The same mails
give the gym's booking calendar, from the Worker secret `GYM_BOOKING_URL` (`npx wrangler secret put
GYM_BOOKING_URL`); only members are to have its address (Erik, 2026-12-19), so the site never shows
it, and without the secret the mails leave it out, while the clubhouse's page says the mail after a
signup with gym has the link. Set it when the test period ends, not before: until then anyone who
pays on the dev site with gym would get it. During the test period the key goes only to the testers'
addresses in `PARAKEY_ALLOWED_EMAILS`: on the test key "Access key" until 2026-12-11, and since then
on the members' key "Medlemmar 2027", which opens the clubhouse for real (Erik, to test it with
payment by hand). From 2026-12-13, on the dev site with card, it goes to every address that signs up
and pays with Stripe's test card (`PARAKEY_ALLOWED_EMAILS` is "everyone", Erik's choice), so anyone
who finds the dev site's address can get it. "End the test period" deletes `PARAKEY_ALLOWED_EMAILS`
and removes the test keys. For every member, once "End the test period" is done (under "Opening the
form"; not at the move to `www`, while the API still answers `workers.dev` and fills `Test`):

- [x] The board makes the key members get in Parakey, one access per season named "Medlemmar
      {season}", so Parakey shows who got the key each year, apart from a card signup of the old
      season whose key is made after the yearly switch below, paid late or its payment heard late
      (Erik, 2026-12-11). It opens the clubhouse, on its schedule, valid from 1 December before the
      season (December is free for a new member) to New Year after it, and allows use through the
      API. Its id is `PARAKEY_ACCESS_ID` in `fff-api`'s `wrangler.jsonc`: "Medlemmar 2027" is
      `kTp8HTqrh3`. A key has no dates of its own and follows its access: Parakey refuses a key
      with its own dates on an access that has them (400, "Forbidden to set a custom
      start/expiration date to a key with already set date restrictions", 2026-12-11). So every
      season's access must have its dates set ("Giltig mellan"): on one without, keys never end.
- [x] Erik sets "Medlemmar 2027" to start on 2026-12-01 and adds its schedule in Parakey (done
      2026-12-11: valid from 2026-12-01 to 2028-01-01, on its schedule).
- [ ] Check whether the club's Parakey plan costs more per user: every member gets a key now.
- [ ] In the board's spreadsheet, rename the column "Gymnyckel till" to "Nyckel till", in
      "Anmälningar 2027" (and in `Test`, while it exists): it now says where every member's key
      went.
- [ ] Parakey approves the integration: send them the three endpoints `fff-api`'s
      `src/adapters/parakey.ts` calls, and what triggers each.
- [ ] Someone confirms that one key on a parent's account is what a child uses.
- [ ] Then open it to everyone, from the `fff-api` folder:

```bash
# printf everyone: the value, without a trailing newline
# wrangler secret put: replace the Worker's secret with what comes on stdin; the Worker reads it at
#   the next request, no deploy needed
printf everyone | npx wrangler secret put PARAKEY_ALLOWED_EMAILS
```

Until then a member's clubhouse key is made by hand in Parakey.

## The clubhouse's fault reports

The page `/klubbhuset/felanmalan/`, under "Klubbhus" in the menu, takes a report of anything in the
clubhouse that is broken or needs seeing to: a lamp in the gym, a kitchen drawer, the drying room,
the gear in the store. Reporting is kept easy on purpose (Erik, 2026-12-18): one line on what needs
doing is all the form asks for; photos may come with it, and a description, a name and an e-mail
wait behind "Vill du berätta mer?". Under the form the page lists the open reports, under "Noterade
felanmälningar", but not one whose reporter unticked "Visa anmälan i listan på sidan" (Erik,
2026-12-21): the board gets that one like any other. Anyone may report, behind a robot check
(Cloudflare Turnstile) and the signup form's rate limit. The API keeps a copy of each report in the
database, mails it to info@, and writes it as a row with the status "Ny" in the board's spreadsheet
"Felanmälan", tab "Felanmälningar". Photos are kept in Cloudflare R2 and linked from the mail and
the row; the page never shows them, nor the reporter's name and e-mail (Erik, 2026-12-17). If Google
does not answer, the row is written by the API's hourly run, and an alert is raised if it is still
missing after a day. Pull request previews show the page's demo: examples in the list, and a form
that sends nothing.

For the board, in the spreadsheet:

- Set the status in "Status": Ny, Under åtgärd, Väntar på delar, Väntar på reparation, Väntar på
  beslut, Åtgärdad or Dold. The page shows the change within a minute.
- The spreadsheet is the one place for all that needs fixing (Erik, 2026-12-21), so type in what was
  never reported through the form too: "Vad" is all a row needs, and "Referens" stays empty. The
  page lists it like any other, so write no names in "Vad" or "Beskrivning".
- "Visas på sidan" is Ja or Nej: the reporter's choice in the form, and yours for any row. "Nej"
  keeps the row off the page whatever its status. An empty cell counts as "Ja".
- "Dold" takes a report off the page: a duplicate, a joke, a test. Nothing is deleted.
- "Åtgärdad" takes a report off the page at once, so the list stays short (Erik, 2026-12-19). The
  day in "Åtgärdad den" is for the board's own records: the page neither shows nor reads it.
- "Område" is the board's own column, for sorting (köket, gymmet, förrådet, torkrummet): the page
  neither shows nor reads it.
- More to know? Ask the reporter if they left an e-mail, or go and look: the form asks for little
  so that reporting stays easy.
- Leave the header row as it is, and add no columns before "Visas på sidan": the page reads the
  columns by place, and if the header row has changed it shows no list and an alert is raised.
  Columns after "Visas på sidan" are fine.
- Every month: clear "Namn" and "E-post" in rows more than 11 months old, and delete the report
  mails in info@ that are more than 11 months old. The privacy policy promises at most a year, and
  a clean-up once a month at the one-year mark would keep some for a month longer (once a year,
  for nearly two). The API clears its own copy, and R2 deletes the photos, by themselves.

The sign for the clubhouse's walls is the page `/klubbhuset/felanmalan/skylt/`, in no menu: print
it from a browser, and the printout is the sign alone, a QR code to the page for fault reports with
its address written out. That address must never move, since every sign put up leads there
(`test/pages.test.ts` holds it).

Setting it up, once, before `fff-api`'s fault reports are deployed (the bucket must exist first, or
the deploy fails). From the `fff-api` folder:

```bash
# wrangler r2 bucket create: the bucket the API's REPORT_PHOTOS binding points at
# --location weur: asks for western Europe; a hint, honoured only when the bucket is created
npx wrangler r2 bucket create fff-report-photos --location weur

# lifecycle add: a rule R2 runs by itself; delete-within-a-year is the rule's name
# --expire-days 360: each photo expires 360 days after it was uploaded (no prefix: every photo).
# R2 removes an expired photo within about a day, so 360 keeps the privacy policy's year
npx wrangler r2 bucket lifecycle add fff-report-photos delete-within-a-year --expire-days 360
```

If the account has no R2 yet, the first command says so (code 10042): switch R2 on in Cloudflare's
dashboard first, under R2 Object Storage.

Then, in Cloudflare's dashboard under Turnstile, add a widget named `fff-felanmalan`: hostnames
`www.flodaforsfarare.se` and, during the test period,
`flodaforsfarare-site-dev.flodaforsfarare.workers.dev`; widget mode Invisible, so nobody is asked
to click (a report sent before the check is done waits for it). Its secret key goes in the password
manager as `fff/turnstile-secret` and in the API:

```bash
# wrangler secret put: store an encrypted secret on the Worker named in wrangler.jsonc
# The pipe | hands the value from the password manager on stdin, so it is never typed or shown
pass show fff/turnstile-secret | npx wrangler secret put TURNSTILE_SECRET
# The spreadsheet's id, from its address; the sheet is shared with the API's service account
# (GOOGLE_CLIENT_EMAIL) as an editor. Asked for at the prompt
npx wrangler secret put REPORTS_SHEET_ID
```

Last, open the form on the site, once the API with the fault reports is deployed:

```bash
# gh variable set: a repository variable, read by CI each time the site is built
# -R: the repository; --body: the value
gh variable set REPORTS -R Floda-forsfarare/fff-site --body open
gh variable set REPORTS_API -R Floda-forsfarare/fff-site --body https://fff-api.flodaforsfarare.workers.dev
gh variable set TURNSTILE_SITE_KEY -R Floda-forsfarare/fff-site --body '<site key from the widget>'
```

Setting them deploys nothing: re-run the deploy jobs of the latest run on `main`, or push a new
commit. Then send a report from the page on both sites, see it in the list, the spreadsheet and
info@, and mark it "Dold".

## Day to day

- A signup's confirmation (by hand) or receipt (by card, once paid) is sent once its key step is
  done (at most 15 seconds, Parakey's time); a mail that fails is tried again at the hourly runs, at most two hours
  apart. One that cannot be sent after eight attempts (about eight
  hours) raises an alert in Grafana; so does anything else that needs a person.
- Every year, by the end of November: make the next season's access in Parakey, "Medlemmar
  {season}", like the last one (its lock, schedule and rights; valid from 1 December to New Year
  after the season, set in "Giltig mellan": a key has no dates of its own, so on an access without
  them it never ends), and the season's tab in the board's spreadsheet, "Anmälningar {season}". On
  1 December, when that season goes on sale, set `PARAKEY_ACCESS_ID` in `fff-api`'s
  `wrangler.jsonc` to the access's id and `GOOGLE_SHEET_TAB` to the new tab, and merge. A key goes to the access that is deployed and
  has no end of its own, so around the switch two kinds land on the wrong one. A new season's
  signup made between 00:00 on 1 December, when that season goes on sale, and the deploy gets its
  key on the old access, which ends at New Year: move it to the new access before 1 January, or the
  member is locked out. A card signup of the old season whose key is made after the deploy (paid
  late, or its payment heard late) gets its key on the new access, a year too long: move it to the
  old one. Moving means making the key by hand on the right access and removing the wrong one. A
  key made by hand has no alias tag, so the API cannot find it: give it the tag if Parakey lets
  you, or a later signup of that season at the same address gets a second key, to remove by hand.
  The tag is `floda-forsfarare-{season}-m` followed by the first 12 hex characters of the SHA-256 of
  the address, trimmed and in lower case (`keyNameForAddress` in `fff-api`'s `src/locks.ts`). Find both kinds by the season in the key's
  alias tag, or, if Parakey does not show it, in the spreadsheet under "Säsong" and "Nyckel till",
  in both seasons' tabs (a row goes to the tab deployed when it is written): the first kind by
  "Anmäld" (from 1 December to the deploy), the second by "Betald" (the day its payment was heard,
  on or after the deploy).
- Neon, Resend and Cloudflare each show their usage on their dashboard. If Resend's 100 a day is
  ever close, that is the time to look at a paid plan; the API's CPU time is the other limit to watch (above). Neon's free
  compute (100 CU-hours a month) holds because the API's cron runs hourly and the database sleeps
  in between, using about 15. Every ten minutes would use about 90, too close; every minute about
  180, and the database would stop for the rest of the month.
- Clubhouse keys: until "Clubhouse keys for everyone" is done, a new member's key is made by hand
  in Parakey. After that the API makes it (by card once paid, by hand at signup), and nobody makes
  it by hand as well, or there are two. The board removes by hand, in Parakey, the key of a member
  who leaves, and, with payment by hand, of a signup not paid by its date. A member who never got Parakey's
  invitation gets it again from the user's "Resend invitation" in Parakey's portal. A key Parakey refused raises an
  alert: make it by hand. One Parakey did not answer for in time raises an alert that it may not
  have been made: look in Parakey for a key on that address first, since the call may still have
  made it.
