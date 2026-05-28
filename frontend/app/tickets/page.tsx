import { Suspense } from "react";
import BrowsePage from "@/components/dashboard/BrowsePage";

export const metadata = {
  title: "Browse Tickets — backlogged",
  description: "Browse real engineering tickets from open-source codebases.",
};

export default function PublicTicketsPage() {
  return (
    <Suspense>
      <BrowsePage mode="public" />
    </Suspense>
  );
}
