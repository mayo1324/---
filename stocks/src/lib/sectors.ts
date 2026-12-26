export const SECTORS = [
  'טכנולוגיה', 'שבבים', 'תקשורת ומדיה', 'בריאות', 'פיננסים', 'אנרגיה', 'תעופה וביטחון', 'תעשייה',
  'תחבורה', 'צריכה מחזורית', 'צריכה בסיסית', 'חומרי גלם', 'תשתיות', 'נדל"ן', 'קרן סל', 'מדד', 'סחורות וקריפטו', 'אחר',
];

const MAP: [RegExp, string][] = [
  [/^index:סחורות/, 'סחורות וקריפטו'],
  [/^index:/, 'מדד'],
  [/reit|real estate/i, 'נדל"ן'],
  [/credit services|asset management|shell companies/i, 'פיננסים'],
  [/drug|diagnostics/i, 'בריאות'],
  [/discount stores|grocery|confection|farm products/i, 'צריכה בסיסית'],
  [/footwear|furnishing|lodging|resort|casino|travel|gambling|recreation|personal services|education/i, 'צריכה מחזורית'],
  [/trucking/i, 'תחבורה'],
  [/advertising|broadcast/i, 'תקשורת ומדיה'],
  [/communication equipment|scientific|solar/i, 'טכנולוגיה'],
  [/gold|silver|copper|alumin|agricultural inputs|lumber|coking/i, 'חומרי גלם'],
  [/uranium/i, 'אנרגיה'],
  [/conglomerates|consulting|rental|business services|waste|pollution|tools|staffing|security & protection|equipment supplies|airports/i, 'תעשייה'],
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
  [/technology|software|internet|hardware|electronic|\bit services/i, 'טכנולוגיה'],
  [/machinery|electrical|industrial|building|construction|engineering|commercial services|professional services|trading companies/i, 'תעשייה'],
  [/etf|fund/i, 'קרן סל'],
];

export const sectorOf = (industry: string) => MAP.find(([re]) => re.test(industry))?.[1] ?? 'אחר';
