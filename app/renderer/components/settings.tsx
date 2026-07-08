import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackgroundStyle,
  HookMode,
  Settings as SettingsType,
  SoundType,
} from "../../types/settings";
import Scene from "./break/scene";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

const SOUND_OPTIONS = [
  { value: SoundType.None, label: "None" },
  { value: SoundType.Chime, label: "Chime" },
  { value: SoundType.Tide, label: "Tide" },
  { value: SoundType.Wood, label: "Wood" },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-rounded mt-8 mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-white/40">
      {children}
    </h2>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
      <Label className="text-sm text-white/85">{label}</Label>
      {children}
    </div>
  );
}

function Stepper({
  value,
  onChange,
  min,
  max,
  step,
  unit,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
  unit: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        className="h-7 w-7 rounded-full bg-white/10 text-white/70 hover:bg-white/20"
        onClick={() => onChange(Math.max(min, value - step))}
      >
        −
      </button>
      <span className="w-16 text-center text-sm text-white/85 tabular">
        {value} {unit}
      </span>
      <button
        className="h-7 w-7 rounded-full bg-white/10 text-white/70 hover:bg-white/20"
        onClick={() => onChange(Math.min(max, value + step))}
      >
        +
      </button>
    </div>
  );
}

export default function Settings() {
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    ipcRenderer.invokeGetSettings().then((s) => setSettings(s as SettingsType));
    ipcRenderer.invokeSetAppInitialized();
  }, []);

  const update = useCallback((patch: Partial<SettingsType>) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        ipcRenderer.invokeSetSettings(next);
      }, 300);
      return next;
    });
  }, []);

  if (!settings) return null;

  return (
    <div
      className="h-full overflow-y-auto px-8 pb-8 text-white"
      style={{ background: "var(--unwind-ink)" }}
    >
      <h1 className="font-rounded pt-8 text-2xl font-semibold">Unwind</h1>
      <p className="mt-1 text-sm text-white/50">
        Twenty seconds of far away, every twenty minutes.
      </p>

      <SectionTitle>Rhythm</SectionTitle>
      <div className="space-y-2">
        <Row label="Work between breaks">
          <Stepper
            value={Math.round(settings.breakFrequencySeconds / 60)}
            onChange={(v) => update({ breakFrequencySeconds: v * 60 })}
            min={5}
            max={60}
            step={5}
            unit="min"
          />
        </Row>
        <Row label="Break length">
          <Stepper
            value={settings.breakLengthSeconds}
            onChange={(v) => update({ breakLengthSeconds: v })}
            min={10}
            max={120}
            step={10}
            unit="sec"
          />
        </Row>
        <Row label="Start Unwind at login">
          <Switch
            checked={settings.autoLaunch}
            onCheckedChange={(v) => update({ autoLaunch: v })}
          />
        </Row>
      </div>

      <SectionTitle>Stay out of the way</SectionTitle>
      <div className="space-y-2">
        <Row label="Pause during calls">
          <Switch
            checked={settings.pauseOnMic}
            onCheckedChange={(v) => update({ pauseOnMic: v })}
          />
        </Row>
        <Row label="Pause when an app is fullscreen">
          <Switch
            checked={settings.pauseOnFullscreen}
            onCheckedChange={(v) => update({ pauseOnFullscreen: v })}
          />
        </Row>
        <Row label="Pause while presenting or recording">
          <Switch
            checked={settings.pauseOnCapture}
            onCheckedChange={(v) => update({ pauseOnCapture: v })}
          />
        </Row>
        <Row label="Reset timer after 5 minutes away">
          <Switch
            checked={settings.idleResetEnabled}
            onCheckedChange={(v) => update({ idleResetEnabled: v })}
          />
        </Row>
      </div>

      <SectionTitle>Scene</SectionTitle>
      <div className="grid grid-cols-3 gap-3">
        {[
          { style: BackgroundStyle.Gradient, label: "Gradient" },
          { style: BackgroundStyle.Blur, label: "Blur" },
          { style: BackgroundStyle.Solid, label: "Solid" },
        ].map(({ style, label }) => (
          <button
            key={style}
            onClick={() => update({ backgroundStyle: style })}
            className={`relative h-24 overflow-hidden rounded-xl border-2 transition-colors ${
              settings.backgroundStyle === style
                ? "border-[var(--unwind-apricot)]"
                : "border-transparent hover:border-white/20"
            }`}
          >
            <div className="absolute inset-0">
              {style === BackgroundStyle.Blur ? (
                // Vibrancy can't render in a preview; suggest it.
                <div className="h-full w-full bg-gradient-to-br from-white/25 to-white/5 backdrop-blur" />
              ) : (
                <Scene style={style} seed={2} themeId={settings.theme} />
              )}
            </div>
            <span className="absolute bottom-1.5 left-0 right-0 text-center text-xs text-white/85">
              {label}
            </span>
          </button>
        ))}
      </div>

      <SectionTitle>Sound</SectionTitle>
      <div className="space-y-2">
        <div className="grid grid-cols-4 gap-2">
          {SOUND_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => {
                update({ soundType: value });
                if (value !== SoundType.None) {
                  ipcRenderer.invokeStartSound(
                    value,
                    settings.breakSoundVolume,
                  );
                }
              }}
              className={`rounded-xl px-3 py-2.5 text-sm transition-colors ${
                settings.soundType === value
                  ? "bg-[var(--unwind-apricot)] text-[#1c1022] font-medium"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <Row label="Volume">
          <div className="w-40">
            <Slider
              value={[settings.breakSoundVolume]}
              min={0}
              max={1}
              step={0.05}
              onValueChange={([v]) => update({ breakSoundVolume: v })}
            />
          </div>
        </Row>
      </div>

      <SectionTitle>When a break starts</SectionTitle>
      <div className="space-y-2">
        <div className="flex gap-1 rounded-xl bg-white/5 p-1">
          {[
            { mode: HookMode.Shortcut, label: "Shortcut" },
            { mode: HookMode.Shell, label: "Shell" },
          ].map(({ mode, label }) => (
            <button
              key={mode}
              onClick={() => update({ hookMode: mode })}
              className={`flex-1 rounded-lg py-1.5 text-sm transition-colors ${
                settings.hookMode === mode
                  ? "bg-white/15 text-white"
                  : "text-white/50 hover:text-white/80"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <Input
          value={settings.hookCommand}
          onChange={(e) => update({ hookCommand: e.target.value })}
          placeholder={
            settings.hookMode === HookMode.Shortcut
              ? "Shortcut name — e.g. Pause my music"
              : "Shell command — e.g. spotify pause"
          }
          className="border-white/10 bg-white/5 text-white placeholder:text-white/30"
        />
        <p className="px-1 text-xs text-white/40">
          Runs quietly when each break begins. Failures are logged, never shown.
        </p>
      </div>

      <p className="mt-10 text-center text-xs text-white/30">Unwind v1.0</p>
    </div>
  );
}
