// Invented sample data of the showcase product "Kho Mây" (a wholesale stock app). No real company or person.
export type OrderStatus = "pending" | "paid" | "shipped" | "refunded";
export type Order = { id: string; customer: string; phone: string; status: OrderStatus; channel: "web" | "counter" | "phone"; total: number; date: string; items: number; delivery?: string; note?: string };

export const STATUS: Record<OrderStatus, { label: string; tone: "amber" | "emerald" | "sky" | "rose" }> = {
  pending: { label: "Chờ xử lý", tone: "amber" },
  paid: { label: "Đã thanh toán", tone: "emerald" },
  shipped: { label: "Đang giao", tone: "sky" },
  refunded: { label: "Hoàn tiền", tone: "rose" },
};
export const CHANNEL = { web: "Trang web", counter: "Tại quầy", phone: "Điện thoại" } as const;
export const CUSTOMERS = ["Tiệm Lá Xanh", "Quầy Nắng Mai", "Xưởng Gió Đông", "Cửa hàng Sao Biển", "Bếp Mưa Phùn", "Góc Hạt Dẻ"];

export const money = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
export const day = (iso: string) => iso.split("-").reverse().join("/");

export const ORDERS: Order[] = Array.from({ length: 26 }, (_, i) => ({
  id: `KM-${2080 - i}`,
  customer: CUSTOMERS[(i + Math.floor(i / 6)) % CUSTOMERS.length],
  phone: `0900 000 ${String(100 + i)}`,
  status: (["pending", "paid", "pending", "shipped", "paid", "refunded"] as const)[i % 6],
  channel: (["web", "counter", "phone"] as const)[i % 3],
  total: 180_000 + ((i * 397_000) % 2_900_000),
  date: `2026-12-${String(12 - Math.floor(i / 3)).padStart(2, "0")}`,
  items: 1 + (i % 7),
}));

export const WEEKS = ["T43", "T44", "T45", "T46", "T47", "T48", "T49", "T50"].map((week, i) => ({ week, web: 22 + i * 3 + (i % 3) * 4, counter: 14 + i * 2 - (i % 2) * 3 }));
