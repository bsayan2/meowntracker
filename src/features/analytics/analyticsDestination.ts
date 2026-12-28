/** Context carried by a Home link when opening an analytics report. */
export type AnalyticsDestination = {
  section: "budget" | "breakdown" | "transactions";
  category?: string;
  excludedCategories?: string[];
};
