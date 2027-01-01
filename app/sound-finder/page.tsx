import { SoundFinderApp } from "./SoundFinderApp";

export const dynamic = "force-static";
export const metadata = { title: "Sound Finder", description: "Learn piano phrases by ear with a live grand staff." };

export default function SoundFinderPage() {
  return <SoundFinderApp />;
}
