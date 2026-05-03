import { encrypt } from "./encryption";
import {
  agentPreferencesTable,
  attentionEarningsTable,
  attentionRulesTable,
  db,
  earningEventsTable,
  marketplaceListingsTable,
  payoutMethodsTable,
  payoutsTable,
  pool,
  usersTable,
  vaultActivityTable,
  vaultConnectionsTable,
} from "./index";
import { eq } from "drizzle-orm";

async function seed() {
  console.log("Seeding The Anti-Platform demo data…");

  // 1. Demo user (idempotent on email)
  const email = "ada@anti-platform.dev";
  const existing = await db.select().from(usersTable);
  if (existing.length > 0) {
    console.log(`Database already has ${existing.length} user(s); wiping demo data…`);
    // Cascade deletes will clean up child tables.
    await db.delete(usersTable);
  }

  const [user] = await db
    .insert(usersTable)
    .values({ email, displayName: "Ada Sovereign" })
    .returning();
  console.log(`User: ${user.displayName} <${user.email}>`);

  // 2. Vault connections
  const connections = await db
    .insert(vaultConnectionsTable)
    .values([
      {
        userId: user.id,
        platform: "google",
        accountLabel: "ada@gmail.com",
        status: "connected",
        dataPointsCount: 18432,
      },
      {
        userId: user.id,
        platform: "twitter",
        accountLabel: "@ada_sovereign",
        status: "connected",
        dataPointsCount: 5210,
      },
    ])
    .returning();

  // 3. Vault activity events
  const now = Date.now();
  const minutes = (m: number) => new Date(now - m * 60_000);
  await db.insert(vaultActivityTable).values([
    {
      userId: user.id,
      connectionId: connections[0].id,
      platform: "google",
      eventType: "connected",
      message: "Connected Google account. 18,432 data points imported.",
      createdAt: minutes(60 * 24 * 3),
    },
    {
      userId: user.id,
      connectionId: connections[1].id,
      platform: "twitter",
      eventType: "connected",
      message: "Connected X / Twitter account.",
      createdAt: minutes(60 * 24 * 2),
    },
    {
      userId: user.id,
      connectionId: connections[0].id,
      platform: "google",
      eventType: "sync",
      message: "Daily sync complete. 142 new data points.",
      createdAt: minutes(60 * 6),
    },
    {
      userId: user.id,
      platform: "marketplace",
      eventType: "data_sold",
      message: "Anonymized purchase history sold to Acme Research for $4.20.",
      createdAt: minutes(60 * 2),
    },
    {
      userId: user.id,
      platform: "attention",
      eventType: "rule_triggered",
      message: 'Rule "Work hours quiet" blocked 7 ad requests.',
      createdAt: minutes(45),
    },
  ]);

  // 4. Attention rules
  await db.insert(attentionRulesTable).values([
    {
      userId: user.id,
      name: "Work hours quiet",
      context: "weekdays 9am-6pm",
      action: "block",
      priceCents: 0,
      active: true,
    },
    {
      userId: user.id,
      name: "Evening premium",
      context: "weekdays after 7pm",
      action: "charge",
      priceCents: 250,
      active: true,
    },
    {
      userId: user.id,
      name: "Weekend deep work",
      context: "saturday-sunday mornings",
      action: "block",
      priceCents: 0,
      active: true,
    },
    {
      userId: user.id,
      name: "Always allow family",
      context: "contacts:family",
      action: "allow",
      priceCents: 0,
      active: true,
    },
    {
      userId: user.id,
      name: "Recruiter inbox",
      context: "category:recruiting",
      action: "charge",
      priceCents: 1000,
      active: false,
    },
  ]);

  // 5. Marketplace listings
  const listings = await db.insert(marketplaceListingsTable).values([
    {
      userId: user.id,
      category: "purchase-history",
      terms: "Anonymized, aggregated, 90-day rolling window. No PII.",
      priceCents: 420,
      active: true,
      dataSoldCount: 17,
      revenueCents: 7140,
    },
    {
      userId: user.id,
      category: "browsing-interests",
      terms: "Top 20 interest categories, refreshed weekly. Opt-in advertisers only.",
      priceCents: 199,
      active: true,
      dataSoldCount: 42,
      revenueCents: 8358,
    },
    {
      userId: user.id,
      category: "location-patterns",
      terms: "City-level only, no precise GPS. Used for civic research.",
      priceCents: 800,
      active: false,
      dataSoldCount: 3,
      revenueCents: 2400,
    },
  ]).returning();

  const attentionRules = await db
    .select()
    .from(attentionRulesTable)
    .where(eq(attentionRulesTable.userId, user.id));

  // 6. Agent preferences (sensitive arrays stored encrypted at rest)
  const goals = [
    "Protect deep focus during work hours",
    "Maximize income from data without compromising privacy",
    "Surface only signal, never noise",
  ];
  const values = [
    "Privacy by default",
    "Transparency over convenience",
    "Time is more valuable than money",
  ];
  const filters = [
    "No political ads",
    "No engagement-bait headlines",
    "Block dark patterns",
  ];
  await db.insert(agentPreferencesTable).values({
    userId: user.id,
    goalsEncrypted: encrypt(JSON.stringify(goals)),
    valuesEncrypted: encrypt(JSON.stringify(values)),
    filtersEncrypted: encrypt(JSON.stringify(filters)),
    tone: "direct",
  });

  // 7. Attention earnings (last 30 days, varied)
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const earnings: { userId: string; day: string; amountCents: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    // Pseudo-random but deterministic-ish daily earnings.
    const base = 80 + Math.round(Math.sin(i / 3) * 60 + Math.cos(i / 5) * 40);
    const noise = (i * 37) % 25;
    const amount = Math.max(0, base + noise);
    earnings.push({
      userId: user.id,
      day: d.toISOString().slice(0, 10),
      amountCents: amount,
    });
  }
  await db.insert(attentionEarningsTable).values(earnings);

  // 8. Wallet — synthesize earning events that mirror existing aggregates so
  //    the wallet shows a real, withdrawable balance for the demo user.
  const buyers = [
    "Acme Research",
    "Polaris Insights",
    "Northwind Analytics",
    "Civic Lab",
    "Quanta Studios",
    "Helix Data Co.",
  ];
  const advertisers = [
    "Patagonia",
    "Stripe",
    "Linear",
    "Notion",
    "Arc Browser",
  ];
  const events: typeof earningEventsTable.$inferInsert[] = [];

  // Marketplace earning events — N = dataSoldCount per listing, evenly priced
  // (revenueCents / dataSoldCount), spread across the last 60 days.
  for (const l of listings) {
    if (l.dataSoldCount <= 0) continue;
    const per = Math.round(l.revenueCents / l.dataSoldCount);
    for (let i = 0; i < l.dataSoldCount; i++) {
      const buyer = buyers[(i + l.category.length) % buyers.length];
      const daysAgo = Math.round((i / Math.max(1, l.dataSoldCount - 1)) * 60);
      events.push({
        userId: user.id,
        source: "marketplace",
        sourceId: l.id,
        payerName: buyer,
        description: `Sold "${l.category}" data to ${buyer}`,
        amountCents: per,
        createdAt: new Date(now - daysAgo * 24 * 60 * 60 * 1000),
      });
    }
  }

  // Attention earning events — one per "charge" rule per recent day with the
  // rule's price, mapped to a rotating advertiser. This gives each rule
  // visible payment history.
  const chargeRules = attentionRules.filter(
    (r) => r.action === "charge" && r.active && r.priceCents > 0,
  );
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < chargeRules.length; j++) {
      const r = chargeRules[j];
      const advertiser = advertisers[(i + j) % advertisers.length];
      events.push({
        userId: user.id,
        source: "attention",
        sourceId: r.id,
        payerName: advertiser,
        description: `${advertiser} paid for rule "${r.name}"`,
        amountCents: r.priceCents,
        createdAt: new Date(now - i * 36 * 60 * 60 * 1000),
      });
    }
  }
  if (events.length > 0) {
    await db.insert(earningEventsTable).values(events);
  }

  // 9. A pre-connected payout method + one historical payout so the demo
  //    shows what "after withdrawing" looks like.
  const [method] = await db
    .insert(payoutMethodsTable)
    .values({
      userId: user.id,
      type: "stripe",
      label: "Stripe Connect (Express)",
      last4: "4242",
      status: "connected",
      providerAccountId: "acct_demo_ada",
    })
    .returning();

  await db.insert(payoutsTable).values({
    userId: user.id,
    payoutMethodId: method.id,
    amountCents: 5000,
    destinationLabel: `${method.label} •••• ${method.last4}`,
    status: "paid",
    completedAt: new Date(now - 7 * 24 * 60 * 60 * 1000),
  });

  console.log(
    `Seed complete: ${connections.length} connections, 5 rules, 3 listings, ${earnings.length} days of earnings.`,
  );
}

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
