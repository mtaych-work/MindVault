import { redirect } from "next/navigation";
import { getSessionAccess } from "@/lib/account-access";
import { AppTipsProvider } from "@/components/AppTips";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, expired } = await getSessionAccess();

  if (expired) redirect("/trial-expired");
  if (!session) {
    redirect("/login");
  }

  return <AppTipsProvider><div className="min-h-screen">{children}</div></AppTipsProvider>;
}
