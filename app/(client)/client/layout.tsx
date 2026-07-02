import { RoleShell } from "@/components/layout/role-shell";
import { requireRole } from "@/features/auth/guards";

export const dynamic = "force-dynamic";

export default async function ClientLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole(["client"]);

  return (
    <RoleShell profile={profile} role="client">
      {children}
    </RoleShell>
  );
}
