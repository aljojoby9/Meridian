"use server";

import { revalidatePath } from "next/cache";
import { SHOW_FORMATS, type ShowFormat } from "@/modules/catalog/domain/show-format";
import { container } from "@/server/container";
import { requireAdmin } from "@/server/guards";

export interface CreateShowState {
  error?: string;
  /** Set after a show was created, so the form can confirm and reset. */
  createdShowId?: string;
}

/** Server action behind the admin "Create show" form. */
export async function createShow(_prev: CreateShowState, formData: FormData): Promise<CreateShowState> {
  await requireAdmin();
  const format = String(formData.get("format") || "TWO_D");
  if (!SHOW_FORMATS.includes(format as ShowFormat)) return { error: "Choose a format." };

  const result = await container().admin.createShow.execute({
    movieId: String(formData.get("movieId") || ""),
    hallId: String(formData.get("hallId") || ""),
    startsAtLocal: String(formData.get("startsAt") || ""),
    format: format as ShowFormat,
    basePrice: Math.round(Number(formData.get("basePrice") || 0) * 100),
  });
  if (!result.ok) return { error: result.error };

  revalidatePath("/admin/shows");
  revalidatePath("/");
  return { createdShowId: result.showId };
}
