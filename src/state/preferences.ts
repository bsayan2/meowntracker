export const expenseCategories: Record<string, string[]> = { Food: ["Misti (Sweets)", "Dining out", "Other food"], Groceries: ["Day-to-Day Usage", "Varieties & Pantry", "Dairy & Bakery", "Household Cleaning"], "Housing & Bills": ["Rent", "Electricity", "Water & Gas", "Internet / Wi-Fi", "Mobile Recharge", "Subscriptions"], Transport: ["Fuel", "Parking", "Metro / Bus / Train", "Cab & Auto", "Flights & Trips"], Shopping: ["Clothing", "Footwear", "Electronics", "Home Decor", "Gifts"], "Health & Pets": ["Doctor", "Pharmacy", "Fitness & Gym", "Cat Food", "Vet Care"], Leisure: ["Movies", "Travel", "Hobbies"] };
export const incomeCategories = ["Salary", "Bonus", "Dividends", "Interest & Returns", "Freelance", "Cashback & Refunds", "Other Income"];
export const categoryImages: Record<string, string> = { Food: "/assets/image_1.png", Groceries: "/assets/image_2.png", "Housing & Bills": "/assets/image_3.png", Transport: "/assets/image_4.png", Shopping: "/assets/image_5.png", "Health & Pets": "/assets/image_6.png", Leisure: "/assets/image_7.png" };


export type Space = "personal" | "family";
export const initialPrefs = { defaultSpace: "personal" as Space, privacy: false, budget: 0, alerts: true, expenses: expenseCategories, incomes: incomeCategories };
export type Preferences = typeof initialPrefs & CategoryPreferences;
export function loadPrefs(uid: string): Preferences {
  try { return { ...initialPrefs, ...JSON.parse(localStorage.getItem("meown-prefs-"+uid) || "{}") }; }
  catch { return initialPrefs; }
}
export const rupees = (minor: number) => new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", minimumFractionDigits:0, maximumFractionDigits:2}).format(minor/100);

export type CategoryPreferences = {
  categoryIcons?: Record<string,string>;
  incomeSubs?: Record<string,string[]>;
  cycleStartDay?: number;
  reminderDays?: number;
};

