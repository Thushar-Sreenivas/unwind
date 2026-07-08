import { Toaster } from "@/components/ui/sonner";
import { MotionConfig } from "framer-motion";
import Break from "./break";
import CursorCountdown from "./cursor-countdown";
import Reminder from "./reminder";
import Settings from "./settings";
import Sounds from "./sounds";
import Widget from "./widget";

export default function Main() {
  const params = new URLSearchParams(location.search);
  const page = params.get("page");

  return (
    // "user" defers to the OS prefers-reduced-motion signal: framer-motion
    // animations degrade to instant/fade automatically when it's set,
    // with no behavior change otherwise.
    <MotionConfig reducedMotion="user">
      {page === "settings" && <Settings />}
      {page === "sounds" && <Sounds />}
      {page === "break" && <Break />}
      {page === "widget" && <Widget />}
      {page === "cursor" && <CursorCountdown />}
      {page === "reminder" && <Reminder />}
      <Toaster />
    </MotionConfig>
  );
}
