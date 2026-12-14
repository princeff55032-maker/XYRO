import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { KioskClient } from "./kiosk-client";

export const metadata = { title: "Check-In Kiosk & Hardware" };

export default async function KioskPage() {
  const session = await requirePagePermission("access_control.manage");
  const gymId = session.user.gymId!;

  const devices = await prisma.accessDevice.findMany({
    where: { gymId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <KioskClient
      initialDevices={devices.map((d) => ({
        id: d.id,
        name: d.name,
        keyPrefix: d.keyPrefix,
        isActive: d.isActive,
        lastUsedAt: d.lastUsedAt ? d.lastUsedAt.toISOString() : null,
        revokedAt: d.revokedAt ? d.revokedAt.toISOString() : null,
        createdAt: d.createdAt.toISOString(),
      }))}
    />
  );
}
