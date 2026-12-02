export type OrderStatus =
  | "pending"
  | "paid"
  | "preparing"
  | "ready"
  | "delivered"
  | "cancelled";

export interface Meal {
  id?: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  available: boolean;
  stock: number;
  createdAt: number;
  updatedAt: number;
}

export interface CartItem {
  mealId: string;
  name: string;
  price: number;
  qty: number;
  imageUrl?: string;
}

export interface Order {
  id?: string;
  orderNumber: string;
  createdAt: number;
  status: OrderStatus;
  type: "menu" | "special" | "pack";
  packLabel?: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    zip: string;
    notes?: string;
  };
  items: CartItem[];
  specialRequest?: string;
  deliveryDate?: string;
  pricing: {
    subtotal: number;
    deliveryFee: number;
    total: number;
  };
  stripeSessionId?: string;
  statusHistory?: { status: OrderStatus; at: number }[];
}

export const DELIVERY_ZONE = "Charlotte, NC";
export const DELIVERY_FEE = 5;

/** Paquetes semanales (compra unica, sin suscripcion) */
export const WEEKLY_PACKS = [
  {
    id: "5",
    label: "5 comidas",
    meals: 5,
    desc: "Ideal para empezar la semana con comida lista.",
    popular: false,
  },
  {
    id: "10",
    label: "10 comidas",
    meals: 10,
    desc: "Tu semana completa resuelta. El mas pedido.",
    popular: true,
  },
  {
    id: "custom",
    label: "Personalizado",
    meals: 0,
    desc: "Elige platos sueltos o pide algo especial a tu gusto.",
    popular: false,
  },
] as const;
