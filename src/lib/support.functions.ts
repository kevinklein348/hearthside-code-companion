import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";

export interface SupportHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface SupportRequestItem {
  id: string;
  question: string;
  contact: string | null;
  conversationHistory: SupportHistoryItem[];
  language: "de" | "en";
  status: "open" | "resolved";
  createdAt: string;
  resolvedAt: string | null;
}

const submitSchema = z.object({
  question: z.string().trim().min(5).max(2000),
  contact: z.string().trim().max(200).optional(),
  language: z.enum(["de", "en"]).default("de"),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      }),
    )
    .max(20)
    .default([]),
});

const statusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "resolved"]),
});

const deleteSchema = z.object({
  id: z.string().uuid(),
});

function createPublishableServerClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("Backend configuration is missing.");
  }
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function parseHistory(raw: Json): SupportHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const out: SupportHistoryItem[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === "object" &&
      !Array.isArray(entry) &&
      (entry["role"] === "user" || entry["role"] === "assistant") &&
      typeof entry["content"] === "string"
    ) {
      out.push({ role: entry["role"], content: entry["content"] });
    }
  }
  return out;
}

export const submitSupportRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => submitSchema.parse(data))
  .handler(async ({ data }) => {
    const supabasePublic = createPublishableServerClient();
    const cleanContact = data.contact && data.contact.length > 0 ? data.contact : null;

    const { error } = await supabasePublic.from("support_requests").insert({
      question: data.question,
      contact: cleanContact,
      conversation_history: data.conversationHistory.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      language: data.language,
      status: "open",
      resolved_at: null,
    });

    if (error) {
      console.error("[submitSupportRequest] insert failed:", error);
      throw new Error("Could not save support request.");
    }

    return { ok: true as const };
  });

export const getAdminInbox = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) {
      console.error("[getAdminInbox] role check failed:", roleError);
      throw new Error("Could not verify permissions.");
    }

    const emailClaim =
      typeof context.claims["email"] === "string" ? context.claims["email"] : null;

    if (!isAdmin) {
      return {
        isAdmin: false as const,
        userId: context.userId,
        userEmail: emailClaim,
        requests: [] as SupportRequestItem[],
      };
    }

    const { data, error } = await context.supabase
      .from("support_requests")
      .select("id, question, contact, conversation_history, language, status, created_at, resolved_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("[getAdminInbox] select failed:", error);
      throw new Error("Could not load support requests.");
    }

    const requests: SupportRequestItem[] = (data ?? []).map((row) => ({
      id: row.id,
      question: row.question,
      contact: row.contact,
      conversationHistory: parseHistory(row.conversation_history),
      language: row.language === "en" ? "en" : "de",
      status: row.status === "resolved" ? "resolved" : "open",
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
    }));

    return {
      isAdmin: true as const,
      userId: context.userId,
      userEmail: emailClaim,
      requests,
    };
  });

export const updateSupportRequestStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => statusSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) {
      throw new Error("Forbidden");
    }

    const { error } = await context.supabase
      .from("support_requests")
      .update({
        status: data.status,
        resolved_at: data.status === "resolved" ? new Date().toISOString() : null,
      })
      .eq("id", data.id);

    if (error) {
      console.error("[updateSupportRequestStatus] update failed:", error);
      throw new Error("Could not update support request.");
    }

    return { ok: true as const };
  });

export const deleteSupportRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => deleteSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) {
      throw new Error("Forbidden");
    }

    const { error } = await context.supabase
      .from("support_requests")
      .delete()
      .eq("id", data.id);

    if (error) {
      console.error("[deleteSupportRequest] delete failed:", error);
      throw new Error("Could not delete support request.");
    }

    return { ok: true as const };
  });