import type { Localized } from "@/lib/utils";

export type PriceType = "group" | "person";

export type Tour = {
  slug: string;
  title: Localized;
  summary: Localized;
  description: Localized;
  price: number;
  priceType: PriceType;
  durationHours: number;
  image: string;
  category: Localized;
  highlights: Localized[];
  bestSeller?: boolean;
};
