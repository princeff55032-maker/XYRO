import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { ExpensesClient } from "./expenses-client";

export const metadata = { title: "Expenses & Net Profit" };

export default async function ExpensesPage() {
  const session = await requirePagePermission("expenses.manage");
  const gymId = session.user.gymId!;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [expenses, monthExpensesAgg, totalExpensesAgg, monthRevenueAgg, totalRevenueAgg] = await Promise.all([
    prisma.expense.findMany({
      where: { gymId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.expense.aggregate({
      where: { gymId, date: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.expense.aggregate({
      where: { gymId },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { gymId, status: "PAID", paidAt: { gte: monthStart } },
      _sum: { totalAmount: true },
    }),
    prisma.payment.aggregate({
      where: { gymId, status: "PAID" },
      _sum: { totalAmount: true },
    }),
  ]);

  const monthExpenses = Number(monthExpensesAgg._sum.amount || 0);
  const totalExpenses = Number(totalExpensesAgg._sum.amount || 0);

  return (
    <ExpensesClient
      expenses={expenses.map((e) => ({
        id: e.id,
        category: e.category,
        description: e.description,
        amount: Number(e.amount),
        date: e.date.toISOString(),
        notes: e.notes,
      }))}
      monthRevenue={Number(monthRevenueAgg._sum.totalAmount || 0)}
      totalRevenue={Number(totalRevenueAgg._sum.totalAmount || 0)}
      monthExpenses={monthExpenses}
      totalExpenses={totalExpenses}
    />
  );
}
