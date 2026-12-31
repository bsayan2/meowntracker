import { ChevronRight, Eye, EyeOff, Plus } from "lucide-react";
import type { Preferences } from "../../shared/models/preferences";
import { categoryImages } from "../../shared/models/preferences";
import type { Schedule } from "../../shared/models/schedule";
import { rupees } from "../../shared/formatMoney";
import "./mobile-home.css";
import type { AnalyticsDestination } from "../analytics/analyticsDestination";

type Props = {
  prefs: Preferences;
  now: Date;
  spentMinor: number;
  todayMinor: number;
  categories: [string, number][];
  upcoming: Schedule[];
  onPrivacy: () => void;
  onSettings: () => void;
  onScheduled: () => void;
  onAnalytics: (destination: AnalyticsDestination) => void;
  onAdd: (category?: string) => void;
};

export function MobileHomeOverview({ prefs, now, spentMinor, todayMinor, categories, upcoming,
  onPrivacy, onSettings, onScheduled, onAnalytics, onAdd }: Props) {
  const display = (amount: number) => prefs.privacy ? "••••" : rupees(amount);
  const budgetMinor = Math.round(prefs.budget * 100);
  const percent = budgetMinor > 0 ? Math.round(spentMinor / budgetMinor * 100) : 0;
  const progress = prefs.privacy || !budgetMinor ? 0 : Math.min(100, Math.max(0, percent));
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  const dueMinor = upcoming.reduce((sum, item) => sum + item.amountMinor, 0);
  const mix = categories.slice(0, 2);
  const other = spentMinor - mix.reduce((sum, [, amount]) => sum + amount, 0);
  if (other > 0) mix.push(["Other categories", other]);

  return <div className="mobile-home">
    <div className="mobile-home-period"><span>{now.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</span><span>Today <b>{display(todayMinor)}</b></span></div>

    <section className="mobile-overview-card" aria-label="Monthly overview">
      <header><h2>{now.toLocaleDateString("en-IN", { month: "long" })} spending</h2><div className="mobile-overview-actions"><span>{daysLeft} {daysLeft === 1 ? "day" : "days"} left</span><button type="button" className="mobile-card-privacy" onClick={onPrivacy} aria-label={prefs.privacy ? "Show amounts" : "Hide amounts"} aria-pressed={prefs.privacy}>{prefs.privacy ? <Eye size={18} /> : <EyeOff size={18} />}</button></div></header>
      <div className="mobile-overview-main">
        <strong className="mobile-overview-spent">{display(spentMinor)}</strong><small>{display(todayMinor)} today</small>
      </div>
      <div className="mobile-overview-stats">
        <div><span>Remaining budget</span><strong>{budgetMinor > 0 ? display(budgetMinor - spentMinor) : "Not set"}</strong></div>
        <button type="button" className="mobile-overview-scheduled" onClick={onScheduled} aria-label="View scheduled payments"><span>Scheduled this month</span><strong>{display(dueMinor)} <small>{upcoming.length} due</small></strong></button>
      </div>
      <footer className="mobile-overview-footer"><span>{prefs.privacy ? "Budget hidden" : budgetMinor > 0 ? `${percent}% used` : "No budget"}</span><progress aria-label={prefs.privacy ? "Budget progress hidden" : "Monthly budget used"} max="100" value={progress} />{budgetMinor > 0 ? <button type="button" aria-label="View budget analysis" onClick={() => onAnalytics({ section: "budget" })}>Details <ChevronRight size={14} /></button> : <button type="button" onClick={onSettings}>Set budget <ChevronRight size={14} /></button>}</footer>
    </section>

    <section className="mobile-home-quick" aria-labelledby="mobile-quick-heading">
      <header><h2 id="mobile-quick-heading">Quick log</h2><button type="button" className="mobile-home-log" onClick={() => onAdd()} aria-label="Log transaction"><Plus size={16} /> Log</button></header>
      <div>{["Food", "Groceries", "Transport", "Housing & Bills"].filter(name => name in prefs.expenses).map(name => <button type="button" key={name} onClick={() => onAdd(name)}><img src={prefs.categoryIcons?.[name] || categoryImages[name]} alt="" width={24} height={24} /><span>{name === "Housing & Bills" ? "Bills" : name}</span></button>)}</div>
    </section>

    <section className="mobile-home-mix" aria-labelledby="mobile-mix-heading">
      <header><h2 id="mobile-mix-heading">Spending mix</h2><button type="button" aria-label="View spending breakdown" onClick={() => onAnalytics({ section: "breakdown" })}>Details <ChevronRight size={14} /></button></header>
      {mix.length ? <><div className="mobile-mix-bar" aria-hidden="true">{!prefs.privacy && mix.map(([name, amount], index) => <span key={name} className={`mobile-mix-color-${index}`} style={{ flexGrow: amount }} />)}</div>
        <ul>{mix.map(([name, amount], index) => <li key={name}><button type="button" aria-label={`View ${name} spending`} onClick={() => onAnalytics({ section: "transactions", ...(index === 2 ? { excludedCategories: categories.slice(0, 2).map(([category]) => category) } : { category: name }) })}><i className={`mobile-mix-color-${index}`} /><span>{name}</span><b>{prefs.privacy ? "••" : `${Math.round(amount / spentMinor * 100)}%`}</b></button></li>)}</ul></> : <p>Your spending categories will appear here.</p>}
    </section>
  </div>;
}
