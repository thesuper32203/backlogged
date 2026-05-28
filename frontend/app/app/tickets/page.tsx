import { Suspense } from "react";
import BrowsePage from "@/components/dashboard/BrowsePage";

export const metadata = {
  title: "Tickets — backlogged",
  robots: { index: false, follow: false },
};

export default function AppTicketsPage() {
  return (
    <Suspense>
      <BrowsePage mode="auth" />
    </Suspense>
  );
}
