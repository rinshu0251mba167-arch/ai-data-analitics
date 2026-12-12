export function generateSampleStartupCsv(): string {
  const headers = [
    'account_id',
    'signup_date',
    'plan_tier',
    'acquisition_channel',
    'region',
    'monthly_spend_usd',
    'active_users',
    'avg_session_minutes',
    'support_tickets_90d',
    'nps_score',
    'churned',
  ];

  const tiers = ['Starter', 'Growth', 'Scale', 'Enterprise'];
  const channels = ['Organic Search', 'Product Hunt', 'Partner Referral', 'Paid Social', 'Direct'];
  const regions = ['North America', 'Europe', 'Asia-Pacific', 'Latin America'];

  const rows: string[][] = [headers];

  // Deterministic pseudo-random helper so sample CSV is reproducible
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 1; i <= 140; i++) {
    const tierIdx = Math.min(3, Math.floor(nextRand() * 4));
    const tier = tiers[tierIdx];
    const channel = channels[Math.floor(nextRand() * channels.length)];
    const region = regions[Math.floor(nextRand() * regions.length)];

    const monthOffset = Math.floor(nextRand() * 14);
    const baseDate = new Date(Date.UTC(2025, 0 + monthOffset, 1 + Math.floor(nextRand() * 27)));
    const signupDate = baseDate.toISOString().slice(0, 10);

    const baseSpend = [49, 149, 399, 1150][tierIdx];
    let spend = Math.round(baseSpend * (0.85 + nextRand() * 0.45));
    // Inject realistic outliers
    if (i === 18 || i === 93) spend = 4850;

    const activeUsers = Math.max(1, Math.round((tierIdx + 1) * 4 + nextRand() * 14));
    const sessionMin = (12 + tierIdx * 6 + nextRand() * 22).toFixed(1);
    const tickets = Math.floor(nextRand() * (tierIdx === 0 ? 7 : 4));

    // Inject realistic missing values
    const nps = i % 11 === 0 ? '' : String(Math.min(10, Math.max(1, Math.round(5 + nextRand() * 5 - tickets * 0.5))));
    const spendStr = i % 19 === 0 ? '' : String(spend);

    const churnProbability =
      0.08 + (tickets >= 4 ? 0.38 : 0) + (tierIdx === 0 ? 0.14 : 0) - (activeUsers > 18 ? 0.08 : 0);
    const churned = nextRand() < churnProbability ? 'Yes' : 'No';

    const row = [
      `ACC-${String(1000 + i)}`,
      signupDate,
      tier,
      channel,
      region,
      spendStr,
      String(activeUsers),
      sessionMin,
      String(tickets),
      nps,
      churned,
    ];
    rows.push(row);

    // Inject 2 exact duplicate rows to exercise duplicate detection
    if (i === 25 || i === 77) {
      rows.push([...row]);
    }
  }

  return rows.map((r) => r.join(',')).join('\n');
}

export function downloadSampleCsv(): void {
  const csvContent = generateSampleStartupCsv();
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'startup_customer_growth_sample.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
