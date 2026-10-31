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
  is_active: boolean;
  is_featured: boolean;
  category: Category;
  brand: Brand | null;
  images: ProductImage[];
  variants: ProductVariant[];
  created_at: string;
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
};

export type OrderStatus = "pending" | "paid" | "fulfilled" | "cancelled" | "refunded";

export type Order = {
  id: string;
  status: OrderStatus;
  total_cents: number;
  currency: string;
  shipping_address: Record<string, string>;
  items: OrderItem[];
  created_at: string;
};

export type User = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  is_staff: boolean;
  has_password: boolean;
  google_connected: boolean;
};
