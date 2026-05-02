import {
  agentPreferencesTable,
  attentionEarningsTable,
  attentionRulesTable,
  db,
  marketplaceListingsTable,
  pool,
  usersTable,
  vaultActivityTable,
  vaultConnectionsTable,
} from "./index";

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
  await db.insert(marketplaceListingsTable).values([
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
  ]);

  // 6. Agent preferences
  await db.insert(agentPreferencesTable).values({
    userId: user.id,
    goals: [
      "Protect deep focus during work hours",
      "Maximize income from data without compromising privacy",
      "Surface only signal, never noise",
    ],
    values: [
      "Privacy by default",
      "Transparency over convenience",
      "Time is more valuable than money",
    ],
    filters: [
      "No political ads",
      "No engagement-bait headlines",
      "Block dark patterns",
    ],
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
