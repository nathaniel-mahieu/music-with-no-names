import { PianoKiosk } from "./PianoKiosk";
import "./practice-tools.css";

export const dynamic = "force-static";
export const metadata = { title: "Sound Finder", description: "Piano practice with Sound Finder, Immersion, Absolute Pitch and Interval Glow." };

export default function KioskPage() {
  return <PianoKiosk cacheShell={process.env.GITHUB_PAGES === "true"} />;
}
