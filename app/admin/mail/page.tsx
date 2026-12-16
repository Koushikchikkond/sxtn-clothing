import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  AdminMailComposer,
  type CustomerEmailOption,
} from "@/components/admin/admin-mail-composer";

export const metadata = { title: "Mail Customers — 6XTN Admin" };
export const dynamic = "force-dynamic";

export default async function AdminMailPage() {
  const auth = await requireAdmin();
  if (!auth.isAdmin) {
    redirect("/login?next=/admin/mail");
  }

  const supabase = createAdminClient();
  const [authRes, ordersRes, notifsRes] = await Promise.all([
    supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    (supabase.from("orders") as any).select("guest_email, shipping_address"),
    (supabase.from("product_notifications") as any).select("email"),
  ]);

  const customerMap = new Map<string, string>();
  const addEmail = (rawEmail: unknown, rawName?: unknown) => {
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    if (email.endsWith("@email.com") || /example\.com$/i.test(email)) return;
    const name = typeof rawName === "string" ? rawName.trim() : "";
    if (!customerMap.has(email) || (!customerMap.get(email) && name)) {
      customerMap.set(email, name);
    }
  };

  (authRes.data?.users || []).forEach((u) => {
    addEmail(u.email, u.user_metadata?.full_name || u.user_metadata?.name);
  });

  (ordersRes.data || []).forEach((o: any) => {
    const addrName = o.shipping_address?.fullName || o.shipping_address?.full_name;
    addEmail(o.guest_email, addrName);
    addEmail(o.shipping_address?.email, addrName);
  });

  (notifsRes.data || []).forEach((n: any) => {
    addEmail(n.email);
  });

  const customers: CustomerEmailOption[] = Array.from(customerMap.entries())
    .map(([email, name]) => ({ email, ...(name ? { name } : {}) }))
    .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-black uppercase tracking-wide text-black m-0">
          Mail Customers
        </h1>
        <p className="text-sm text-neutral-500 mt-1 m-0">
          Send direct emails and screenshots to customers via Resend.
        </p>
      </div>

      <AdminMailComposer customers={customers} />
    </div>
  );
}
