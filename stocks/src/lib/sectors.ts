export const SECTORS = [
  'טכנולוגיה', 'שבבים', 'תקשורת ומדיה', 'בריאות', 'פיננסים', 'אנרגיה', 'תעופה וביטחון', 'תעשייה',
  'תחבורה', 'צריכה מחזורית', 'צריכה בסיסית', 'חומרי גלם', 'תשתיות', 'נדל"ן', 'קרן סל', 'אחר',
];

const MAP: [RegExp, string][] = [
  [/semiconductor/i, 'שבבים'],
  [/aerospace|defen[sc]e/i, 'תעופה וביטחון'],
  [/airline|road|rail|marine|logistic|transportation|shipping/i, 'תחבורה'],
  [/media|telecom|communications?$|entertainment|publishing/i, 'תקשורת ומדיה'],
  [/health|pharma|biotech|life science|medical/i, 'בריאות'],
  [/bank|financ|insurance|capital market/i, 'פיננסים'],
  [/real estate|reit/i, 'נדל"ן'],
  [/utilit|water/i, 'תשתיות'],
  [/energy|oil|gas|coal/i, 'אנרגיה'],
  [/food|beverage|tobacco|household|consumer products|personal products|staples/i, 'צריכה בסיסית'],
  [/retail|auto|hotel|restaurant|leisure|apparel|textile|luxury|diversified consumer|distributors$/i, 'צריכה מחזורית'],
  [/metal|mining|chemical|paper|forest|packaging|steel|materials/i, 'חומרי גלם'],
  [/technology|software|internet|hardware|electronic|it services/i, 'טכנולוגיה'],
  [/machinery|electrical|industrial|building|construction|engineering|commercial services|professional services|trading companies/i, 'תעשייה'],
  [/etf|fund/i, 'קרן סל'],
];

export const sectorOf = (industry: string) => MAP.find(([re]) => re.test(industry))?.[1] ?? 'אחר';
