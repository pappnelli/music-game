import { notFound } from "next/navigation";
import Showcase from "./Showcase";

export const metadata = { title: "UI-elemek", robots: { index: false, follow: false } };

/** Every shared component with all its states, for checking consistency. Development only. */
export default function UiShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Showcase />;
}
