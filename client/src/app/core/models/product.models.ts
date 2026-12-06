export interface CatalogProduct {
  id: string;
  slug?: string;
  name: string;
  price: number;
  description: string;
  category: string;
  badge?: string;
  fulfillment?: string;
  creditHint?: string;
  imageUrl: string;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  minimumScore: number;
  stock?: number;
  brand?: string;
  images?: string[];
  merchant?: { storeName: string; slug: string; city?: string; logoUrl?: string };
  specs?: Record<string, string>;
  status?: 'active' | 'draft' | 'archived';
}