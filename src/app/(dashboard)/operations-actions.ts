"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/db";
import { requireWorkspaceAuth } from "@/lib/tenant";
import { requirePermission } from "@/lib/permissions";
import { logAuditEvent } from "@/lib/audit";
import { roundMoney } from "@/lib/money";
import { encryptSecret } from "@/lib/secret-box";

export type OpActionResult<T = unknown> = {
  ok: boolean;
  error?: string;
  data?: T;
};

function errMessage(e: unknown): string {
  if (e instanceof Error) {
    if (e.message.startsWith("Unauthorized") || e.message.startsWith("Forbidden")) {
      return e.message;
    }
    console.error("[Operations Action Error]:", e);
  }
  return "Operation failed. Please try again.";
}

/* ------------------------------------------------------------------ */
/* Expenses                                                           */
/* ------------------------------------------------------------------ */

const expenseSchema = z.object({
  category: z.enum(["RENT", "UTILITIES", "SALARY", "MAINTENANCE", "SUPPLIES", "OTHER"]),
  description: z.string().trim().min(2, "Description is required").max(200),
  amount: z.number().positive("Amount must be greater than zero").max(100_000_000),
  date: z.string().min(1, "Date is required"),
  notes: z.string().trim().max(500).optional(),
});

export async function createExpenseAction(input: {
  category: string;
  description: string;
  amount: number | string;
  date: string;
  notes?: string;
}): Promise<OpActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "expenses.manage");

    const parsed = expenseSchema.safeParse({
      category: input.category,
      description: input.description,
      amount: roundMoney(Number(input.amount)),
      date: input.date,
      notes: input.notes || undefined,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid expense data" };
    }

    const parsedDate = new Date(parsed.data.date);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: "Invalid expense date" };
    }

    const expense = await prisma.expense.create({
      data: {
        gymId: ctx.gym.id,
        category: parsed.data.category,
        description: parsed.data.description,
        amount: parsed.data.amount,
        date: parsedDate,
        notes: parsed.data.notes || null,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "EXPENSE_CREATE",
      resource: "expense",
      resourceId: expense.id,
      metadata: { category: expense.category, amount: expense.amount },
    });

    revalidatePath("/expenses");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMessage(e) };
  }
}

export async function deleteExpenseAction(expenseId: string): Promise<OpActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "expenses.manage");

    const existing = await prisma.expense.findFirst({
      where: { id: expenseId, gymId: ctx.gym.id },
    });
    if (!existing) return { ok: false, error: "Expense record not found" };

    await prisma.expense.delete({ where: { id: existing.id } });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "EXPENSE_DELETE",
      resource: "expense",
      resourceId: existing.id,
      metadata: { category: existing.category, amount: existing.amount },
    });

    revalidatePath("/expenses");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMessage(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Equipment                                                          */
/* ------------------------------------------------------------------ */

const equipmentSchema = z.object({
  name: z.string().trim().min(2, "Equipment name is required").max(120),
  category: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(80).optional(),
  purchaseDate: z.string().optional(),
  purchasePrice: z.number().min(0).max(100_000_000).optional(),
  condition: z.enum(["GOOD", "FAIR", "POOR", "MAINTENANCE"]),
  lastMaintenance: z.string().optional(),
  nextMaintenance: z.string().optional(),
  notes: z.string().trim().max(500).optional(),
});

function parseOptionalDate(value?: string): Date | null {
  if (!value || !value.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function createEquipmentAction(input: {
  name: string;
  category?: string;
  brand?: string;
  purchaseDate?: string;
  purchasePrice?: string | number;
  condition: string;
  lastMaintenance?: string;
  nextMaintenance?: string;
  notes?: string;
}): Promise<OpActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "equipment.manage");

    const priceNum =
      input.purchasePrice !== undefined && String(input.purchasePrice).trim() !== ""
        ? roundMoney(Number(input.purchasePrice))
        : undefined;

    const parsed = equipmentSchema.safeParse({
      name: input.name,
      category: input.category || undefined,
      brand: input.brand || undefined,
      purchaseDate: input.purchaseDate || undefined,
      purchasePrice: priceNum,
      condition: input.condition || "GOOD",
      lastMaintenance: input.lastMaintenance || undefined,
      nextMaintenance: input.nextMaintenance || undefined,
      notes: input.notes || undefined,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid equipment details" };
    }

    const eq = await prisma.equipment.create({
      data: {
        gymId: ctx.gym.id,
        name: parsed.data.name,
        category: parsed.data.category || null,
        brand: parsed.data.brand || null,
        purchaseDate: parseOptionalDate(parsed.data.purchaseDate),
        purchasePrice: parsed.data.purchasePrice ?? null,
        condition: parsed.data.condition,
        lastMaintenance: parseOptionalDate(parsed.data.lastMaintenance),
        nextMaintenance: parseOptionalDate(parsed.data.nextMaintenance),
        notes: parsed.data.notes || null,
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "EQUIPMENT_CREATE",
      resource: "equipment",
      resourceId: eq.id,
      metadata: { name: eq.name, condition: eq.condition },
    });

    revalidatePath("/equipment");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMessage(e) };
  }
}

export async function updateEquipmentConditionAction(input: {
  equipmentId: string;
  condition: "GOOD" | "FAIR" | "POOR" | "MAINTENANCE";
  lastMaintenance?: string;
  nextMaintenance?: string;
  notes?: string;
}): Promise<OpActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "equipment.manage");

    const existing = await prisma.equipment.findFirst({
      where: { id: input.equipmentId, gymId: ctx.gym.id },
    });
    if (!existing) return { ok: false, error: "Equipment not found" };

    await prisma.equipment.update({
      where: { id: existing.id },
      data: {
        condition: input.condition,
        ...(input.lastMaintenance !== undefined
          ? { lastMaintenance: parseOptionalDate(input.lastMaintenance) }
          : {}),
        ...(input.nextMaintenance !== undefined
          ? { nextMaintenance: parseOptionalDate(input.nextMaintenance) }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes.trim() || null } : {}),
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "EQUIPMENT_UPDATE",
      resource: "equipment",
      resourceId: existing.id,
      metadata: { name: existing.name, condition: input.condition },
    });

    revalidatePath("/equipment");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMessage(e) };
  }
}

export async function deleteEquipmentAction(equipmentId: string): Promise<OpActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "equipment.manage");

    const existing = await prisma.equipment.findFirst({
      where: { id: equipmentId, gymId: ctx.gym.id },
    });
    if (!existing) return { ok: false, error: "Equipment not found" };

    await prisma.equipment.delete({ where: { id: existing.id } });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "EQUIPMENT_DELETE",
      resource: "equipment",
      resourceId: existing.id,
      metadata: { name: existing.name },
    });

    revalidatePath("/equipment");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMessage(e) };
  }
}

/* ------------------------------------------------------------------ */
/* WhatsApp Settings                                                  */
/* ------------------------------------------------------------------ */

const whatsappSettingsSchema = z.object({
  provider: z.enum(["meta", "twilio"]),
  phoneNumberId: z.string().trim().max(120).optional(),
  businessId: z.string().trim().max(120).optional(),
  apiKey: z.string().trim().max(500).optional(),
  isActive: z.boolean(),
});

export async function saveWhatsAppSettingsAction(input: {
  provider: string;
  phoneNumberId?: string;
  businessId?: string;
  apiKey?: string;
  isActive: boolean;
}): Promise<OpActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: true }
    );
    requirePermission(ctx, "automation.manage");

    const parsed = whatsappSettingsSchema.safeParse({
      provider: input.provider === "twilio" ? "twilio" : "meta",
      phoneNumberId: input.phoneNumberId || undefined,
      businessId: input.businessId || undefined,
      apiKey: input.apiKey || undefined,
      isActive: Boolean(input.isActive),
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid WhatsApp config" };
    }

    const existing = await prisma.whatsAppSettings.findUnique({
      where: { gymId: ctx.gym.id },
      select: { id: true, apiKey: true },
    });

    const rawNewApiKey = parsed.data.apiKey?.trim();
    const encryptedNewApiKey = rawNewApiKey ? encryptSecret(rawNewApiKey) : null;
    const resolvedApiKey = encryptedNewApiKey || existing?.apiKey || null;
    if (parsed.data.isActive && (!resolvedApiKey || !parsed.data.phoneNumberId)) {
      return {
        ok: false,
        error: "Phone Number / Sender ID and API Key / Auth Token are required to enable WhatsApp.",
      };
    }

    await prisma.$transaction([
      prisma.whatsAppSettings.upsert({
        where: { gymId: ctx.gym.id },
        create: {
          gymId: ctx.gym.id,
          provider: parsed.data.provider,
          phoneNumberId: parsed.data.phoneNumberId || null,
          businessId: parsed.data.businessId || null,
          apiKey: resolvedApiKey,
          isActive: parsed.data.isActive,
        },
        update: {
          provider: parsed.data.provider,
          phoneNumberId: parsed.data.phoneNumberId || null,
          businessId: parsed.data.businessId || null,
          ...(encryptedNewApiKey ? { apiKey: encryptedNewApiKey } : {}),
          isActive: parsed.data.isActive,
        },
      }),
      prisma.gymSettings.upsert({
        where: { gymId: ctx.gym.id },
        create: { gymId: ctx.gym.id, enableWhatsapp: parsed.data.isActive },
        update: { enableWhatsapp: parsed.data.isActive },
      }),
    ]);

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "WHATSAPP_SETTINGS_UPDATE",
      resource: "whatsapp_settings",
      metadata: { provider: parsed.data.provider, isActive: parsed.data.isActive },
    });

    revalidatePath("/settings");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMessage(e) };
  }
}

/* ------------------------------------------------------------------ */
/* Support Tickets                                                    */
/* ------------------------------------------------------------------ */

const ticketSchema = z.object({
  subject: z.string().trim().min(4, "Subject must be at least 4 characters").max(160),
  description: z.string().trim().min(10, "Please describe the issue in at least 10 characters").max(2000),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
});

export async function createSupportTicketAction(input: {
  subject: string;
  description: string;
  priority: string;
}): Promise<OpActionResult> {
  try {
    const ctx = await requireWorkspaceAuth(
      ["GYM_OWNER", "GYM_ADMIN", "SUPER_ADMIN"],
      { requireEmailVerified: false }
    );
    requirePermission(ctx, "settings.manage");

    const parsed = ticketSchema.safeParse({
      subject: input.subject,
      description: input.description,
      priority: input.priority || "NORMAL",
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid support ticket" };
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        gymId: ctx.gym.id,
        userId: ctx.user.id,
        subject: parsed.data.subject,
        description: parsed.data.description,
        priority: parsed.data.priority,
        status: "OPEN",
      },
    });

    await logAuditEvent({
      userId: ctx.user.id,
      gymId: ctx.gym.id,
      action: "SUPPORT_TICKET_CREATE",
      resource: "support_ticket",
      resourceId: ticket.id,
      metadata: { priority: ticket.priority },
    });

    revalidatePath("/support");
    revalidatePath("/admin");
    return { ok: true, data: { id: ticket.id } };
  } catch (e) {
    return { ok: false, error: errMessage(e) };
  }
}
