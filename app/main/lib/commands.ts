import { execFile } from "child_process";
import log from "electron-log";
import { HookMode, Settings } from "../../types/settings";

export function buildHookInvocation(
  mode: HookMode,
  command: string,
): { file: string; args: string[] } | null {
  const trimmed = command.trim();
  if (!trimmed) return null;
  if (mode === HookMode.Shortcut) {
    return { file: "/usr/bin/shortcuts", args: ["run", trimmed] };
  }
  return { file: "/bin/zsh", args: ["-lc", trimmed] };
}

// Fire-and-forget: a failing hook must never delay or block a break.
export function runBreakHook(settings: Settings): void {
  const invocation = buildHookInvocation(
    settings.hookMode,
    settings.hookCommand,
  );
  if (!invocation) return;

  execFile(
    invocation.file,
    invocation.args,
    { timeout: 10_000 },
    (error, stdout, stderr) => {
      if (error) {
        log.warn(`Break hook failed: ${error.message} ${stderr}`);
      } else if (stdout.trim()) {
        log.info(`Break hook output: ${stdout.trim()}`);
      }
    },
  );
}

export function lockScreen(): void {
  // Sleeps the display; with "require password immediately" this locks the Mac.
  execFile("/usr/bin/pmset", ["displaysleepnow"], (error) => {
    if (error) log.warn(`Lock screen failed: ${error.message}`);
  });
}
