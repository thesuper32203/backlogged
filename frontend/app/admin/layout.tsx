import { notFound } from "next/navigation";
import Link from "next/link";
import { getAdminUser } from "@/lib/admin-auth";

export const metadata = {
  title: "Admin — backlogged",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdminUser();
  if (!admin) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link href="/admin/challenges" className="font-mono text-sm font-semibold tracking-tight text-orange">
              backlogged
            </Link>
            <span className="font-mono text-xs text-muted-foreground">/ admin</span>
          </div>
          <div className="flex items-center gap-4 font-mono text-xs text-muted-foreground">
            <Link href="/admin/challenges" className="transition-colors hover:text-foreground">
              Challenges
            </Link>
            <Link
              href="/admin/challenges/new"
              className="bg-orange px-3 py-1.5 text-orange-foreground transition-opacity hover:opacity-90"
            >
              + New
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
