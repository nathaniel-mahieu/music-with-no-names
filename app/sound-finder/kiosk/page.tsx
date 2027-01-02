import { PianoKiosk } from "./PianoKiosk";
import "./practice-tools.css";

export const dynamic = "force-static";
export const metadata = { title: "Sound Finder", description: "Piano practice that opens in Interval Glow, with Sound Finder, Immersion and Absolute Pitch one tap away." };

export default function KioskPage() {
  return <PianoKiosk cacheShell={process.env.GITHUB_PAGES === "true"} />;
}
