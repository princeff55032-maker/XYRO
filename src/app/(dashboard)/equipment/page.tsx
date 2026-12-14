import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { EquipmentClient } from "./equipment-client";

export const metadata = { title: "Equipment Inventory" };

export default async function EquipmentPage() {
  const session = await requirePagePermission("equipment.manage");
  const gymId = session.user.gymId!;

  const items = await prisma.equipment.findMany({
    where: { gymId },
    orderBy: [{ condition: "asc" }, { createdAt: "desc" }],
  });

  return (
    <EquipmentClient
      items={items.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        brand: item.brand,
        purchaseDate: item.purchaseDate ? item.purchaseDate.toISOString() : null,
        purchasePrice: item.purchasePrice !== null ? Number(item.purchasePrice) : null,
        condition: item.condition,
        lastMaintenance: item.lastMaintenance ? item.lastMaintenance.toISOString() : null,
        nextMaintenance: item.nextMaintenance ? item.nextMaintenance.toISOString() : null,
        notes: item.notes,
      }))}
    />
  );
}
