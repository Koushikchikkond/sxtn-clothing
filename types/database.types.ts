// Auto-generated types matching supabase/migrations/20240001_initial_schema.sql
// Regenerate after schema changes:
//   npx supabase gen types typescript --project-id YOUR_PROJECT_ID > types/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface SizeGuideEntry {
  size: string;
  length?: string | number;
  chest?: string | number;
  shoulder?: string | number;
  sleeves?: string | number;
  bust?: string | number;
  waist?: string | number;
  bottom?: string | number;
  thigh?: string | number;
  min_height_cm?: string | number;
  max_height_cm?: string | number;
  min_weight_kg?: string | number;
  max_weight_kg?: string | number;
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id:         string;
          full_name:  string | null;
          phone:      string | null;
          avatar_url: string | null;
          role:       "customer" | "admin";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id:          string;
          full_name?:  string | null;
          phone?:      string | null;
          avatar_url?: string | null;
          role?:       "customer" | "admin";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?:  string | null;
          phone?:      string | null;
          avatar_url?: string | null;
          role?:       "customer" | "admin";
          updated_at?: string;
        };
        Relationships: [];
      };

      categories: {
        Row: {
          id:         string;
          name:       string;
          slug:       string;
          image_url:  string | null;
          position:   number;
          created_at: string;
        };
        Insert: {
          id?:         string;
          name:        string;
          slug:        string;
          image_url?:  string | null;
          position?:   number;
          created_at?: string;
        };
        Update: {
          name?:      string;
          slug?:      string;
          image_url?: string | null;
          position?:  number;
        };
        Relationships: [];
      };

      products: {
        Row: {
          id:               string;
          category_id:      string | null;
          name:             string;
          slug:             string;
          description:      string | null;
          price:            number;
          compare_at_price: number | null;
          is_active:        boolean;
          tags:             string[];
          features:         string[] | null;
          wash_care:        string[] | null;
          product_type:     "tshirt" | "hoodie";
          size_chart:       SizeGuideEntry[] | null;
          created_at:       string;
          updated_at:       string;
        };
        Insert: {
          id?:               string;
          category_id?:      string | null;
          name:              string;
          slug:              string;
          description?:      string | null;
          price:             number;
          compare_at_price?: number | null;
          is_active?:        boolean;
          tags?:             string[];
          features?:         string[] | null;
          wash_care?:        string[] | null;
          product_type?:     "tshirt" | "hoodie";
          size_chart?:       SizeGuideEntry[] | null;
          created_at?:       string;
          updated_at?:       string;
        };
        Update: {
          category_id?:      string | null;
          name?:             string;
          slug?:             string;
          description?:      string | null;
          price?:            number;
          compare_at_price?: number | null;
          is_active?:        boolean;
          tags?:             string[];
          features?:         string[] | null;
          wash_care?:        string[] | null;
          product_type?:     "tshirt" | "hoodie";
          size_chart?:       SizeGuideEntry[] | null;
          updated_at?:       string;
        };
        Relationships: [];
      };

      product_images: {
        Row: {
          id:         string;
          product_id: string;
          url:        string;
          alt_text:   string | null;
          position:   number;
        };
        Insert: {
          id?:        string;
          product_id: string;
          url:        string;
          alt_text?:  string | null;
          position?:  number;
        };
        Update: {
          url?:      string;
          alt_text?: string | null;
          position?: number;
        };
        Relationships: [];
      };

      product_variants: {
        Row: {
          id:             string;
          product_id:     string;
          size:           string;
          color:          string | null;
          sku:            string | null;
          stock:          number;
          price_override: number | null;
        };
        Insert: {
          id?:             string;
          product_id:      string;
          size:            string;
          color?:          string | null;
          sku?:            string | null;
          stock?:          number;
          price_override?: number | null;
        };
        Update: {
          size?:           string;
          color?:          string | null;
          sku?:            string | null;
          stock?:          number;
          price_override?: number | null;
        };
        Relationships: [];
      };

      addresses: {
        Row: {
          id:         string;
          user_id:    string;
          full_name:  string;
          phone:      string;
          line1:      string;
          line2:      string | null;
          city:       string;
          state:      string;
          pincode:    string;
          is_default: boolean;
          created_at: string;
        };
        Insert: {
          id?:        string;
          user_id:    string;
          full_name:  string;
          phone:      string;
          line1:      string;
          line2?:     string | null;
          city:       string;
          state:      string;
          pincode:    string;
          is_default?: boolean;
          created_at?: string;
        };
        Update: {
          full_name?:  string;
          phone?:      string;
          line1?:      string;
          line2?:      string | null;
          city?:       string;
          state?:      string;
          pincode?:    string;
          is_default?: boolean;
        };
        Relationships: [];
      };

      orders: {
        Row: {
          id:                      string;
          user_id:                 string | null;
          guest_email:             string | null;
          address_id:              string | null;
          shipping_address:        Json | null;
          status:                  "pending" | "paid" | "confirmed" | "shipped" | "delivered" | "cancelled";
          subtotal:                number;
          shipping_fee:            number;
          total:                   number;
          razorpay_order_id:       string | null;
          razorpay_payment_id:     string | null;
          shiprocket_order_id:     string | null;
          shiprocket_shipment_id:  string | null;
          awb_number:              string | null;
          courier_name:            string | null;
          tracking_url:            string | null;
          notes:                   string | null;
          created_at:              string;
          updated_at:              string;
        };
        Insert: {
          id?:                     string;
          user_id?:                string | null;
          guest_email?:            string | null;
          address_id?:             string | null;
          shipping_address?:       Json | null;
          status?:                 "pending" | "paid" | "confirmed" | "shipped" | "delivered" | "cancelled";
          subtotal:                number;
          shipping_fee?:           number;
          total:                   number;
          razorpay_order_id?:      string | null;
          razorpay_payment_id?:    string | null;
          shiprocket_order_id?:    string | null;
          shiprocket_shipment_id?: string | null;
          awb_number?:             string | null;
          courier_name?:           string | null;
          tracking_url?:           string | null;
          notes?:                  string | null;
          created_at?:             string;
          updated_at?:             string;
        };
        Update: {
          status?:                 "pending" | "paid" | "confirmed" | "shipped" | "delivered" | "cancelled";
          razorpay_order_id?:      string | null;
          razorpay_payment_id?:    string | null;
          shiprocket_order_id?:    string | null;
          shiprocket_shipment_id?: string | null;
          awb_number?:             string | null;
          courier_name?:           string | null;
          tracking_url?:           string | null;
          shipping_address?:       Json | null;
          notes?:                  string | null;
          updated_at?:             string;
        };
        Relationships: [];
      };

      order_items: {
        Row: {
          id:           string;
          order_id:     string;
          variant_id:   string | null;
          product_name: string;
          size:         string | null;
          color:        string | null;
          quantity:     number;
          unit_price:   number;
        };
        Insert: {
          id?:          string;
          order_id:     string;
          variant_id?:  string | null;
          product_name: string;
          size?:        string | null;
          color?:       string | null;
          quantity:     number;
          unit_price:   number;
        };
        Update: {
          quantity?:  number;
          unit_price?: number;
        };
        Relationships: [];
      };

      wishlists: {
        Row: {
          user_id:    string;
          product_id: string;
          created_at: string;
        };
        Insert: {
          user_id:     string;
          product_id:  string;
          created_at?: string;
        };
        Update: {
          user_id?:    string;
          product_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };

      site_settings: {
        Row: {
          key:        string;
          value:      Json;
          updated_at: string;
        };
        Insert: {
          key:         string;
          value:       Json;
          updated_at?: string;
        };
        Update: {
          value?:      Json;
          updated_at?: string;
        };
        Relationships: [];
      };

      order_returns: {
        Row: {
          id:             string;
          order_id:       string;
          order_item_id:  string | null;
          user_id:        string | null;
          type:           "return" | "exchange";
          status:         "requested" | "approved" | "rejected" | "picked_up" | "completed";
          product_name:   string;
          original_size:  string | null;
          requested_size: string | null;
          reason:         string;
          customer_notes: string | null;
          admin_notes:    string | null;
          return_awb:     string | null;
          return_courier: string | null;
          created_at:     string;
          updated_at:     string;
        };
        Insert: {
          id?:             string;
          order_id:        string;
          order_item_id?:  string | null;
          user_id?:        string | null;
          type:            "return" | "exchange";
          status?:         "requested" | "approved" | "rejected" | "picked_up" | "completed";
          product_name:    string;
          original_size?:  string | null;
          requested_size?: string | null;
          reason:          string;
          customer_notes?: string | null;
          admin_notes?:    string | null;
          return_awb?:     string | null;
          return_courier?: string | null;
          created_at?:     string;
          updated_at?:     string;
        };
        Update: {
          status?:         "requested" | "approved" | "rejected" | "picked_up" | "completed";
          requested_size?: string | null;
          admin_notes?:    string | null;
          return_awb?:     string | null;
          return_courier?: string | null;
          updated_at?:     string;
        };
        Relationships: [];
      };

      order_reviews: {
        Row: {
          id:             string;
          order_id:       string;
          user_id:        string | null;
          customer_name:  string;
          customer_city:  string | null;
          customer_state: string | null;
          rating:         number;
          comment:        string | null;
          product_name:   string | null;
          is_approved:    boolean;
          created_at:     string;
          updated_at:     string;
        };
        Insert: {
          id?:             string;
          order_id:        string;
          user_id?:        string | null;
          customer_name:   string;
          customer_city?:  string | null;
          customer_state?: string | null;
          rating:          number;
          comment?:        string | null;
          product_name?:   string | null;
          is_approved?:    boolean;
          created_at?:     string;
          updated_at?:     string;
        };
        Update: {
          rating?:         number;
          comment?:        string | null;
          is_approved?:    boolean;
          updated_at?:     string;
        };
        Relationships: [];
      };
    };

    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args:    Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
  };
};

// ── Convenience type helpers ──────────────────────────────────
export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

// Named shorthand types
export type Profile        = Tables<"profiles">;
export type Category       = Tables<"categories">;
export type Product        = Tables<"products">;
export type ProductImage   = Tables<"product_images">;
export type ProductVariant = Tables<"product_variants">;
export type Address        = Tables<"addresses">;
export type Order          = Tables<"orders">;
export type OrderItem      = Tables<"order_items">;
export type Wishlist       = Tables<"wishlists">;
export type OrderReturn    = Tables<"order_returns">;
export type OrderReview    = Tables<"order_reviews">;

export type OrderStatus       = Order["status"];
export type OrderReturnType   = OrderReturn["type"];
export type OrderReturnStatus = OrderReturn["status"];
