import type { Localized } from "@/lib/utils";

export type Vehicle = {
  slug: string;
  name: string;
  className: Localized;
  passengers: number;
  luggage: number;
  image: string;
  features: Localized[];
};
