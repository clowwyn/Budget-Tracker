import {
  Bell,
  Check,
  Database,
  Download,
  Fingerprint,
  Info,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import {
  backupFilename,
  parseBackup,
  serializeBackup,
  type ParsedBackup,
} from '@/domain/backup';
import type { CurrencyCode, ThemePreference } from '@/domain/types';
import { PageHeader } from '@/features/shared/parts';
import {
  disableBiometrics,
  enableBiometrics,
  getBiometricSupport,
  isBiometricEnabled,
  type BiometricSupport,
} from '@/lib/biometrics';
import { isValidPin } from '@/lib/pin';
import {
  notificationPermission,
  requestNotificationPermission,
} from '@/lib/notifications';
import { SUPPORTED_CURRENCIES, CURRENCY_META } from '@/lib/format';
import { cn } from '@/lib/utils';
import { dataSizeBytes } from '@/storage/db';
import { useBudget } from '@/store/BudgetProvider';
import { useTheme } from '@/theme/ThemeProvider';

interface SettingsPageProps {
  onLock: () => void;
  onOpenDownload?: () => void;
}

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
  preview: string;
}> = [
  {
    value: 'light',
    label: 'Light',
    icon: Sun,
    preview: 'linear-gradient(135deg, #fdf8fb 0%, #f7e7ee 100%)',
  },
  {
    value: 'dark',
    label: 'Dark',
    icon: Moon,
    preview: 'linear-gradient(135deg, #121214 0%, #1d1a1f 100%)',
  },
  {
    value: 'system',
    label: 'System',
    icon: Monitor,
    preview: 'linear-gradient(120deg, #fdf8fb 0%, #fdf8fb 50%, #141416 50%, #1d1a1f 100%)',
  },
];

const SETTINGS_SECTIONS: Array<{ id: string; label: string; icon: typeof Sun }> = [
  { id: 'settings-profile', label: 'Profile', icon: User },
  { id: 'settings-appearance', label: 'Appearance', icon: Sun },
  { id: 'settings-notifications', label: 'Notifications', icon: Bell },
  { id: 'settings-security', label: 'Security', icon: ShieldCheck },
  { id: 'settings-data', label: 'Data & storage', icon: Database },
  { id: 'settings-about', label: 'About', icon: Info },
];

export function SettingsPage({ onLock, onOpenDownload }: SettingsPageProps) {
  const {
    data,
    storage,
    updateSettings,
    setPin,
    verifyPin,
    importBackup,
    resetAll,
  } = useBudget();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const { wallets, transactions, reminders, settings } = data;

  const [nameOpen, setNameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(settings.userName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinMode, setPinMode] = useState<'set' | 'change'>('set');
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [importConfirmOpen, setImportConfirmOpen] = useState(false);
  const [bioSupport, setBioSupport] = useState<BiometricSupport>({
    supported: false,
    label: 'biometrics',
    native: false,
  });
  const [bioEnabled, setBioEnabled] = useState(() => isBiometricEnabled());
  const [bioBusy, setBioBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sizeKb = useMemo(() => dataSizeBytes(data) / 1024, [data]);
  const hasPin = Boolean(settings.pinHash);
  const permission = notificationPermission();
  const joined = settings.createdAt
    ? new Date(settings.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '—';
  const initial = (settings.userName.trim()[0] ?? 'B').toUpperCase();
  const notificationsOn = settings.notificationsEnabled && permission === 'granted';
  const bioTitle = `${bioSupport.label.charAt(0).toUpperCase()}${bioSupport.label.slice(1)} unlock`;

  useEffect(() => {
    if (!hasPin) return;
    let active = true;
    void getBiometricSupport().then((support) => {
      if (active) setBioSupport(support);
    });
    return () => {
      active = false;
    };
  }, [hasPin]);
  const [activeSection, setActiveSection] = useState(SETTINGS_SECTIONS[0]!.id);

  useEffect(() => {
    const onScroll = () => {
      let current = SETTINGS_SECTIONS[0]!.id;
      for (const section of SETTINGS_SECTIONS) {
        const el = document.getElementById(section.id);
        if (el && el.getBoundingClientRect().top <= 160) current = section.id;
      }
      setActiveSection(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const jumpToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - 84,
      behavior: reduced ? 'auto' : 'smooth',
    });
    setActiveSection(id);
  };

  const changeTheme = (next: ThemePreference) => {
    setTheme(next);
    updateSettings({ theme: next });
  };

  const openNameDialog = () => {
    setNameDraft(settings.userName);
    setNameError(null);
    setNameOpen(true);
  };

  const saveName = () => {
    if (!nameDraft.trim()) {
      setNameError('Enter your name so the dashboard can greet you.');
      return;
    }
    updateSettings({ userName: nameDraft.trim() });
    setNameOpen(false);
    toast({ title: 'Profile updated', tone: 'success' });
  };

  const handleNotificationToggle = async (next: boolean) => {
    if (!next) {
      updateSettings({ notificationsEnabled: false });
      return;
    }
    const result = await requestNotificationPermission();
    if (result === 'granted') {
      updateSettings({ notificationsEnabled: true });
      toast({
        title: 'Bill notifications on',
        description: 'Bloom will nudge you when a bill is due within two days.',
        tone: 'success',
      });
    } else if (result === 'denied') {
      toast({
        title: 'Notifications blocked',
        description: 'Allow notifications for this site in your browser settings, then try again.',
        tone: 'warning',
      });
    } else if (result === 'unsupported') {
      toast({
        title: 'Notifications not supported',
        description: 'This browser does not expose the Notification API.',
        tone: 'warning',
      });
    }
  };

  const handleExport = () => {
    try {
      const json = serializeBackup(data);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = backupFilename();
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast({
        title: 'Backup exported',
        description: `${wallets.length} wallets · ${transactions.length} transactions · ${reminders.length} reminders`,
        tone: 'success',
      });
    } catch (error) {
      toast({
        title: 'Export failed',
        description: error instanceof Error ? error.message : 'Try again.',
        tone: 'error',
      });
    }
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 5_000_000) {
      toast({
        title: 'That file is too large',
        description: 'Bloom backups are small JSON files — check that you picked the right file.',
        tone: 'error',
      });
      return;
    }
    try {
      const text = await file.text();
      const result = parseBackup(text);
      if (!result.ok) {
        toast({ title: 'Could not import that file', description: result.error, tone: 'error' });
        return;
      }
      setPendingImport(result.backup);
      setImportFileName(file.name);
      setImportConfirmOpen(true);
    } catch {
      toast({
        title: 'Could not read that file',
        description: 'Export the backup again and retry.',
        tone: 'error',
      });
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    importBackup(pendingImport);
    toast({
      title: 'Backup imported',
      description: `${pendingImport.wallets.length} wallets · ${pendingImport.transactions.length} transactions · ${pendingImport.reminders.length} reminders`,
      tone: 'success',
    });
    setPendingImport(null);
    setImportConfirmOpen(false);
  };

  const handleBiometricToggle = async (next: boolean) => {
    if (bioBusy) return;
    if (!next) {
      disableBiometrics();
      setBioEnabled(false);
      toast({ title: 'Biometric unlock turned off', tone: 'default' });
      return;
    }
    setBioBusy(true);
    const result = await enableBiometrics(settings.userName);
    setBioBusy(false);
    if (result.ok) {
      setBioEnabled(true);
      toast({
        title: 'Biometric unlock enabled',
        description: `Use ${bioSupport.label} on the lock screen next time Bloom asks for your PIN.`,
        tone: 'success',
      });
    } else if (!result.cancelled) {
      toast({
        title: 'Could not enable biometrics',
        description: 'Try again, or keep using your PIN.',
        tone: 'error',
      });
    }
  };

  const handleReset = async () => {
    setResetConfirmOpen(false);
    disableBiometrics();
    setBioEnabled(false);
    await resetAll();
    toast({ title: 'Everything cleared', description: 'Start fresh whenever you are ready.', tone: 'default' });
  };

  return (
    <motion.div
      key="settings"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      className="flex flex-col gap-5 lg:gap-6"
    >
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Appearance, security and where your money data lives."
        actions={
          hasPin ? (
            <Button variant="secondary" onClick={onLock}>
              <Lock aria-hidden />
              Lock now
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[216px_minmax(0,1fr)] lg:items-start">
        {/* Section nav: every option visible in a grid on phones, sticky rail on desktop */}
        <nav aria-label="Settings sections" className="lg:sticky lg:top-20">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border/80 bg-card/60 p-1.5 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-1">
            {SETTINGS_SECTIONS.map((section) => {
              const Icon = section.icon;
              const active = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => jumpToSection(section.id)}
                  className={cn(
                    'inline-flex h-9 min-w-0 w-full items-center gap-2 rounded-xl px-2.5 text-left text-[12.5px] font-medium transition-colors lg:gap-2.5 lg:px-3 lg:text-[13px]',
                    active
                      ? 'bg-primary/12 text-foreground ring-1 ring-inset ring-primary/25'
                      : 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
                  )}
                >
                  <Icon
                    className={cn(
                      'size-4 flex-none',
                      active ? 'text-primary-ink' : 'text-muted-foreground',
                    )}
                    aria-hidden
                  />
                  <span className="truncate">{section.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="flex min-w-0 flex-col gap-4">
          {/* Profile --------------------------------------------------------- */}
          <Card id="settings-profile" className="scroll-mt-24 p-4 sm:p-5">
            <SectionTitle icon={<User aria-hidden />} title="Profile" />
            <div className="mt-3.5 flex items-center gap-3">
              <span className="brand-gradient grid size-11 flex-none place-items-center rounded-full text-[15px] font-semibold text-white shadow-[0_12px_24px_-16px_rgb(0_0_0/0.45)]">
                {initial}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                    {settings.userName || 'Your profile'}
                  </p>
                  <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
                    Local profile
                  </Badge>
                </div>
                <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                  Created {joined}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={openNameDialog}
                aria-label="Edit profile name"
                className="flex-none"
              >
                <Pencil aria-hidden />
                <span className="hidden sm:inline">Edit name</span>
                <span className="sm:hidden">Edit</span>
              </Button>
            </div>
            <div className="mt-4 grid grid-cols-3 divide-x divide-border/70 overflow-hidden rounded-2xl border border-border bg-background/45 dark:bg-black/15">
              <StatCell label="Wallets" value={String(wallets.length)} />
              <StatCell label="Transactions" value={String(transactions.length)} />
              <StatCell label="Reminders" value={String(reminders.length)} />
            </div>
          </Card>

          {/* Appearance ------------------------------------------------------ */}
          <Card id="settings-appearance" className="scroll-mt-24 p-5">
            <SectionTitle icon={<Sun aria-hidden />} title="Appearance" />
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Light is Bloom's soft rose theme; Dark uses deep neutral surfaces with a muted
              raspberry-and-violet accent.
            </p>
            <div className="mt-3.5 grid grid-cols-3 gap-2.5" role="group" aria-label="Theme">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeTheme(option.value)}
                    className={cn(
                      'flex flex-col gap-2 rounded-2xl border p-2.5 text-left transition-colors',
                      active
                        ? 'border-primary/50 bg-primary/8'
                        : 'border-border bg-background/40 hover:bg-foreground/[0.03]',
                    )}
                  >
                    <span
                      className="relative block h-14 overflow-hidden rounded-xl border border-black/10 dark:border-white/10"
                      style={{ background: option.preview }}
                      aria-hidden="true"
                    >
                      <span className="absolute left-2 top-2 h-2 w-9 rounded-full bg-primary" />
                      <span className="absolute left-2 top-5.5 h-1.5 w-14 rounded-full bg-foreground/25" />
                      <span className="absolute bottom-2 right-2 size-4 rounded-full bg-primary/60" />
                    </span>
                    <span className="flex items-center justify-between gap-1.5 px-0.5 text-xs font-medium text-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                        {option.label}
                      </span>
                      {active && <Check className="size-3.5 text-primary-ink" aria-hidden />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-col gap-4 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-foreground">Primary currency</p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  Used for dashboard totals and formatting. Each wallet keeps its own currency.
                </p>
              </div>
              <SegmentedControl
                aria-label="Primary currency"
                className="w-full shrink-0 sm:w-[260px]"
                value={settings.primaryCurrency}
                options={SUPPORTED_CURRENCIES.map((code) => ({
                  value: code,
                  label: `${code} ${CURRENCY_META[code].symbol}`,
                }))}
                onChange={(value) => updateSettings({ primaryCurrency: value as CurrencyCode })}
              />
            </div>
          </Card>

          {/* Notifications --------------------------------------------------- */}
          <Card id="settings-notifications" className="scroll-mt-24 p-5">
            <SectionTitle icon={<Bell aria-hidden />} title="Notifications" />
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Gentle browser nudges for bills that are due soon.
            </p>
            <div className="mt-3 flex flex-col divide-y divide-border/70">
              <SettingRow
                icon={<Bell aria-hidden />}
                title="Bill reminders"
                description={
                  permission === 'denied'
                    ? 'Blocked for this site. Allow notifications in your browser settings to switch this on.'
                    : permission === 'unsupported'
                      ? 'This browser does not support notifications.'
                      : 'Get a browser notification when a bill is due today or within 2 days (while Bloom is open).'
                }
                action={
                  <Switch
                    checked={notificationsOn}
                    onCheckedChange={(next) => void handleNotificationToggle(next)}
                    disabled={permission === 'unsupported'}
                    aria-label="Bill reminder notifications"
                  />
                }
              />
              <SettingRow
                icon={<Sparkles aria-hidden />}
                title="When we check"
                description="Bloom checks your unpaid bills each time it opens and once after you add or change a reminder."
                action={<Badge variant="outline">Local</Badge>}
              />
            </div>
          </Card>

          {/* Security -------------------------------------------------------- */}
          <Card id="settings-security" className="scroll-mt-24 p-5">
            <SectionTitle icon={<Lock aria-hidden />} title="Security" />
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              A local PIN keeps your balances private on a shared device.
            </p>
            <div className="mt-3 flex flex-col divide-y divide-border/70">
              <SettingRow
                icon={<KeyRound aria-hidden />}
                title="PIN lock"
                description={
                  hasPin
                    ? 'Asked in a new tab or after 5 minutes idle — refreshing keeps you unlocked.'
                    : 'Add a 4-digit PIN to lock Bloom when it opens on a shared device.'
                }
                action={
                  <Button
                    variant={hasPin ? 'secondary' : 'default'}
                    size="sm"
                    onClick={() => {
                      setPinMode(hasPin ? 'change' : 'set');
                      setPinOpen(true);
                    }}
                  >
                    {hasPin ? 'Change PIN' : 'Set up PIN'}
                  </Button>
                }
              />
              {hasPin && (
                <SettingRow
                  icon={<Fingerprint aria-hidden />}
                  title={bioSupport.supported ? bioTitle : 'Biometric unlock'}
                  description={
                    !hasPin
                      ? 'Set a PIN lock first, then unlock with fingerprint or face instead of typing it.'
                      : !bioSupport.supported
                        ? 'Not available on this device or browser.'
                        : bioEnabled
                          ? `Use ${bioSupport.label} on the lock screen instead of typing your PIN.`
                          : `Unlock Bloom with ${bioSupport.label} instead of typing your PIN.`
                  }
                  action={
                    bioSupport.supported ? (
                      <Switch
                        checked={bioEnabled}
                        onCheckedChange={(next) => void handleBiometricToggle(next)}
                        disabled={bioBusy}
                        aria-label="Biometric unlock"
                      />
                    ) : (
                      <Badge variant="outline">Unavailable</Badge>
                    )
                  }
                />
              )}
              {hasPin && (
                <SettingRow
                  icon={<Lock aria-hidden />}
                  title="Lock this session"
                  description="Hide your balances behind the PIN screen right now."
                  action={
                    <Button variant="secondary" size="sm" onClick={onLock}>
                      Lock now
                    </Button>
                  }
                />
              )}
              <SettingRow
                icon={<ShieldCheck aria-hidden />}
                title="Local-only privacy"
                description="No account, no analytics and no server. Your PIN is stored as a salted hash on this device."
                action={<Badge variant="success">Private</Badge>}
              />
            </div>
          </Card>

          {/* Data & storage --------------------------------------------------- */}
          <Card id="settings-data" className="scroll-mt-24 p-5">
            <SectionTitle icon={<Database aria-hidden />} title="Data & storage" />
            <p className="mt-2 max-w-[660px] text-[12.5px] leading-[1.6] text-muted-foreground">
              Wallets, transactions and reminders are stored on this device in{' '}
              <span className="font-medium text-foreground">IndexedDB</span> (a local NoSQL document
              store) with a localStorage fallback. Nothing is uploaded, and Bloom works offline once
              loaded.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="primary">{storage ?? 'IndexedDB'}</Badge>
              <Badge variant="outline">{sizeKb.toFixed(1)} KB</Badge>
              <Badge variant="outline">{wallets.length} wallets</Badge>
              <Badge variant="outline">{transactions.length} transactions</Badge>
              <Badge variant="outline">{reminders.length} reminders</Badge>
            </div>
            <div className="mt-3.5 rounded-2xl border border-border bg-background/45 px-3.5 py-3 text-[11.5px] leading-[1.6] text-muted-foreground dark:bg-black/20">
              <span className="font-medium text-foreground">Phone app and website are separate.</span>{' '}
              The Expo mobile app keeps its data in its own on-device storage, so this website cannot
              read it automatically. Export a backup and import it here (or on the phone) to move
              everything across. A backup never includes your PIN.
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
              <Button onClick={handleExport}>
                <Download aria-hidden />
                Export backup
              </Button>
              <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
                <Upload aria-hidden />
                Import backup
              </Button>
              <Button
                variant="ghost"
                className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink sm:ml-auto"
                onClick={() => setResetConfirmOpen(true)}
              >
                <RotateCcw aria-hidden />
                Reset app
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => void handleImportFile(event)}
              />
            </div>
          </Card>

          {/* About ------------------------------------------------------------ */}
          <Card id="settings-about" className="scroll-mt-24 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="grid size-10 flex-none place-items-center rounded-2xl border border-border bg-secondary text-primary-ink">
                  <Info className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-[14px] font-semibold tracking-[-0.015em] text-foreground">
                    Bloom Budget
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                    Version {__APP_VERSION__} · commit {__COMMIT_HASH__} ({__COMMIT_NAME__})
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                    Install it from your browser (Add to Home Screen) — it opens like an app and
                    works offline.
                  </p>
                </div>
              </div>
              {onOpenDownload && (
                <Button variant="secondary" onClick={onOpenDownload} className="flex-none self-start sm:self-auto">
                  <Smartphone aria-hidden />
                  Get the Android app
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Dialogs -------------------------------------------------------------- */}
      <Dialog
        open={nameOpen}
        onClose={() => setNameOpen(false)}
        title="Edit profile"
        description="Just the name shown on your dashboard."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setNameOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveName}>Save name</Button>
          </>
        }
      >
        <Field label="Your name" htmlFor="profile-name" error={nameError}>
          <Input
            id="profile-name"
            value={nameDraft}
            onChange={(event) => {
              setNameDraft(event.target.value);
              setNameError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') saveName();
            }}
            placeholder="e.g. Alex Rivera"
            maxLength={40}
            autoComplete="name"
          />
        </Field>
      </Dialog>

      <PinDialog
        open={pinOpen}
        mode={pinMode}
        onClose={() => setPinOpen(false)}
        onVerifyCurrent={verifyPin}
        onSavePin={async (pin) => {
          const ok = await setPin(pin);
          if (ok) {
            toast({
              title: pinMode === 'change' ? 'PIN updated' : 'PIN lock enabled',
              description: 'You will need this PIN next time Bloom opens.',
              tone: 'success',
            });
          }
          return ok;
        }}
      />

      <ConfirmDialog
        open={importConfirmOpen}
        onClose={() => {
          setImportConfirmOpen(false);
          setPendingImport(null);
        }}
        onConfirm={confirmImport}
        title="Import this backup?"
        description={
          pendingImport ? (
            <>
              <span className="font-medium text-foreground">{importFileName}</span> contains{' '}
              {pendingImport.wallets.length} wallets, {pendingImport.transactions.length}{' '}
              transactions and {pendingImport.reminders.length} reminders. Importing will replace
              the wallets, transactions and reminders on this device. Your PIN, theme and
              notification preference stay as they are.
            </>
          ) : undefined
        }
        confirmLabel="Replace my data"
        tone="destructive"
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => void handleReset()}
        title="Erase everything?"
        description="This deletes every wallet, transaction, reminder and your PIN from this browser and returns to the welcome screen. It cannot be undone."
        confirmLabel="Erase all data"
        tone="destructive"
      />
    </motion.div>
  );
}

function SectionTitle({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="grid size-7 place-items-center rounded-lg border border-border bg-secondary text-primary-ink [&_svg]:size-3.5">
        {icon}
      </span>
      <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-foreground">{title}</h2>
    </div>
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-2.5 py-2.5 sm:px-3.5">
      <p className="truncate text-[9.5px] font-medium leading-tight tracking-[0.01em] text-muted-foreground sm:text-[10.5px]">
        {label}
      </p>
      <p className="mt-1 font-mono text-[16px] font-semibold leading-none tabular-nums text-foreground sm:text-[17px]">
        {value}
      </p>
    </div>
  );
}

function SettingRow({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="grid size-9 flex-none place-items-center rounded-xl border border-border bg-secondary text-primary-ink [&_svg]:size-4">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">{description}</p>
      </div>
      {action && <div className="flex-none">{action}</div>}
    </div>
  );
}

function PinDialog({
  open,
  mode,
  onClose,
  onVerifyCurrent,
  onSavePin,
}: {
  open: boolean;
  mode: 'set' | 'change';
  onClose: () => void;
  onVerifyCurrent: (pin: string) => Promise<boolean>;
  onSavePin: (pin: string) => Promise<boolean>;
}) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setError(null);
    setBusy(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSave = async () => {
    setError(null);
    if (mode === 'change') {
      if (!isValidPin(currentPin)) {
        setError('Enter your current 4-digit PIN.');
        return;
      }
      setBusy(true);
      const valid = await onVerifyCurrent(currentPin);
      setBusy(false);
      if (!valid) {
        setError('That current PIN is not correct.');
        return;
      }
    }
    if (!isValidPin(newPin)) {
      setError('The new PIN must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('The new PINs do not match.');
      return;
    }
    setBusy(true);
    const saved = await onSavePin(newPin);
    setBusy(false);
    if (!saved) {
      setError('Could not save the PIN. Use 4 digits.');
      return;
    }
    reset();
    onClose();
  };

  const pinInput = (
    id: string,
    value: string,
    onChange: (value: string) => void,
    label: string,
  ) => (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 4))}
        placeholder="••••"
        className="font-mono text-center text-[20px] tracking-[0.5em]"
      />
    </Field>
  );

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={mode === 'change' ? 'Change your PIN' : 'Set up a PIN lock'}
      description="Four digits, stored only as a salted hash on this device."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} disabled={busy}>
            {mode === 'change' ? 'Update PIN' : 'Enable PIN lock'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {mode === 'change' && pinInput('pin-current', currentPin, setCurrentPin, 'Current PIN')}
        {pinInput('pin-new', newPin, setNewPin, 'New PIN')}
        {pinInput('pin-confirm', confirmPin, setConfirmPin, 'Confirm new PIN')}
        <Alert tone="info">
          If you forget your PIN you can reset the app from the lock screen, which erases local data
          on this device.
        </Alert>
        {error && (
          <Alert tone="error" role="alert">
            {error}
          </Alert>
        )}
      </div>
    </Dialog>
  );
}
