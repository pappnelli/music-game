import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isAdmin } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Anyone else gets the ordinary "not found" page. The API routes check again on their own.
  if (!await isAdmin(await headers())) notFound();
  return children;
}
