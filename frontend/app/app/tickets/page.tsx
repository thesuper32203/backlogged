import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import BrowsePage from "@/components/dashboard/BrowsePage";

export const metadata = {
  title: "Tickets — backlogged",
  robots: { index: false, follow: false },
};

export default async function AppTicketsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let username = "you";
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .single();
    if (profile?.username) username = profile.username;
  }

  return (
    <Suspense>
      <BrowsePage mode="auth" username={username} />
    </Suspense>
  );
}
