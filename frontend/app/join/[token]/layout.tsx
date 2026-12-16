import type { Metadata } from "next";

// Invite pages are private links: keep them out of search results.
export const metadata: Metadata = {
  title: "Join a group",
  robots: { index: false, follow: false },
};

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return children;
}
