import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import NumberFlow from "@number-flow/react";
import { spring } from "../lib/motion";
import {
  BackgroundStyle,
  HookMode,
  Settings as SettingsType,
  SoundType,
} from "../../types/settings";
import Scene from "./break/scene";
import { THEMES, getTheme } from "../lib/themes";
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

type SectionId = "breaks" | "appearance" | "reminders" | "sounds" | "advanced";

const SECTIONS: { id: SectionId; label: string; icon: string }[] = [
  { id: "breaks", label: "Breaks", icon: "◷" },
  { id: "appearance", label: "Appearance", icon: "✦" },
  { id: "reminders", label: "Reminders", icon: "☺" },
  { id: "sounds", label: "Sounds", icon: "♪" },
  { id: "advanced", label: "Advanced", icon: "⚙" },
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
      <motion.button
        whileTap={{ scale: 0.9 }}
        transition={spring}
        className="h-7 w-7 rounded-full bg-white/10 text-white/70 hover:bg-white/20"
        onClick={() => onChange(Math.max(min, value - step))}
      >
        −
      </motion.button>
      <span className="w-16 text-center text-sm text-white/85 tabular">
        <NumberFlow value={value} /> {unit}
      </span>
      <motion.button
        whileTap={{ scale: 0.9 }}
        transition={spring}
        className="h-7 w-7 rounded-full bg-white/10 text-white/70 hover:bg-white/20"
        onClick={() => onChange(Math.min(max, value + step))}
      >
        +
      </motion.button>
    </div>
  );
}

interface SectionProps {
  settings: SettingsType;
  update: (patch: Partial<SettingsType>) => void;
}

export default function Settings() {
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);
  const [section, setSection] = useState<SectionId>("breaks");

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
      className="flex h-full text-white"
      style={{ background: "var(--unwind-ink)" }}
    >
      <nav className="flex w-44 shrink-0 flex-col gap-1 border-r border-white/8 p-3 pt-8">
        <h1 className="font-rounded mb-4 px-3 text-lg font-semibold">Unwind</h1>
        {SECTIONS.map(({ id, label, icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
              section === id
                ? "text-white"
                : "text-white/55 hover:text-white/85"
            }`}
          >
            {section === id && (
              <motion.div
                layoutId="settings-active-pill"
                className="absolute inset-0 rounded-lg bg-white/10"
                transition={spring}
              />
            )}
            <span className="relative w-4 text-center" aria-hidden>
              {icon}
            </span>
            <span className="relative">{label}</span>
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto px-7 pb-8 pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {section === "breaks" && (
              <BreaksSection settings={settings} update={update} />
            )}
            {section === "appearance" && (
              <AppearanceSection settings={settings} update={update} />
            )}
            {section === "reminders" && (
              <RemindersSection settings={settings} update={update} />
            )}
            {section === "sounds" && (
              <SoundsSection settings={settings} update={update} />
            )}
            {section === "advanced" && (
              <AdvancedSection settings={settings} update={update} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function BreaksSection({ settings, update }: SectionProps) {
  return (
    <>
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
    </>
  );
}

function AppearanceSection({ settings, update }: SectionProps) {
  return (
    <>
      <SectionTitle>Theme</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        {Object.values(THEMES).map((theme) => (
          <motion.button
            key={theme.id}
            whileTap={{ scale: 0.98 }}
            onClick={() => update({ theme: theme.id })}
            className={`relative h-24 overflow-hidden rounded-xl border-2 transition-colors ${
              settings.theme === theme.id
                ? "border-[var(--unwind-apricot)]"
                : "border-transparent hover:border-white/20"
            }`}
          >
            <div className="absolute inset-0">
              <Scene
                style={BackgroundStyle.Gradient}
                seed={2}
                themeId={theme.id}
              />
            </div>
            <span className="absolute bottom-1.5 left-0 right-0 text-center text-xs font-medium text-white/90 drop-shadow">
              {theme.name}
            </span>
          </motion.button>
        ))}
      </div>

      <SectionTitle>Scene</SectionTitle>
      <div className="grid grid-cols-4 gap-3">
        {[
          { style: BackgroundStyle.Gradient, label: "Gradient" },
          { style: BackgroundStyle.Fluid, label: "Fluid" },
          { style: BackgroundStyle.Blur, label: "Blur" },
          { style: BackgroundStyle.Solid, label: "Solid" },
        ].map(({ style, label }) => (
          <button
            key={style}
            onClick={() => update({ backgroundStyle: style })}
            className={`relative h-20 overflow-hidden rounded-xl border-2 transition-colors ${
              settings.backgroundStyle === style
                ? "border-[var(--unwind-apricot)]"
                : "border-transparent hover:border-white/20"
            }`}
          >
            <div className="absolute inset-0">
              {style === BackgroundStyle.Blur ? (
                <div className="h-full w-full bg-gradient-to-br from-white/25 to-white/5 backdrop-blur" />
              ) : style === BackgroundStyle.Fluid ? (
                // Static preview: a real mesh per tile is GPU overkill.
                <div
                  className="h-full w-full"
                  style={{
                    background: `linear-gradient(135deg, ${getTheme(settings.theme).meshColors.join(", ")})`,
                  }}
                />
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
    </>
  );
}

function RemindersSection({ settings, update }: SectionProps) {
  return (
    <>
      <SectionTitle>Posture</SectionTitle>
      <div className="space-y-2">
        <Row label="Gentle posture reminders">
          <Switch
            checked={settings.postureReminder.enabled}
            onCheckedChange={(v) =>
              update({
                postureReminder: { ...settings.postureReminder, enabled: v },
              })
            }
          />
        </Row>
        <Row label="Every">
          <Stepper
            value={settings.postureReminder.intervalMinutes}
            onChange={(v) =>
              update({
                postureReminder: {
                  ...settings.postureReminder,
                  intervalMinutes: v,
                },
              })
            }
            min={5}
            max={60}
            step={5}
            unit="min"
          />
        </Row>
      </div>

      <SectionTitle>Blinking</SectionTitle>
      <div className="space-y-2">
        <Row label="Gentle blink reminders">
          <Switch
            checked={settings.blinkReminder.enabled}
            onCheckedChange={(v) =>
              update({
                blinkReminder: { ...settings.blinkReminder, enabled: v },
              })
            }
          />
        </Row>
        <Row label="Every">
          <Stepper
            value={settings.blinkReminder.intervalMinutes}
            onChange={(v) =>
              update({
                blinkReminder: {
                  ...settings.blinkReminder,
                  intervalMinutes: v,
                },
              })
            }
            min={2}
            max={30}
            step={1}
            unit="min"
          />
        </Row>
      </div>

      <SectionTitle>Placement</SectionTitle>
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            { pos: "top-left", label: "Top left" },
            { pos: "top-right", label: "Top right" },
            { pos: "bottom-left", label: "Bottom left" },
            { pos: "bottom-right", label: "Bottom right" },
          ] as const
        ).map(({ pos, label }) => (
          <button
            key={pos}
            onClick={() => update({ reminderPosition: pos })}
            className={`rounded-xl px-3 py-2.5 text-sm transition-colors ${
              settings.reminderPosition === pos
                ? "bg-[var(--unwind-apricot)] font-medium text-[#1c1022]"
                : "bg-white/5 text-white/70 hover:bg-white/10"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <SectionTitle>Before each break</SectionTitle>
      <Row label="Countdown follows your cursor">
        <Switch
          checked={settings.cursorCountdown}
          onCheckedChange={(v) => update({ cursorCountdown: v })}
        />
      </Row>
    </>
  );
}

function SoundsSection({ settings, update }: SectionProps) {
  return (
    <>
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
    </>
  );
}

function AdvancedSection({ settings, update }: SectionProps) {
  return (
    <>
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
    </>
  );
}
