import type { TxType } from "../../shared/models/finance";
import type { Preferences, Space } from "../../shared/models/preferences";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { TransactionDetailScreen } from "./TransactionDetailScreen";

export function TransactionScreen({ onDone, prefs, initialCategory, initialSpace, initialType }: { prefs: Preferences; initialCategory: string; initialSpace: Space; initialType?: TxType; onDone: () => void }) {
  const { accounts } = useFinance();
  return <TransactionDetailScreen prefs={prefs} accounts={accounts.filter(account => !account.archived)} onBack={onDone} initialCategory={initialCategory} initialSpace={initialSpace} initialType={initialType}/>;
}
