import { getSessionUser } from "@/lib/session";
import { redirect } from "next/navigation";
import AppHeader from "@/components/dashboard/AppHeader";

export const metadata = {
  title: "Settings — backlogged",
  robots: { index: false, follow: false },
};

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader mode="auth" username={user.name ?? "you"} image={user.image ?? undefined} />
      <main className="mx-auto w-full max-w-[960px] flex-1 px-6 py-10">
        <h1 className="font-mono text-sm font-semibold text-foreground border-b border-border pb-4 mb-8">
          Settings
        </h1>
        <p className="font-mono text-xs text-muted-foreground">Nothing here yet.</p>
      </main>
    </div>
  );
}
