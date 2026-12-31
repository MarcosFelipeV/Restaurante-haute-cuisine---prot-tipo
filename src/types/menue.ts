export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type UserRole = 'cliente' | 'administrador';

export type MenuCategory =
  | 'Entradas'
  | 'Pratos Principais'
  | 'Massas & Risotos'
  | 'Sobremesas'
  | 'Drinks & Vinhos';

export const MENU_CATEGORIES: MenuCategory[] = [
  'Entradas',
  'Pratos Principais',
  'Massas & Risotos',
  'Sobremesas',
  'Drinks & Vinhos',
];

export type OrderStatus =
  | 'recebido'
  | 'preparo'
  | 'pronto'
  | 'entregue'
  | 'pago'
  | 'cancelado';

export type PaymentMethod =
  | 'pendente'
  | 'pix'
  | 'cartao_credito'
  | 'cartao_debito';

export type WaiterCallReason =
  | 'Chamar Garçom'
  | 'Trazer a Conta'
  | 'Talheres / Guardanapos'
  | 'Sommelier / Vinhos'
  | 'Água / Gelo';

export const WAITER_CALL_REASONS: WaiterCallReason[] = [
  'Chamar Garçom',
  'Trazer a Conta',
  'Talheres / Guardanapos',
  'Sommelier / Vinhos',
  'Água / Gelo',
];

export type WaiterCallStatus = 'pendente' | 'atendido';

export type ReservationStatus = 'pendente' | 'confirmada' | 'cancelada';

export type RevenuePeriod = 'diario' | 'semanal' | 'mensal' | 'anual';

export interface AccountSession {
  accountId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: UserRole;
  loggedInAt: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  prepTimeMinutes: number;
  imageUrl: string;
  pairing: string;
  dietaryNote: string;
  featured: boolean;
  available: boolean;
  sortOrder: number;
  updatedAt?: Date | null;
}

export interface OrderLineItem {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
  note: string;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  note: string;
}

export interface Order {
  id: string;
  orderCode: string;
  tableNumber: number;
  customerName: string;
  accountId: string;
  items: OrderLineItem[];
  subtotal: number;
  serviceFee: number;
  total: number;
  notes: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  createdAt: Date;
  updatedAt: Date;
}

export interface WaiterCall {
  id: string;
  tableNumber: number;
  customerName: string;
  accountId: string;
  reason: WaiterCallReason;
  note: string;
  status: WaiterCallStatus;
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface Reservation {
  id: string;
  customerName: string;
  accountId: string;
  guests: number;
  dateStr: string;
  timeStr: string;
  tablePreference: string;
  status: ReservationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface RevenueRecord {
  id: string;
  dateIso: string;
  amount: number;
  ordersCount: number;
  paymentMethod: 'pix' | 'cartao_credito' | 'cartao_debito' | 'misto';
  source: 'pedido' | 'historico';
  label: string;
  createdAt: Date;
}

export interface RestaurantSettings {
  restaurantName: string;
  subtitle: string;
  serviceFeePercent: number;
  totalTables: number;
  whatsappNumber: string;
  pixKey: string;
  openingHours: string;
  defaultDarkMode: boolean;
  lgpdEnabled: boolean;
  updatedAt?: Date | null;
}
