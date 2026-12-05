import type { LaunchOrderSummary } from "./launchOrders";
import type { Product } from "./mockData";

type DashboardData = {
  orders: LaunchOrderSummary[];
  products: { productIds: string[]; products: Product[] };
};

const prefix = "indieclash:dashboard:v1:";
const lifetime = 5 * 60_000;

export function readDashboardCache<K extends keyof DashboardData>(kind: K, userId: string): DashboardData[K] | undefined {
  try {
    const item = JSON.parse(sessionStorage.getItem(prefix + kind) ?? "null");
    if (item?.userId !== userId || !(Date.now() < item.expires)) return;
    if (kind === "orders" ? Array.isArray(item.data) : Array.isArray(item.data?.products) && Array.isArray(item.data?.productIds)) {
      return item.data;
    }
  } catch { /* Storage may be unavailable. */ }
}

export function writeDashboardCache<K extends keyof DashboardData>(kind: K, userId: string, data: DashboardData[K]) {
  try {
    sessionStorage.setItem(prefix + kind, JSON.stringify({ userId, expires: Date.now() + lifetime, data }));
  } catch { /* Large profiles can exceed the tab's storage quota. */ }
}

export function clearDashboardCache() {
  try {
    sessionStorage.removeItem(prefix + "orders");
    sessionStorage.removeItem(prefix + "products");
  } catch { /* Storage may be unavailable. */ }
}
