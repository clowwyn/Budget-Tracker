import { motion } from 'motion/react';
import bloomMark from '@/assets/bloom-mark.png';

/** Minimal launch screen while the local documents hydrate. */
export function BootSplash() {
  return (
    <div className="app-bg flex min-h-dvh flex-col items-center justify-center gap-4">
      <motion.img
        src={bloomMark}
        alt=""
        draggable={false}
        className="size-20 rounded-[24px] shadow-[0_24px_50px_-24px_rgb(0_0_0/0.6)]"
        initial={{ opacity: 0, scale: 0.88, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.12 }}
        className="flex flex-col items-center gap-1.5"
      >
        <p className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">Bloom Budget</p>
        <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Opening your ledger
        </p>
      </motion.div>
      <span className="mt-1 block h-[3px] w-24 overflow-hidden rounded-full bg-foreground/10">
        <motion.span
          className="block h-full w-1/2 rounded-full bg-primary"
          animate={{ x: ['-110%', '210%'] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        />
      </span>
    </div>
  );
}
