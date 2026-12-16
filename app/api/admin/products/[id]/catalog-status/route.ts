import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyUpcomingTag, getProductCatalogStatus, type ProductCatalogStatus } from "@/lib/product-status";
import { saveProductFitNoteContent, type ProductFitNoteContent } from "@/lib/fit-notes";
import { sendProductLiveNotificationEmail } from "@/lib/email/resend";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.isAdmin) {
      return auth.errorResponse!;
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const {
      status,
      skipDbUpdate = false,
      notifySubscribers,
      fitNote,
    }: {
      status?: ProductCatalogStatus;
      skipDbUpdate?: boolean;
      notifySubscribers?: boolean;
      fitNote?: ProductFitNoteContent | null;
    } = body;

    if (!status || !["live", "upcoming", "draft"].includes(status)) {
      return NextResponse.json(
        { error: "Invalid status. Must be 'live', 'upcoming', or 'draft'." },
        { status: 400 }
      );
    }

    const adminDb = createAdminClient();
    const { data: product, error: fetchErr } = await (adminDb.from("products") as any)
      .select("id, name, slug, price, compare_at_price, is_active, tags, product_images(url, position)")
      .eq("id", id)
      .single();

    if (fetchErr || !product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const previousStatus = getProductCatalogStatus(product);

    if (!skipDbUpdate) {
      const nextIsActive = status !== "draft";
      const nextTags = applyUpcomingTag(product.tags, status === "upcoming");

      const { error: updateErr } = await (adminDb.from("products") as any)
        .update({
          is_active: nextIsActive,
          tags: nextTags,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 });
      }
    }

    if (fitNote !== undefined) {
      await saveProductFitNoteContent(id, fitNote, adminDb);
    }

    // Send launch emails with product T-shirt image when moving Upcoming -> Live (or explicitly requested)
    const shouldNotify =
      status === "live" && (notifySubscribers === true || previousStatus === "upcoming");

    let notifiedCount = 0;

    if (shouldNotify) {
      const { data: pendingDemands } = await (adminDb.from("product_demands") as any)
        .select("id, email, size")
        .eq("product_id", id)
        .eq("status", "pending");

      const sortedImages = [...(product.product_images || [])].sort(
        (a: any, b: any) => (a.position ?? 0) - (b.position ?? 0)
      );
      const coverUrl = sortedImages[0]?.url || null;

      if (Array.isArray(pendingDemands) && pendingDemands.length > 0) {
        const sentIds: string[] = [];

        await Promise.all(
          pendingDemands.map(async (demand: { id: string; email: string; size?: string | null }) => {
            const emailRes = await sendProductLiveNotificationEmail({
              to: demand.email,
              productName: product.name,
              productSlug: product.slug,
              productImageUrl: coverUrl,
              price: Number(product.price) || 0,
              compareAtPrice: product.compare_at_price ?? null,
              requestedSize: demand.size ?? null,
            });
            if (emailRes?.success) {
              sentIds.push(demand.id);
            }
          })
        );

        if (sentIds.length > 0) {
          await (adminDb.from("product_demands") as any)
            .update({ status: "notified" })
            .in("id", sentIds);
          notifiedCount = sentIds.length;
        }
      }
    }

    revalidatePath("/");
    revalidatePath("/collections/[slug]", "page");
    revalidatePath(`/products/${product.slug}`);
    revalidatePath("/admin/products");
    revalidatePath("/admin/demands");

    return NextResponse.json({
      success: true,
      status,
      notifiedCount,
    });
  } catch (err: unknown) {
    console.error("[POST /api/admin/products/[id]/catalog-status] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
