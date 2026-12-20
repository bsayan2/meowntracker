import type { TransactionType } from "../../domain/transactions";
import type { Preferences, Space } from "../../state/preferences";
import { useFinance } from "../../state/FinanceStore";
import { TransactionDetailScreen } from "./TransactionDetailScreen";

export function TransactionScreen({ onDone, prefs, initialCategory, initialSpace, initialType }: { prefs: Preferences; initialCategory: string; initialSpace: Space; initialType?: TransactionType; onDone: () => void }) {
  const { accounts } = useFinance();
  return <TransactionDetailScreen prefs={prefs} accounts={accounts.filter(account => !account.archived)} onBack={onDone} initialCategory={initialCategory} initialSpace={initialSpace} initialType={initialType}/>;
}
