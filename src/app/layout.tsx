import type { Metadata } from "next";
import "@fontsource/open-sans/600.css";
import "@fontsource/open-sans/700.css";
import "@fontsource/lato/400.css";
import "@fontsource/lato/400-italic.css";
import "@fontsource/lato/700.css";
import "./globals.css";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = { title: "Talk, Don't Type", description: "Voice notes to service records. Demo data." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Shell>{children}</Shell></body></html>;
}
