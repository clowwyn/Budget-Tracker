import { Download, ShieldCheck, Smartphone } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface DownloadSheetProps {
  open: boolean;
  onClose: () => void;
}

/** Install sheet for the web app and the Android APK (mirrors the other apps). */
export function DownloadSheet({ open, onClose }: DownloadSheetProps) {
  const apkHref = `${import.meta.env.BASE_URL}downloads/BloomBudget-android-debug.apk`;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Install on your phone"
      description="Keep Bloom one tap away — it opens like an app and works offline."
      icon={<Smartphone aria-hidden />}
      size="sm"
    >
      <div className="flex flex-col gap-3">
        <a
          href={apkHref}
          download="BloomBudget-android-debug.apk"
          type="application/vnd.android.package-archive"
          className={cn(buttonVariants({ size: 'lg' }), 'w-full')}
        >
          <Download aria-hidden />
          Download Android APK
        </a>
        <p className="-mt-1 text-center font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          BloomBudget-android-debug.apk · v{__APP_VERSION__}
        </p>

        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-background/45 px-3.5 py-3 text-[11.5px] leading-[1.6] text-muted-foreground dark:bg-black/20">
          <p>
            <span className="font-medium text-foreground">Android:</span> download the APK, open it
            and allow <span className="text-foreground">Install unknown apps</span> for your
            browser or file manager.
          </p>
          <p>
            <span className="font-medium text-foreground">iPhone / iPad:</span> open this page in
            Safari → Share → Add to Home Screen.
          </p>
          <p>
            <span className="font-medium text-foreground">Desktop:</span> use the install icon in
            the address bar (Chrome / Edge) to install Bloom as an app.
          </p>
          <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-success-ink">
            <ShieldCheck className="size-3" aria-hidden />
            Local-first · No account · Offline ready
          </p>
        </div>
      </div>
    </Dialog>
  );
}
