/**
 * Demo data: a GST-registered creator in Maharashtra with a realistic year of
 * brand deals, invoices, payments, TDS, filings, affiliate links and a media kit.
 * Every date is relative to today, so the reminders always have something to say.
 *
 *   SEED_EMAIL=you@example.com pnpm db:seed
 *
 * Idempotent: it replaces the workspace with handle SEED_HANDLE (default "aanya-demo").
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { computeBreakdown, invoiceTotals } from "../src/lib/finance";
import { addDays, fyOf, isoToDate, startOfMonth, addMonths, todayISO } from "../src/lib/dates";
import { formatInvoiceNumber } from "../src/lib/invoice-number";

const prisma = new PrismaClient();
const EMAIL = (process.env.SEED_EMAIL ?? "demo@example.com").toLowerCase();
const HANDLE = process.env.SEED_HANDLE ?? "aanya-demo";
const T = todayISO();
const d = (offset: number) => isoToDate(addDays(T, offset));
const L = (rupees: number) => Math.round(rupees * 100);

const CH = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function gstin(state: string, pan: string, entity = "1"): string {
  const base = `${state}${pan}${entity}Z`;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = CH.indexOf(base[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return base + CH[(36 - (sum % 36)) % 36];
}

async function main() {
  const user =
    (await prisma.user.findUnique({ where: { email: EMAIL } })) ??
    (await prisma.user.create({ data: { email: EMAIL, name: "Aanya Kapoor" } }));

  await prisma.workspace.deleteMany({ where: { handle: HANDLE } });

  const ws = await prisma.workspace.create({
    data: {
      name: "Aanya Kapoor",
      handle: HANDLE,
      legalName: "Aanya Kapoor",
      pan: "ABCPK1234F",
      gstRegistered: true,
      gstin: gstin("27", "ABCPK1234F"),
      gstFrequency: "MONTHLY",
      stateCode: "27",
      addressLine1: "402, Sea Breeze Apartments, Carter Road",
      addressLine2: "Bandra West",
      city: "Mumbai",
      pincode: "400050",
      businessEmail: EMAIL,
      phone: "+91 98200 12345",
      msmeRegistered: true,
      udyamNumber: "UDYAM-MH-19-0123456",
      invoicePrefix: "AK",
      signatoryName: "Aanya Kapoor",
      bankName: "HDFC Bank, Bandra West",
      bankAccountName: "Aanya Kapoor",
      bankAccountNumber: "50100123456789",
      bankIfsc: "HDFC0000123",
      upiId: "aanya@okhdfcbank",
      agencyName: "Northstar Talent",
      defaultAgencyFeeBps: 2000,
      defaultTdsPreset: "PROFESSIONAL_10",
      defaultTdsBps: 1000,
      defaultTermsDays: 45,
      defaultTermsFrom: "GO_LIVE",
      publicEnabled: true,
      bio: "Skincare, slow travel and honest reviews. 23. Mumbai. I make the kind of content I'd want to watch on a Sunday.",
      niches: ["Skincare", "Travel", "Lifestyle"],
      location: "Mumbai",
      languages: ["English", "Hindi"],
      contactEmail: EMAIL,
      createdAt: d(-200),
      onboardedAt: d(-200),
      memberships: { create: { userId: user.id, role: "OWNER" } },
    },
  });

  const brand = (name: string, state: string, pan: string, extra: Partial<Prisma.BrandUncheckedCreateInput> = {}) =>
    prisma.brand.create({
      data: {
        workspaceId: ws.id,
        name,
        stateCode: state,
        gstin: state === "96" ? null : gstin(state, pan),
        legalName: extra.legalName ?? `${name} Private Limited`,
        city: extra.city,
        address: extra.address,
        showOnMediaKit: true,
        ...extra,
      },
    });

  const glowkind = await brand("Glowkind", "27", "AAGCG1234K", { city: "Mumbai", address: "Unit 7, Kamala Mills, Lower Parel", industry: "Beauty" });
  const northpeak = await brand("Northpeak Audio", "29", "AAHCN5678L", { city: "Bengaluru", address: "14th Main, HSR Layout", industry: "Electronics" });
  const kettle = await brand("Kettle & Co", "27", "AAICK2345M", { city: "Pune", address: "Baner Road", industry: "Food & beverage" });
  const masala = await brand("Masala Box", "07", "AAJCM3456N", { city: "New Delhi", address: "Okhla Phase III", industry: "Food" });
  const zeno = await brand("Zeno Fitness", "33", "AAKCZ4567P", { city: "Chennai", address: "Anna Salai", industry: "Fitness" });
  const paperfold = await brand("Paperfold", "24", "AALCP5678Q", { city: "Ahmedabad", address: "SG Highway", industry: "Stationery" });
  const lumen = await brand("Lumen Travel", "96", "", { legalName: "Lumen Travel Pte Ltd", city: "Singapore", address: "8 Marina View", industry: "Travel" });
  const brew = await brand("Sunday Brew", "29", "AAMCS6789R", { city: "Bengaluru", industry: "Coffee", showOnMediaKit: false });

  await prisma.brandContact.createMany({
    data: [
      { brandId: glowkind.id, name: "Riya Mehta", email: "riya@glowkind.example", role: "Brand manager", isBilling: true },
      { brandId: northpeak.id, name: "Arjun Rao", email: "arjun@northpeak.example", role: "Influencer marketing", isBilling: true },
      { brandId: zeno.id, name: "Kavya Iyer", email: "kavya@zeno.example", role: "Marketing lead", isBilling: true },
      { brandId: lumen.id, name: "Mei Tan", email: "mei@lumen.example", role: "Partnerships", isBilling: true },
    ],
  });

  type DealSpec = {
    brandId: string;
    brandState: string;
    title: string;
    stage: Prisma.DealCreateInput["stage"];
    amount: number;
    booked: number;
    goLive: number | null;
    platforms: Prisma.DealCreateInput["platforms"];
    deliverables: { type: Prisma.DeliverableCreateInput["type"]; platform: Prisma.DeliverableCreateInput["platform"]; quantity: number; status: Prisma.DeliverableCreateInput["status"]; draftDue?: number; submitted?: number; goLive?: number; wentLive?: number }[];
    invoice?: { issued: number; due: number };
    payments?: { on: number; share: number; tds: boolean; tdsStatus?: "PENDING" | "CONFIRMED" }[];
    agency?: boolean;
    exclusivity?: number;
    terms?: number;
  };

  const specs: DealSpec[] = [
    {
      brandId: glowkind.id, brandState: "27", title: "Diwali glow edit", stage: "DELIVERED", amount: L(100000), booked: -75, goLive: -57,
      platforms: ["INSTAGRAM"],
      deliverables: [
        { type: "REEL", platform: "INSTAGRAM", quantity: 1, status: "LIVE", wentLive: -57 },
        { type: "STORY", platform: "INSTAGRAM", quantity: 2, status: "LIVE", wentLive: -57 },
      ],
      invoice: { issued: -56, due: -12 }, agency: true, exclusivity: 4,
    },
    {
      brandId: northpeak.id, brandState: "29", title: "Earbuds launch reel", stage: "DELIVERED", amount: L(60000), booked: -60, goLive: -40,
      platforms: ["INSTAGRAM", "YOUTUBE"],
      deliverables: [
        { type: "REEL", platform: "INSTAGRAM", quantity: 1, status: "LIVE", wentLive: -40 },
        { type: "SHORT", platform: "YOUTUBE", quantity: 1, status: "LIVE", wentLive: -40 },
      ],
      invoice: { issued: -39, due: 5 }, agency: true,
    },
    {
      brandId: kettle.id, brandState: "27", title: "Monsoon chai series", stage: "DELIVERED", amount: L(45000), booked: -30, goLive: -10,
      platforms: ["INSTAGRAM"],
      deliverables: [{ type: "CAROUSEL", platform: "INSTAGRAM", quantity: 2, status: "LIVE", wentLive: -10 }],
      invoice: { issued: -9, due: 35 }, agency: false,
    },
    {
      brandId: masala.id, brandState: "07", title: "Festive hamper unboxing", stage: "DELIVERED", amount: L(80000), booked: -25, goLive: -6,
      platforms: ["INSTAGRAM"],
      deliverables: [
        { type: "REEL", platform: "INSTAGRAM", quantity: 1, status: "LIVE", wentLive: -6 },
        { type: "STORY", platform: "INSTAGRAM", quantity: 3, status: "LIVE", wentLive: -6 },
      ],
      agency: true,
    },
    {
      brandId: zeno.id, brandState: "33", title: "30-day strength challenge", stage: "IN_PRODUCTION", amount: L(150000), booked: -14, goLive: 12,
      platforms: ["INSTAGRAM", "YOUTUBE"],
      deliverables: [
        { type: "REEL", platform: "INSTAGRAM", quantity: 1, status: "DRAFTING", draftDue: 3, goLive: 12 },
        { type: "REEL", platform: "INSTAGRAM", quantity: 1, status: "SUBMITTED", submitted: -4, goLive: 9 },
        { type: "INTEGRATION", platform: "YOUTUBE", quantity: 1, status: "APPROVED", goLive: 1 },
      ],
      agency: true,
    },
    {
      brandId: paperfold.id, brandState: "24", title: "Back to school picks", stage: "CLOSED", amount: L(35000), booked: -150, goLive: -135,
      platforms: ["INSTAGRAM"],
      deliverables: [{ type: "POST", platform: "INSTAGRAM", quantity: 2, status: "LIVE", wentLive: -135 }],
      invoice: { issued: -134, due: -90 },
      payments: [{ on: -95, share: 1, tds: true, tdsStatus: "PENDING" }],
      agency: false,
    },
    {
      brandId: lumen.id, brandState: "96", title: "Bali slow-travel vlog", stage: "DELIVERED", amount: L(200000), booked: -45, goLive: -20,
      platforms: ["YOUTUBE"],
      deliverables: [{ type: "INTEGRATION", platform: "YOUTUBE", quantity: 1, status: "LIVE", wentLive: -20 }],
      invoice: { issued: -19, due: 25 },
      payments: [{ on: -15, share: 0.5, tds: false }],
      agency: false, terms: 45,
    },
    {
      brandId: glowkind.id, brandState: "27", title: "Summer SPF launch", stage: "CLOSED", amount: L(75000), booked: -190, goLive: -175,
      platforms: ["INSTAGRAM"],
      deliverables: [{ type: "REEL", platform: "INSTAGRAM", quantity: 1, status: "LIVE", wentLive: -175 }],
      invoice: { issued: -174, due: -130 },
      payments: [{ on: -126, share: 1, tds: true, tdsStatus: "CONFIRMED" }],
      agency: true,
    },
    {
      brandId: brew.id, brandState: "29", title: "Cold brew launch", stage: "NEGOTIATING", amount: L(40000), booked: -2, goLive: 25,
      platforms: ["INSTAGRAM"], deliverables: [], agency: false,
    },
  ];

  // Invoices are numbered in issue order within each FY.
  const seqByFy = new Map<string, number>();
  const issued = specs.filter((s) => s.invoice).sort((a, b) => a.invoice!.issued - b.invoice!.issued);
  const numberFor = new Map<DealSpec, string>();
  for (const s of issued) {
    const fy = fyOf(addDays(T, s.invoice!.issued));
    const n = (seqByFy.get(fy) ?? 0) + 1;
    seqByFy.set(fy, n);
    numberFor.set(s, formatInvoiceNumber(ws.invoicePrefix, fy, n));
  }

  const seller = {
    name: ws.name, legalName: ws.legalName, gstin: ws.gstin, pan: ws.pan, addressLine1: ws.addressLine1, addressLine2: ws.addressLine2,
    city: ws.city, pincode: ws.pincode, stateCode: ws.stateCode, email: ws.businessEmail, phone: ws.phone, udyamNumber: ws.udyamNumber,
    msmeRegistered: true, bankName: ws.bankName, bankAccountName: ws.bankAccountName, bankAccountNumber: ws.bankAccountNumber,
    bankIfsc: ws.bankIfsc, upiId: ws.upiId, signatoryName: ws.signatoryName,
  };
  const brands = await prisma.brand.findMany({ where: { workspaceId: ws.id } });

  for (const s of specs) {
    const supply = s.brandState === "96" ? "EXPORT" : s.brandState === "27" ? "INTRA" : "INTER";
    const deal = await prisma.deal.create({
      data: {
        workspaceId: ws.id,
        brandId: s.brandId,
        title: s.title,
        stage: s.stage,
        platforms: s.platforms,
        amount: s.amount,
        agencyFeeBps: s.agency ? 2000 : 0,
        agencyName: s.agency ? "Northstar Talent" : null,
        tdsPreset: supply === "EXPORT" ? "NONE" : "PROFESSIONAL_10",
        tdsBps: supply === "EXPORT" ? 0 : 1000,
        supplyType: supply,
        paymentTermsDays: s.terms ?? 45,
        termsFrom: "GO_LIVE",
        bookedOn: d(s.booked),
        goLiveOn: s.goLive !== null ? d(s.goLive) : null,
        exclusivityUntil: s.exclusivity !== undefined ? d(s.exclusivity) : null,
        closedAt: s.stage === "CLOSED" ? d(-80) : null,
        source: "MANUAL",
        createdAt: d(s.booked),
        notes: s.title === "Diwali glow edit" ? "Tag @glowkind, use #GlowkindDiwali. No competitor products in frame. Script approval 2 days before." : null,
      },
    });
    await prisma.activity.create({
      data: { workspaceId: ws.id, dealId: deal.id, actor: "Aanya", type: "create", message: `Deal created`, createdAt: d(s.booked) },
    });
    for (const [i, v] of s.deliverables.entries()) {
      await prisma.deliverable.create({
        data: {
          workspaceId: ws.id,
          dealId: deal.id,
          type: v.type,
          platform: v.platform,
          quantity: v.quantity,
          status: v.status,
          sortOrder: i,
          draftDueOn: v.draftDue !== undefined ? d(v.draftDue) : null,
          submittedOn: v.submitted !== undefined ? d(v.submitted) : null,
          goLiveOn: v.goLive !== undefined ? d(v.goLive) : v.wentLive !== undefined ? d(v.wentLive) : null,
          wentLiveOn: v.wentLive !== undefined ? d(v.wentLive) : null,
          liveUrl: v.status === "LIVE" ? "https://www.instagram.com/" : null,
        },
      });
    }

    if (s.invoice) {
      const b = computeBreakdown({
        amount: s.amount,
        agencyFeeBps: s.agency ? 2000 : 0,
        agencyFeeMode: "DEDUCTED",
        tdsBps: supply === "EXPORT" ? 0 : 1000,
        gstBps: 1800,
        supplyType: supply,
      });
      const t = invoiceTotals(b.taxable, 1800, supply, supply === "EXPORT" ? 0 : 1000);
      const number = numberFor.get(s)!;
      const issueIso = addDays(T, s.invoice.issued);
      const br = brands.find((x) => x.id === s.brandId)!;
      const inv = await prisma.invoice.create({
        data: {
          workspaceId: ws.id,
          dealId: deal.id,
          brandId: s.brandId,
          number,
          fy: fyOf(issueIso),
          seq: Number(number.split("/").pop()),
          status: "SENT",
          issueOn: isoToDate(issueIso),
          dueOn: d(s.invoice.due),
          supplyType: supply,
          placeOfSupply: s.brandState,
          seller,
          buyer: { name: br.name, legalName: br.legalName, gstin: br.gstin, address: br.address, city: br.city, pincode: br.pincode, stateCode: br.stateCode },
          taxable: b.taxable,
          gstBps: supply === "EXPORT" ? 0 : 1800,
          cgst: t.cgst,
          sgst: t.sgst,
          igst: t.igst,
          total: t.total,
          tdsBps: supply === "EXPORT" ? 0 : 1000,
          tdsExpected: t.tdsExpected,
          sentAt: d(s.invoice.issued),
          sentTo: "accounts@brand.example",
          notes: "Thank you for the collaboration. Kindly share the TDS certificate (Form 16A) once deposited.",
          items: {
            create: [
              {
                description: `Brand collaboration: ${s.title}`,
                sac: "998361",
                quantity: 1,
                rate: b.taxable,
                amount: b.taxable,
              },
            ],
          },
        },
      });
      let settled = 0;
      for (const p of s.payments ?? []) {
        const tds = p.tds ? Math.round(t.tdsExpected * p.share) : 0;
        const amount = Math.round(t.total * p.share) - tds;
        settled += amount + tds;
        await prisma.payment.create({
          data: {
            workspaceId: ws.id,
            dealId: deal.id,
            invoiceId: inv.id,
            receivedOn: d(p.on),
            amount,
            tdsDeducted: tds,
            mode: "BANK_TRANSFER",
            reference: `HDFCN${String(Math.abs(p.on)).padStart(4, "0")}88123`,
            tdsStatus: tds > 0 ? (p.tdsStatus ?? "PENDING") : "NONE",
            tdsConfirmedOn: p.tdsStatus === "CONFIRMED" ? d(p.on + 70) : null,
            tdsCertificate: p.tdsStatus === "CONFIRMED",
          },
        });
      }
      await prisma.invoice.update({
        where: { id: inv.id },
        data: { settled, paidAt: t.total - settled <= 100 ? d(s.payments?.[s.payments.length - 1]?.on ?? 0) : null },
      });
    }
  }

  for (const [fy, n] of seqByFy) {
    await prisma.invoiceCounter.create({ data: { workspaceId: ws.id, fy, lastSeq: n } });
  }

  // Returns filed up to two months back; last month's GSTR-3B left open on purpose.
  const lastMonth = addMonths(startOfMonth(T), -1).slice(0, 7);
  for (let m = -7; m <= -1; m++) {
    const key = addMonths(startOfMonth(T), m).slice(0, 7);
    if (fyOf(`${key}-01`) !== fyOf(T) && m < -6) continue;
    await prisma.taxFiling.create({
      data: { workspaceId: ws.id, kind: "GSTR1", period: key, dueOn: isoToDate(`${addMonths(`${key}-01`, 1).slice(0, 7)}-11`), filedOn: isoToDate(`${addMonths(`${key}-01`, 1).slice(0, 7)}-10`) },
    });
    if (key !== lastMonth) {
      await prisma.taxFiling.create({
        data: { workspaceId: ws.id, kind: "GSTR3B", period: key, dueOn: isoToDate(`${addMonths(`${key}-01`, 1).slice(0, 7)}-20`), filedOn: isoToDate(`${addMonths(`${key}-01`, 1).slice(0, 7)}-18`) },
      });
    }
  }
  const fy = fyOf(T);
  const fyStart = Number(fy.slice(0, 4));
  await prisma.fyPlan.create({ data: { workspaceId: ws.id, fy, estimatedTax: L(180000) } });
  for (const [i, date] of [`${fyStart}-06-15`, `${fyStart}-09-15`].entries()) {
    if (date < T) {
      await prisma.taxFiling.create({
        data: { workspaceId: ws.id, kind: "ADVANCE_TAX", period: `${fy}-I${i + 1}`, dueOn: isoToDate(date), filedOn: isoToDate(addDays(date, -1)), amount: i === 0 ? L(27000) : L(54000), reference: `ITNS280-${i + 1}0321` },
      });
    }
  }

  // Expenses
  await prisma.expense.createMany({
    data: [
      { workspaceId: ws.id, spentOn: d(-160), category: "EQUIPMENT", vendor: "Croma", description: "Sony ZV-E10 II + lens", amount: L(94990), gstAmount: L(14490) },
      { workspaceId: ws.id, spentOn: d(-40), category: "TEAM", vendor: "Rahul (editor)", description: "Editing, 6 reels", amount: L(18000), gstAmount: 0 },
      { workspaceId: ws.id, spentOn: d(-20), category: "SOFTWARE", vendor: "Adobe", description: "Creative Cloud, monthly", amount: L(4230), gstAmount: L(645) },
      { workspaceId: ws.id, spentOn: d(-22), category: "TRAVEL", vendor: "IndiGo", description: "Mumbai to Bali, Lumen vlog", amount: L(38500), gstAmount: L(1833) },
      { workspaceId: ws.id, spentOn: d(-12), category: "PROFESSIONAL", vendor: "Mehta & Co, CA", description: "GST filings, quarterly retainer", amount: L(9440), gstAmount: L(1440) },
    ],
  });

  // Affiliates
  const amazon = await prisma.affiliateProgram.create({
    data: { workspaceId: ws.id, name: "Amazon Associates", network: "AMAZON", commission: "Up to 9% by category", cookieDays: 1, payoutThreshold: L(1000), dashboardUrl: "https://affiliate-program.amazon.in" },
  });
  const earnkaro = await prisma.affiliateProgram.create({
    data: { workspaceId: ws.id, name: "EarnKaro (Myntra, Nykaa)", network: "EARNKARO", commission: "Varies by store", payoutThreshold: L(10), dashboardUrl: "https://earnkaro.com" },
  });
  const links = [
    { programId: amazon.id, title: "My camera kit", url: "https://www.amazon.in/", slug: "aanya-camera", clicks: 1284 },
    { programId: earnkaro.id, title: "Skincare I actually use", url: "https://www.myntra.com/", slug: "aanya-skin", clicks: 2311, couponCode: "AANYA10" },
    { programId: amazon.id, title: "Travel essentials", url: "https://www.amazon.in/", slug: "aanya-travel", clicks: 642 },
  ];
  for (const [i, l] of links.entries()) {
    const link = await prisma.affiliateLink.create({ data: { workspaceId: ws.id, sortOrder: i, lastClickAt: new Date(), ...l } });
    for (let day = -13; day <= 0; day++) {
      await prisma.linkClickDay.create({
        data: { linkId: link.id, day: d(day), clicks: Math.max(0, Math.round((l.clicks / 90) * (0.6 + ((day * 37 + i * 11) % 10) / 12))) },
      });
    }
  }
  for (let m = -5; m <= -1; m++) {
    const month = isoToDate(addMonths(startOfMonth(T), m));
    await prisma.affiliateEarning.create({
      data: { workspaceId: ws.id, programId: amazon.id, month, amount: L(3200 + Math.abs(m) * 410), orders: 40 + Math.abs(m) * 3, status: m <= -3 ? "PAID" : m === -2 ? "APPROVED" : "PENDING", paidOn: m <= -3 ? isoToDate(addMonths(startOfMonth(T), m + 2)) : null },
    });
    await prisma.affiliateEarning.create({
      data: { workspaceId: ws.id, programId: earnkaro.id, month, amount: L(5400 + Math.abs(m) * 620), orders: 70 + Math.abs(m) * 5, status: m <= -2 ? "PAID" : "PENDING", paidOn: m <= -2 ? isoToDate(addMonths(startOfMonth(T), m + 1)) : null },
    });
  }

  // Media kit
  await prisma.socialProfile.createMany({
    data: [
      { workspaceId: ws.id, platform: "INSTAGRAM", handle: "aanya.kapoor", url: "https://instagram.com/", followers: 412000, avgViews: 185000, engagementBps: 480, sortOrder: 0 },
      { workspaceId: ws.id, platform: "YOUTUBE", handle: "AanyaKapoor", url: "https://youtube.com/", followers: 186000, avgViews: 64000, sortOrder: 1 },
    ],
  });
  await prisma.rateCardItem.createMany({
    data: [
      { workspaceId: ws.id, title: "Instagram Reel", platform: "INSTAGRAM", price: L(60000), sortOrder: 0 },
      { workspaceId: ws.id, title: "Story set (3 frames)", platform: "INSTAGRAM", price: L(18000), sortOrder: 1 },
      { workspaceId: ws.id, title: "YouTube integration (60-90s)", platform: "YOUTUBE", price: L(120000), sortOrder: 2 },
      { workspaceId: ws.id, title: "Barter (products only)", note: "Only for brands I already use", price: 0, sortOrder: 3 },
    ],
  });

  console.log(`Seeded "${ws.name}" (${HANDLE}) for ${EMAIL}: ${specs.length} deals, ${issued.length} invoices.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
