import { Plus, Sparkles, Wallet as WalletIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/progress';
import { useToast } from '@/components/ui/toast';
import { currencyTotals } from '@/domain/selectors';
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
  const { data, deleteWallet, loadSample } = useBudget();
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

  const totals = useMemo(() => currencyTotals(wallets), [wallets]);

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (wallet: Wallet) => {
    setEditing(wallet);
    setDialogOpen(true);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const result = deleteWallet(deleteTarget.id);
    if (result.error) {
      toast({ title: 'Could not delete wallet', description: result.error, tone: 'error' });
    } else {
      toast({ title: 'Wallet deleted', description: result.message, tone: 'default' });
    }
    setDeleteTarget(null);
  };

  const walletTxCount = (walletId: number) =>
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
        description="Bank accounts, e-wallets, cards and cash — each with its own currency and card style."
        actions={
          <Button onClick={openAdd}>
            <Plus aria-hidden />
            Add wallet
          </Button>
        }
      />

      {wallets.length === 0 ? (
        <EmptyState
          className="py-14"
          icon={<WalletIcon aria-hidden />}
          title="No wallets yet"
          description="Add your first wallet — a bank account, GCash, a credit card or cash on hand — or load a sample month to see how Bloom works."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={openAdd}>
                <Plus aria-hidden />
                Add wallet
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  loadSample();
                  toast({
                    title: 'Sample data loaded',
                    description: 'Four wallets, a month of transactions and a handful of bills are ready.',
                    tone: 'success',
                  });
                }}
              >
                <Sparkles aria-hidden />
                Load sample data
              </Button>
            </div>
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
              {wallets.length} total · primary {settings.primaryCurrency}
            </span>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {wallets.map((wallet) => (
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
        onConfirm={handleDelete}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : 'Delete wallet?'}
        description="Transactions and reminders stay in your history, but this wallet disappears from your balances. This cannot be undone."
        confirmLabel="Delete wallet"
      />
    </motion.div>
  );
}
