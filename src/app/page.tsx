import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Space_Grotesk } from "next/font/google";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { QR_PATH } from "@/components/marketing/landing/qr-path";
import { APP_DESCRIPTION, APP_NAME, APP_SLOGAN, CONTACT_EMAIL, LEGAL_ENTITY } from "@/lib/brand";
import { features } from "@/lib/env";
import { computeBreakdown } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import { LIMITS, PRICES } from "@/lib/plans";
import "@/components/marketing/landing/landing.css";

// Landing layout follows Gumroad's (hairline header, outlined bento, one giant number), in Dulypaid colours.
// Styles live in landing.css, scoped to .lp, so nothing here leaks into the app.
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${APP_NAME} · Brand deals, GST invoices and payment reminders for Indian creators`,
  description: APP_DESCRIPTION,
  alternates: { canonical: "/" },
};

// The worked example: a ₹1,00,000 deal, 20% manager's cut, 18% GST, 10% TDS.
const DEAL = computeBreakdown({
  amount: 10_000_000,
  agencyFeeBps: 2000,
  agencyFeeMode: "DEDUCTED",
  tdsBps: 1000,
  gstBps: 1800,
  supplyType: "INTRA",
});

// 3D objects: modelled in Sculta, rendered in Blender (Cycles) on a transparent background.
const IMG = {
  tileA: { src: "/landing/3d/tile-a.png", width: 631, height: 640 },
  tileB: { src: "/landing/3d/tile-b.png", width: 622, height: 640 },
  coin: { src: "/landing/3d/coin.png", width: 582, height: 640 },
  chat: { src: "/landing/3d/chat.png", width: 553, height: 640 },
  calendar: { src: "/landing/3d/calendar.png", width: 525, height: 640 },
  invoice: { src: "/landing/3d/invoice.png", width: 582, height: 640 },
} as const;

const HERO_TILES = [
  { cls: "t1", img: IMG.tileA, sizes: "(max-width: 640px) 84px, 140px" },
  { cls: "t2", img: IMG.tileB, sizes: "226px" },
  { cls: "t3", img: IMG.tileB, sizes: "(max-width: 640px) 76px, 124px" },
  { cls: "t4", img: IMG.tileA, sizes: "(max-width: 640px) 104px, 196px" },
] as const;

export default function HomePage() {
  const billingLive = features.billing();
  const freeLine = billingLive ? "Free plan, ₹0 forever" : "Free during early access";
  const year = new Date().getFullYear();

  const faq: [string, string][] = [
    [
      `Is ${APP_NAME} free?`,
      billingLive
        ? `Yes. Free is ₹0 forever, with ${LIMITS.FREE.activeDeals} open deals and ${LIMITS.FREE.invoicesPerMonth} invoices a month. No card needed.`
        : "Yes. Free is ₹0 forever, and during early access everything in Pro is free too. No card needed.",
    ],
    [
      "How do brands pay me?",
      `Directly, by UPI or bank transfer from your pay link. ${APP_NAME} never holds your money or takes a commission.`,
    ],
    ["Do I need GST registration?", "No. Without it, invoices go out without GST and the GST dates stay hidden."],
    [
      "My manager takes a cut. Does that work?",
      "Yes. Add their cut to a deal and see what reaches you. On Pro, your manager can join your team.",
    ],
    ["Is my data safe?", "Your data is stored in India, in Mumbai. Nothing reaches a brand unless you press send."],
  ];

  return (
    <div className={`lp ${grotesk.variable}`}>
      <header className="top">
        <Link className="logo" href="/" aria-label={`${APP_NAME} home`}>
          <LogoMark size={32} />
          <Wordmark className="wm" />
        </Link>
        <nav className="nav" aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <Link className="login" href="/login">
          Log in
        </Link>
        <Link className="hcta" href="/login">
          Start free
        </Link>
      </header>

      <main>
        {/* ------------------------------------------------------------ Hero */}
        <section className="hero" aria-labelledby="hero-title">
          {HERO_TILES.map((t) => (
            <div key={t.cls} className={`tile ${t.cls}`} aria-hidden>
              <Pic img={t.img} sizes={t.sizes} eager />
            </div>
          ))}
          <div className="wrap hero-in">
            <h1 id="hero-title">
              Brand deals,
              <br />
              paid on time.
            </h1>
            <p className="sub">
              {APP_NAME} makes the GST invoice, gives the brand a pay link, and drafts every nudge until you&apos;re paid.
            </p>
            <div className="cta-row">
              <Link className="btn" href="/login">
                Start free
              </Link>
              <a className="tlink" href="#how">
                See how it works
              </a>
            </div>
            <TrustLine freeLine={freeLine} />
          </div>
        </section>

        {/* ------------------------------------------------------------ Bento */}
        <section className="wrap" aria-label={`What ${APP_NAME} does`}>
          <div className="bento">
            <article className="card k-a">
              <div className="col">
                <h2 className="h3">Send one pay link</h2>
              </div>
              <div className="col">
                <p>UPI, bank details and the PDF in one page. See when the brand opens it.</p>
              </div>

              <div
                className="win pay"
                role="img"
                aria-label={`Example pay link for invoice AK/26-27/003, ${formatINR(DEAL.invoiceTotal)}, overdue by 13 days`}
              >
                <WinBar />
                <div className="pay-b">
                  <div>
                    <div className="lbl">Invoice AK/26-27/003</div>
                    <div className="who">Aanya Kapoor to Glowkind</div>
                    <div className="lbl">Diwali glow edit</div>
                    <div className="amt num">{formatINR(DEAL.invoiceTotal)}</div>
                    <span className="chip c-late">Overdue by 13 days</span>
                    <div className="lbl" style={{ marginTop: 8 }}>
                      Due 6 Dec 2026
                    </div>
                  </div>
                  <div>
                    <div className="qr">
                      <svg viewBox="-1 -1 27 27" shapeRendering="crispEdges">
                        <path fill="#25170e" d={QR_PATH} />
                      </svg>
                    </div>
                    <div className="qr-c">Any UPI app</div>
                  </div>
                </div>
                <div className="pay-f">
                  <span className="mb">Download PDF</span>
                  <span className="mb dark">I&apos;ve paid</span>
                </div>
              </div>
              <div className="win act" aria-hidden>
                <ul>
                  <li>
                    <span className="dot" style={{ background: "var(--mari)" }} />
                    <span>
                      <b>Riya</b> opened your pay link
                    </span>
                  </li>
                  <li>
                    <span className="dot" style={{ background: "var(--paid)" }} />
                    <span>
                      <b>Riya</b> tapped I&apos;ve paid, with UTR
                    </span>
                  </li>
                </ul>
                <div className="act-f">
                  <span>Lands in your bank</span>
                  <strong className="num">{formatINR(DEAL.bankCredit)}</strong>
                </div>
              </div>
              <span className="sticker st-a">No commission</span>
            </article>

            <article className="card k-b">
              <div>
                <h2 className="h3">Every deal, at a glance</h2>
                <p>See what is sent, opened, overdue or paid.</p>
              </div>
              <div className="win list" role="img" aria-label="Example deal list">
                <WinBar />
                <DealRow name="Glowkind" value="₹94,400" chip="c-late" label="Overdue" />
                <DealRow name="Northpeak Audio" value="₹60,000" chip="c-due" label="Due 23 Dec" />
                <DealRow name="Paperfold" value="₹35,000" chip="c-paid" label="Paid" />
                <DealRow name="Zeno Fitness" value="₹1,50,000" chip="c-new" label="Creating" />
              </div>
            </article>

            <article className="card k-c">
              <h2 className="h3">Money goes straight to you</h2>
              <ul className="checks">
                <li>
                  <Tick pink />
                  Brands pay your UPI or bank directly.
                </li>
                <li>
                  <Tick pink />
                  No commission, on any plan.
                </li>
                <li>
                  <Tick pink />
                  Nothing reaches a brand until you press send.
                </li>
              </ul>
            </article>

            <article className="card k-d">
              <div className="col">
                <h2 className="h3">Brands come to you</h2>
              </div>
              <div className="col">
                <p>A free media kit page where brands send you inquiries.</p>
                <Link className="tlink" href="/c/aanya-demo">
                  See a sample media kit
                </Link>
              </div>
              <div className="note small" aria-hidden>
                dulypaid.in/c/aanya-demo
                <svg width="28" height="20" viewBox="0 0 28 20">
                  <path d="M2 4c8-4 18-2 22 10" fill="none" stroke="#25170e" strokeWidth="1.5" strokeLinecap="round" />
                  <path
                    d="M19 11l5 4 2-6"
                    fill="none"
                    stroke="#25170e"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="win kit" role="img" aria-label="Example media kit for Aanya Kapoor">
                <WinBar />
                <div className="kit-b">
                  <div className="kit-h">
                    <div className="av">AK</div>
                    <div>
                      <b>Aanya Kapoor</b>
                      <span>Beauty &amp; skincare · Mumbai</span>
                    </div>
                  </div>
                  <div className="thumbs">
                    <div className="th" style={{ background: "var(--pink-t)" }}>
                      <Pic img={IMG.coin} sizes="64px" />
                    </div>
                    <div className="th" style={{ background: "var(--teal-t)" }}>
                      <Pic img={IMG.chat} sizes="64px" />
                    </div>
                    <div className="th" style={{ background: "var(--mari-t)" }}>
                      <Pic img={IMG.calendar} sizes="64px" />
                    </div>
                  </div>
                  <span className="mb dark">Send an inquiry</span>
                </div>
              </div>
              <div className="win inq" aria-hidden>
                <div className="ib">
                  <span className="chip c-new">New inquiry</span>
                  <b>Sunday Brew</b>wants to talk about a deal.
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* ------------------------------------------------------------ The loop */}
        <section className="sec" id="how" aria-labelledby="how-title">
          <div className="wrap">
            <h2 className="h2" id="how-title">
              Payment kab aayega?
            </h2>
            <p className="lead">The question every creator asks. Here is the loop that answers it.</p>
            <div className="loop">
              <Pic img={IMG.coin} className="coin" sizes="(max-width: 640px) 116px, 176px" />
              {(["a1", "a2", "a3", "a4"] as const).map((a) => (
                <svg key={a} className={`arw ${a}`} viewBox="0 0 16 16" aria-hidden>
                  <path
                    d="M5 2l6 6-6 6"
                    fill="none"
                    stroke="#25170e"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ))}
              <div className="step s1">
                <span className="lb">Invoice</span>
                <p>Add brand, fee and due date. Get a GST invoice.</p>
              </div>
              <div className="step s2">
                <span className="lb">Pay link</span>
                <p>The brand gets UPI, bank details and the PDF.</p>
              </div>
              <div className="step s3">
                <span className="lb">Nudge</span>
                <p>Polite, then firm. You send it on WhatsApp or email.</p>
              </div>
              <div className="step s4">
                <span className="lb">Paid</span>
                <p>They tap I&apos;ve paid with a UTR. You see it land.</p>
              </div>
              <p className="back">Then round again for the next deal.</p>
            </div>
            <div className="after">
              <h2 className="h2">
                Add the deal once.
                <br />
                We do the remembering.
              </h2>
              <p>{APP_NAME} never messages a brand on its own. Every nudge waits for you to press send.</p>
              <Link className="btn" href="/login">
                Start free
              </Link>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ The money */}
        <section className="sec" style={{ paddingTop: 0 }} aria-label="What reaches your bank">
          <div className="wrap">
            <p className="giant num">{formatINR(DEAL.bankCredit)}</p>
            <p className="cap">
              What lands in Aanya&apos;s bank from a {formatINR(DEAL.amount)} deal. <span className="ex">Example</span>
            </p>
            <div className="mgrid">
              <MoneyStep
                tag="1 · The deal"
                body={`Glowkind agrees to ${formatINR(DEAL.amount)} for the Diwali glow edit.`}
                color="var(--mari)"
                sign="₹"
                value={formatINR(DEAL.amount)}
                caption="Deal value"
              />
              <MoneyStep
                tag="2 · Manager's cut"
                body={`Her manager keeps 20%, so Aanya's fee is ${formatINR(DEAL.taxable)}.`}
                color="var(--lilac)"
                sign="−"
                value={formatINR(-DEAL.agencyFee)}
                caption="Manager's cut, 20%"
              />
              <MoneyStep
                tag="3 · GST on top"
                body={`18% GST goes on top of the fee. The invoice says ${formatINR(DEAL.invoiceTotal)}.`}
                color="var(--teal)"
                sign="+"
                value={formatINR(DEAL.gst, { sign: true })}
                caption={`GST, 18% of ${formatINR(DEAL.taxable)}`}
              />
              <MoneyStep
                tag="4 · TDS held back"
                body="TDS is the 10% the brand keeps back. Aanya claims it back at tax time."
                color="var(--pink)"
                sign="−"
                value={formatINR(-DEAL.tds)}
                caption={`TDS, 10% of ${formatINR(DEAL.taxable)}`}
              />
            </div>
            <div
              className="card sum num"
              role="img"
              aria-label={`${formatINR(DEAL.invoiceTotal)} invoice minus ${formatINR(DEAL.tds)} TDS equals ${formatINR(DEAL.bankCredit)} in the bank`}
            >
              <span>{formatINR(DEAL.invoiceTotal)} invoice</span>
              <span>
                <span className="op">−</span>
                {formatINR(DEAL.tds)} TDS
              </span>
              <span>
                <span className="op">=</span>
                <strong>{formatINR(DEAL.bankCredit)} in the bank</strong>
              </span>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ Nudges and tax */}
        <section className="sec" style={{ paddingTop: 0 }} aria-labelledby="nudge-title">
          <div className="wrap">
            <h2 className="h2" id="nudge-title">
              Nudges and tax dates, handled.
            </h2>
            <div className="stag">
              <div className="colm">
                <div className="card txt">
                  <h3 className="h3">Nudges, written for you.</h3>
                  <p>Polite first, then firm. You send them on WhatsApp or email.</p>
                </div>
                <div className="card ill">
                  <div className="disc" style={{ background: "var(--pink)" }}>
                    <Pic img={IMG.chat} sizes="(max-width: 640px) 168px, 218px" />
                  </div>
                  <p className="bub b-tl">
                    Hi Riya, a gentle reminder about invoice <span className="nw">AK/26-27/003</span>.
                  </p>
                  <p className="bub b-br">It is now 13 days overdue. Please clear it today.</p>
                  <ExampleOnIll />
                </div>
              </div>
              <div className="colm">
                <div className="card ill">
                  <div className="disc" style={{ background: "var(--teal)" }}>
                    <Pic img={IMG.calendar} sizes="(max-width: 640px) 168px, 218px" />
                  </div>
                  <p className="bub b-tl">Northpeak Audio pays on 23 Dec.</p>
                  <p className="bub b-br">Advance tax due 15 Mar.</p>
                  <ExampleOnIll />
                </div>
                <div className="card txt">
                  <h3 className="h3">Every tax date, on one calendar.</h3>
                  <p>GST returns, TDS and advance tax, with a reminder before each.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ Pricing */}
        <section className="sec" style={{ paddingTop: 0 }} id="pricing" aria-labelledby="pricing-title">
          <div className="wrap">
            <h2 className="h2" id="pricing-title">
              {billingLive ? "Simple pricing. Free to start." : "Free while we're in early access."}
            </h2>
            <p className="lead">Free is ₹0 forever. Pro is for a full calendar of deals.</p>
            <div className="plans">
              <div className="card plan">
                <div className="pn">Free</div>
                <div className="price">
                  <b className="num">₹0</b>
                  <span className="muted">forever</span>
                </div>
                <ul className="checks">
                  {[
                    `${LIMITS.FREE.activeDeals} open deals at a time`,
                    `${LIMITS.FREE.invoicesPerMonth} GST invoices a month`,
                    "Pay links and reminders",
                    "Tax calendar and media kit",
                    "No card needed",
                  ].map((l) => (
                    <li key={l}>
                      <Tick />
                      {l}
                    </li>
                  ))}
                </ul>
                <Link className="btn" href="/login">
                  Start free
                </Link>
              </div>
              <div className="card plan pro">
                {!billingLive && <span className="sticker st-p">Free in early access</span>}
                <div className="pn">Pro</div>
                <div className="price">
                  <b className="num">{formatINR(PRICES.monthly)}</b>
                  <span className="muted">a month, or {formatINR(PRICES.yearly)} a year</span>
                </div>
                <ul className="checks">
                  {[
                    "Unlimited deals and invoices",
                    "Invoices and nudges emailed for you",
                    "Files and contracts on every deal",
                    "Your manager and CA on the team",
                  ].map((l) => (
                    <li key={l}>
                      <Tick pink />
                      {l}
                    </li>
                  ))}
                </ul>
                <Link className="btn" href="/login">
                  {billingLive ? "Start free" : "Try Pro free"}
                </Link>
              </div>
            </div>
            <p className="fine">Prices exclude GST. Cancel any time.</p>
          </div>
        </section>

        {/* ------------------------------------------------------------ FAQ */}
        <section className="sec" style={{ paddingTop: 0 }} id="faq" aria-labelledby="faq-title">
          <div className="wrap">
            <h2 className="h2" id="faq-title">
              Good questions.
            </h2>
            <div className="faq">
              {faq.map(([q, a], i) => (
                <details key={q} open={i === 0}>
                  <summary>
                    {q}
                    <span className="pl" aria-hidden>
                      <svg width="14" height="14" viewBox="0 0 14 14">
                        <path d="M7 1v12M1 7h12" stroke="#25170e" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    </span>
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ Closing */}
        <section className="sec close" style={{ paddingTop: 0 }} aria-labelledby="close-title">
          <div className="wrap">
            <h2 className="h2" id="close-title">
              Send the invoice.
              <br />
              Get paid on time.
            </h2>
            <div className="cta-row">
              <Link className="btn" href="/login">
                Start free
              </Link>
            </div>
            <TrustLine freeLine={freeLine} />
          </div>
          <div className="scene" aria-hidden>
            <div className="orb o1">
              <Pic img={IMG.invoice} sizes="(max-width: 640px) 92px, 170px" />
            </div>
            <div className="orb o2">
              <Pic img={IMG.chat} sizes="(max-width: 640px) 92px, 170px" />
            </div>
            <div className="orb o3">
              <Pic img={IMG.coin} sizes="(max-width: 640px) 92px, 170px" />
            </div>
            <div className="orb o4">
              <Pic img={IMG.calendar} sizes="(max-width: 640px) 92px, 170px" />
            </div>
            <div className="ground" />
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <div className="fgrid">
            <div>
              <p className="h2">{APP_SLOGAN}</p>
              <div className="fcta">
                <Link className="btn" href="/login">
                  Start free
                </Link>
                <span>{billingLive ? "Free plan, no card." : "Free during early access. No card."}</span>
              </div>
            </div>
            <div>
              <h2 className="fh">Product</h2>
              <ul>
                <li>
                  <a href="#how">How it works</a>
                </li>
                <li>
                  <a href="#pricing">Pricing</a>
                </li>
                <li>
                  <a href="#faq">FAQ</a>
                </li>
                <li>
                  <Link href="/c/aanya-demo">Sample media kit</Link>
                </li>
                <li>
                  <Link href="/login">Log in</Link>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="fh">Company</h2>
              <ul>
                <li>
                  <Link href="/contact">Contact</Link>
                </li>
                <li>
                  <Link href="/privacy">Privacy</Link>
                </li>
                <li>
                  <Link href="/terms">Terms</Link>
                </li>
                <li>
                  <Link href="/refunds">Refunds</Link>
                </li>
                <li>
                  <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                </li>
              </ul>
            </div>
          </div>
          <p className="disc-note">
            {APP_NAME} is not a bank, payment app or tax adviser. Brands pay you directly; we never hold your money. Tax
            figures are the standard arithmetic for your records; confirm anything unusual with your CA.
          </p>
          <div className="fbot">
            <div className="fl">
              <LogoMark size={24} />© {year} {LEGAL_ENTITY}
            </div>
            <div>Data stored in India (Mumbai)</div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function WinBar() {
  return (
    <div className="bar">
      <i />
      <i />
      <i />
      <span className="ex">Example</span>
    </div>
  );
}

function TrustLine({ freeLine }: { freeLine: string }) {
  return (
    <p className="trust">
      <span className="nw">{freeLine}</span> · <span className="nw">No card</span> ·{" "}
      <span className="nw">Made for Indian tax</span>
    </p>
  );
}

function DealRow({ name, value, chip, label }: { name: string; value: string; chip: string; label: string }) {
  return (
    <div className="row">
      <span className="n">{name}</span>
      <span className="v num">{value}</span>
      <span className={`chip ${chip}`}>{label}</span>
    </div>
  );
}

function Tick({ pink }: { pink?: boolean }) {
  return (
    <svg className="ck" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="10.5" fill={pink ? "#ff4f8b" : "#fffdf9"} stroke="#25170e" strokeWidth="1.5" />
      <path
        d="M7.5 12.3l3 3 6-6.3"
        fill="none"
        stroke="#25170e"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MoneyStep(p: { tag: string; body: string; color: string; sign: string; value: string; caption: string }) {
  return (
    <div>
      <div className="card mcard">
        <div className="tag">{p.tag}</div>
        <p>{p.body}</p>
      </div>
      <div className="who-row">
        <span className="circ" style={{ background: p.color }}>
          {p.sign}
        </span>
        <div>
          <b className="num">{p.value}</b>
          <span>{p.caption}</span>
        </div>
      </div>
    </div>
  );
}

function ExampleOnIll() {
  return (
    <span className="ex" style={{ top: "auto", bottom: 104, right: "auto", left: 24 }}>
      Example
    </span>
  );
}

function Pic({
  img,
  sizes,
  className,
  eager,
}: {
  img: { src: string; width: number; height: number };
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    <Image
      src={img.src}
      width={img.width}
      height={img.height}
      sizes={sizes}
      alt=""
      className={className}
      loading={eager ? "eager" : undefined}
    />
  );
}
