import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { SupportClient } from "./support-client";

export const metadata = { title: "Support Desk" };

export default async function SupportPage() {
  const session = await requirePagePermission("settings.manage");
  const gymId = session.user.gymId!;

  const tickets = await prisma.supportTicket.findMany({
    where: { gymId },
    include: {
      user: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <SupportClient
      tickets={tickets.map((t) => ({
        id: t.id,
        subject: t.subject,
        description: t.description,
        status: t.status,
        priority: t.priority,
        response: t.response,
        resolvedAt: t.resolvedAt ? t.resolvedAt.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
        authorName: t.user.name,
      }))}
    />
  );
}
