import AutoLaunch from "auto-launch";

const AppLauncher = new AutoLaunch({ name: "Unwind" });

export function setAutoLauch(autoLaunch: boolean): void {
  if (process.env.NODE_ENV !== "development") {
    if (autoLaunch) {
      AppLauncher.enable();
    } else {
      AppLauncher.disable();
    }
  }
}
