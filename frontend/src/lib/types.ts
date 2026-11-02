export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  parent: string | null;
  image: string | null;
  position: number;
};

export type Brand = {
  id: string;
  name: string;
  slug: string;
};

export type ProductImage = {
  id: number;
  image: string;
  alt_text: string;
  position: number;
};

export type ProductVariant = {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  price_override_cents: number | null;
  stock_quantity: number;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  currency: string;
  /** Live flash sale; `price` above is already the sale price while it runs. */
  flash_sale: FlashSale | null;
  is_active: boolean;
  is_featured: boolean;
  category: Category;
  brand: Brand | null;
  images: ProductImage[];
  variants: ProductVariant[];
  /** Decimal from the API, e.g. "4.25"; "0.00" when there are no reviews. */
  rating_avg: string;
  rating_count: number;
  created_at: string;
};

export type Review = {
  id: string;
  rating: number;
  title: string;
  body: string;
  verified_purchase: boolean;
  author: string;
  is_mine: boolean;
  created_at: string;
};

export type ReviewPage = Paginated<Review> & {
  summary: {
    average: number;
    count: number;
    breakdown: Record<"5" | "4" | "3" | "2" | "1", number>;
    can_review: boolean;
    my_review: Review | null;
  };
};

export type Address = {
  id: number;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
  is_default: boolean;
};

export type OrderItem = {
  id: number;
  variant: string;
  quantity: number;
  unit_price: number;
  product: { name: string; slug: string; image: string | null; attributes: Record<string, string>; sku: string };
};

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "out_for_delivery"
  | "ready_for_pickup"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "unpaid" | "paid" | "refunded";

export type DeliveryMethod = "delivery" | "pickup" | "in_store";

export type DeliveryZone = {
  id: string;
  name: string;
  description: string;
  fee: number;
  eta_min_days: number;
  eta_max_days: number;
};

export type PickupStation = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  opening_hours: string;
  fee: number;
};

export type OrderEvent = { status: string; note: string; created_at: string };

export type PaymentMethod = "card" | "mobile_money" | "cash_on_delivery" | "pay_at_pickup" | "bank_transfer" | "cash";

export type OrderPayment = {
  method: PaymentMethod;
  method_label: string;
  status: "requires_action" | "succeeded" | "failed";
  network: "MTN" | "AIRTEL" | "";
  failure_reason: string;
  /** Bank transfer details + reference, while the order is unpaid. */
  instructions: Record<string, string | number> | null;
};

export type Order = {
  id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  delivery_method: DeliveryMethod;
  delivery_zone_detail: DeliveryZone | null;
  pickup_station_detail: PickupStation | null;
  contact_phone: string;
  shipping_address: Record<string, string>;
  subtotal_cents: number;
  delivery_fee_cents: number;
  discount_cents: number;
  total_cents: number;
  currency: string;
  voucher?: { code: string; amount: number } | null;
  /** End of the 7-day return window; null when the order can't be returned. */
  returnable_until?: string | null;
  items: OrderItem[];
  events: OrderEvent[];
  payment: OrderPayment | null;
  created_at: string;
};

export type User = {
  id: number;
  email: string;
  email_verified: boolean;
  first_name: string;
  last_name: string;
  phone_number: string;
  is_staff: boolean;
  has_password: boolean;
  google_connected: boolean;
  two_factor_enabled: boolean;
  /** Staff only: whether this sign-in may use staff tools, or what's missing. null for customers. */
  staff_access: "granted" | "setup_two_factor" | "sign_in_again" | null;
};

export interface FlashSale {
  price: number;
  ends_at: string;
  quantity: number;
  sold: number;
}

export type ReturnStatus = "requested" | "approved" | "rejected" | "received" | "refunded";
export type ReturnReason = "damaged" | "wrong_item" | "not_as_described" | "changed_mind" | "other";

export type ReturnRequest = {
  id: string;
  order: string;
  reason: ReturnReason;
  reason_label: string;
  details: string;
  status: ReturnStatus;
  status_label: string;
  staff_note: string;
  refund_amount: number | null;
  items: { order_item: number; product: string; quantity: number; unit_price: number }[];
  photos: string[];
  created_at: string;
  updated_at: string;
};
