import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getAdminUser } from "@/lib/admin-auth";
import AppHeader from "@/components/dashboard/AppHeader";
import DashboardClient from "./DashboardClient";
import {
  getUserDomainStats,
  getChallengeOfDay,
  getDomains,
  loadBrowseChallenges,
  completedIdsForUser,
} from "@/lib/challenges-server";

export const metadata = {
  title: "Dashboard — backlogged",
  robots: { index: false, follow: false },
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const firstName = user.name?.split(" ")[0] ?? "there";
  const admin = await getAdminUser();

  const [domainStats, challengeOfDay, domains, completedIds] = await Promise.all([
    getUserDomainStats(user.id),
    getChallengeOfDay(),
    getDomains(),
    completedIdsForUser(user.id),
  ]);

  const { challenges } = await loadBrowseChallenges({ completedIds });

  return (
    <>
      <AppHeader mode="auth" username={user.name ?? undefined} image={user.image ?? undefined} />

      <main>
        {/* Greeting */}
        <div
          style={{
            maxWidth: 1040,
            margin: "0 auto",
            padding: "28px 24px 0",
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 22,
              fontWeight: 700,
              color: "#ECEAE4",
              letterSpacing: "-.02em",
            }}
          >
            {greeting()},{" "}
            <span style={{ color: "#E08A4F" }}>{firstName}</span>
          </h1>
          <p
            style={{
              margin: "6px 0 0",
              fontSize: 13,
              color: "#6A6864",
              fontFamily: "var(--font-geist-mono), monospace",
              letterSpacing: ".04em",
            }}
          >
            Select a sector to explore challenges or jump into today&rsquo;s pick.
          </p>

          {admin && (
            <Link
              href="/admin/challenges?status=draft"
              style={{
                display: "inline-block",
                marginTop: 14,
                padding: "8px 14px",
                border: "1px solid rgba(16,185,129,.5)",
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 600,
                color: "#34D399",
                fontFamily: "var(--font-geist-mono), monospace",
                letterSpacing: ".04em",
              }}
            >
              Review draft challenges →
            </Link>
          )}
        </div>

        <DashboardClient
          domainStats={domainStats}
          challengeOfDay={challengeOfDay}
          challenges={challenges}
          domains={domains}
        />
      </main>
    </>
  );
}
