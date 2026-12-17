export const API = import.meta.env.VITE_API_URL ?? "http://localhost:3333/api";
// IDs do seed demo apenas para vitrine/links; identidade real vem do JWT (login abaixo).
export const DEMO = {
  sellerId: "11111111-1111-4111-8111-111111111111",
  buyerId: "22222222-2222-4222-8222-222222222222",
  shopId: "44444444-4444-4444-8444-444444444444",
  affiliateCode: "PARCEIRO10",
};
export interface Product {
  id: string; title: string; description: string;
  price: string; originalPrice?: string | null; stock: number;
  commissionRate: string; isFlashSale: boolean; imageUrl: string;
  shop: { id: string; name: string };
}
export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED";
export interface AuthUser {
  id: string; name: string; email: string;
  shop?: { id: string; name: string } | null;
  affiliateProfile?: { id: string; code: string; balance: string } | null;
}
export type PaymentMethod = "PIX" | "CARD" | "BOLETO";
export interface Order {
  id: string; buyerId: string; totalAmount: string; shippingFee?: string;
  paymentMethod?: PaymentMethod; cep?: string | null; addressNote?: string | null;
  status: OrderStatus; createdAt: string;
  items: { id: string; quantity: number; unitPrice: string; product: { title: string; shopId: string } }[];
}
export interface Dashboard {
  code: string; balance: string; pendingAmount: string;
  clicks: number; conversions: number; conversionRate: string;
  commissions: { id: string; amount: string; status: string; createdAt: string }[];
  payouts: { id: string; amount: string; status: string; createdAt: string }[];
}
export const getToken = () => localStorage.getItem("lojuna_token") ?? localStorage.getItem("auth_token");
export function setToken(t: string | null) {
  if (t) { localStorage.setItem("lojuna_token", t); localStorage.setItem("auth_token", t); }
  else { localStorage.removeItem("lojuna_token"); localStorage.removeItem("auth_token"); localStorage.removeItem("lojuna_user"); localStorage.removeItem("auth_user"); }
}
export function getUser(): AuthUser | null {
  try { const raw = localStorage.getItem("lojuna_user") ?? localStorage.getItem("auth_user"); return raw ? JSON.parse(raw) as AuthUser : null; }
  catch { return null; }
}
export function setSession(token: string, user: AuthUser) {
  setToken(token);
  localStorage.setItem("lojuna_user", JSON.stringify(user));
  localStorage.setItem("auth_user", JSON.stringify(user));
}
export function authHeaders(): HeadersInit {
  const token = getToken();
  return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}
export async function loginDemo(email: string) {
  const data = await api<{ token: string; user: AuthUser }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password: "lojuna123" }) });
  setSession(data.token, data.user); return data;
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { "Content-Type": "application/json", ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...(init?.headers ?? {}) }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Erro ${res.status}`);
  return data as T;
}
export const brl = (v: string | number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
