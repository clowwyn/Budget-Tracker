import { Plus, Wallet as WalletIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/progress';
import { useToast } from '@/components/ui/toast';
import { activeWallets, currencyTotals } from '@/domain/selectors';
import type { Wallet } from '@/domain/types';
import { PageHeader } from '@/features/shared/parts';
import { formatMoney } from '@/lib/format';
import { useBudget } from '@/store/BudgetProvider';
import { WalletCard } from './WalletCard';
import { WalletDialog } from './WalletDialog';

interface WalletsPageProps {
  autoOpenAdd?: boolean;
  onAutoOpenHandled?: () => void;
}

export function WalletsPage({ autoOpenAdd = false, onAutoOpenHandled }: WalletsPageProps) {
  const { data, deleteWallet } = useBudget();
  const { toast } = useToast();
  const { wallets, transactions, settings } = data;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Wallet | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Wallet | null>(null);

  useEffect(() => {
    if (!autoOpenAdd) return;
    setEditing(null);
    setDialogOpen(true);
    onAutoOpenHandled?.();
  }, [autoOpenAdd, onAutoOpenHandled]);

  const liveWallets = useMemo(() => activeWallets(wallets), [wallets]);
  const totals = useMemo(() => currencyTotals(wallets), [wallets]);

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (wallet: Wallet) => {
    setEditing(wallet);
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const result = await deleteWallet(deleteTarget.id);
    if (result.error) {
      toast({ title: 'Could not archive wallet', description: result.error, tone: 'error' });
    } else {
      toast({ title: 'Wallet archived', description: result.message, tone: 'default' });
    }
    setDeleteTarget(null);
  };

  const walletTxCount = (walletId: string) =>
    transactions.filter((tx) => tx.accountId === walletId || tx.toAccountId === walletId).length;

  return (
    <motion.div
      key="wallets"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      className="flex flex-col gap-5 lg:gap-6"
    >
      <PageHeader
        eyebrow="Accounts"
        title="Wallets"
        description="Bank accounts, e-wallets, cards and cash."
        actions={
          <Button onClick={openAdd}>
            <Plus aria-hidden />
            Add wallet
          </Button>
        }
      />

      {liveWallets.length === 0 ? (
        <EmptyState
          className="py-14"
          icon={<WalletIcon aria-hidden />}
          title="No wallets yet"
          description="Add a bank, e-wallet, card or cash."
          action={
            <Button onClick={openAdd}>
              <Plus aria-hidden />
              Add wallet
            </Button>
          }
        />
      ) : (
        <>
          <Card className="flex flex-row flex-wrap items-center gap-x-7 gap-y-3 p-4 sm:px-5">
            {totals.map((entry) => (
              <div key={entry.currency} className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {entry.currency}
                </span>
                <span className="font-mono text-[18px] font-semibold tabular-nums text-foreground">
                  {formatMoney(entry.total, entry.currency)}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {entry.wallets} wallet{entry.wallets === 1 ? '' : 's'}
                </span>
              </div>
            ))}
            <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              {liveWallets.length} total · primary {settings.primaryCurrency}
            </span>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {liveWallets.map((wallet) => (
              <div key={wallet.id} className="flex flex-col gap-2">
                <WalletCard
                  wallet={wallet}
                  onEdit={() => openEdit(wallet)}
                  onDelete={() => setDeleteTarget(wallet)}
                />
                <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
                  <span>
                    {walletTxCount(wallet.id)} transaction{walletTxCount(wallet.id) === 1 ? '' : 's'}
                  </span>
                  <span>
                    {wallet.institution ?? 'Wallet'} · {wallet.currency}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <WalletDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        wallet={editing}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={deleteTarget ? `Archive ${deleteTarget.name}?` : 'Archive wallet?'}
        description="The wallet is removed from balances. Transactions stay in your history."
        confirmLabel="Archive wallet"
      />
    </motion.div>
  );
}
