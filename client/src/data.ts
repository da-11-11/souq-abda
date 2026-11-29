import { Utensils, Scissors, Gift, Home, Sparkles } from "lucide-react";

export type Product = {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  price: string;
  seller: string;
  sellerPhone: string;
  category: string;
  image: string;
  isVIP?: boolean;
};

export const assets = {
  hero: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1400&q=80",
};

export const categories = [
  { id: "food", label: "طعام منزلي", icon: Utensils, color: "bg-orange-100 text-orange-600 border-orange-200" },
  { id: "crochet", label: "كروشيه", icon: Scissors, color: "bg-rose-100 text-rose-600 border-rose-200" },
  { id: "gifts", label: "هدايا", icon: Gift, color: "bg-purple-100 text-purple-600 border-purple-200" },
  { id: "decor", label: "ديكورات", icon: Home, color: "bg-teal-100 text-teal-600 border-teal-200" },
  { id: "accessories", label: "إكسسوارات", icon: Sparkles, color: "bg-amber-100 text-amber-600 border-amber-200" },
];

export const products: Product[] = [];

export function categoryLabel(id: string) {
  return categories.find((category) => category.id === id)?.label ?? id;
}
