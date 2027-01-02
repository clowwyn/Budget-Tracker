import { Archive, CreditCard, Pencil } from 'lucide-react';
import {
  WALLET_TYPE_LABEL,
  gradientToCss,
  walletCardArt,
  walletGradient,
  walletTypeIcon,
} from '@/data/wallets';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Wallet } from '@/domain/types';
import { CardChip } from './CardChip';

interface WalletCardProps {
  wallet: Wallet;
  onEdit?: () => void;
  onDelete?: () => void;
  /** Preview inside the wallet dialog: hides the action buttons. */
  preview?: boolean;
  className?: string;
}

/**
 * Gradient payment-card style wallet. The same component powers the dashboard
 * carousel, the wallets page and the live preview in the add/edit dialog.
 */
export function WalletCard({ wallet, onEdit, onDelete, preview = false, className }: WalletCardProps) {
  const Icon = walletTypeIcon(wallet.type);
  const hasChip = wallet.type === 'bank' || wallet.type === 'debit' || wallet.type === 'credit';
  const typeLabel = WALLET_TYPE_LABEL[wallet.type];
  const institution = wallet.type === 'cash' ? 'Cash' : wallet.institution || typeLabel;
  const showInstitution = wallet.type !== 'cash';
  const art = walletCardArt(wallet.type === 'cash' ? 'Cash' : wallet.institution);

  return (
    <div
      className={cn(
        'wallet-card flex aspect-[1.585/1] min-h-[172px] flex-col justify-between rounded-[22px] p-4 sm:p-[18px]',
        art && 'wallet-card-art',
        className,
      )}
      style={art ? undefined : { backgroundImage: gradientToCss(walletGradient(wallet)) }}
    >
      {art && (
        <img
          src={art}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 -z-10 size-full object-cover object-left"
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {art || !showInstitution ? (
            <span className="sr-only">{institution}</span>
          ) : (
            <>
              <Icon className="size-3.5 flex-none text-white/90" aria-hidden="true" />
              <span className="truncate font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/90">
                {institution}
              </span>
            </>
          )}
        </div>
        <div className="flex flex-none items-center gap-1.5">
          {!preview && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${wallet.name}`}
              title="Edit wallet"
              className="grid size-7 place-items-center rounded-full border border-white/20 bg-black/15 text-white/90 backdrop-blur transition-colors hover:bg-black/35"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
            </button>
          )}
          {!preview && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Archive ${wallet.name}`}
              title="Archive wallet"
              className="grid size-7 place-items-center rounded-full border border-white/20 bg-black/15 text-white/90 backdrop-blur transition-colors hover:bg-black/45"
            >
              <Archive className="size-3.5" aria-hidden="true" />
            </button>
          )}
          <span className="inline-flex h-6 items-center gap-1 rounded-full border border-white/20 bg-black/15 px-2 font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-white/90 backdrop-blur">
            <CreditCard className="size-3" aria-hidden="true" />
            {typeLabel}
          </span>
        </div>
      </div>

      <div className="mt-3.5 flex items-center justify-between">
        {hasChip ? (
          <CardChip className="drop-shadow-[0_2px_3px_rgb(0_0_0/0.22)]" />
        ) : (
          <span className="grid size-8 place-items-center rounded-lg border border-white/20 bg-white/10">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
        {wallet.currency && (
          <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-white/65">
            {wallet.currency}
          </span>
        )}
      </div>

      <div className="mt-3.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-white/65">
            Account
          </p>
          <p className="truncate text-[15px] font-semibold leading-snug tracking-[-0.01em] text-white">
            {wallet.name}
          </p>
          {wallet.lastFour && wallet.type !== 'cash' && (
            <p className="mt-0.5 font-mono text-[10.5px] tracking-[0.18em] text-white/75">
              •••• {wallet.lastFour}
            </p>
          )}
        </div>
        <div className="flex-none text-right">
          <p className="font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-white/65">
            {wallet.type === 'credit' ? 'Balance' : 'Available'}
          </p>
          <p className="font-mono text-[17px] font-semibold leading-tight tabular-nums text-white">
            {formatMoney(wallet.balance, wallet.currency)}
          </p>
        </div>
      </div>
    </div>
  );
}
