import type { Localized } from "@/lib/utils";

/** A guest review shown in the "Loved by travellers worldwide" section. */
export type Testimonial = {
  quote: Localized;
  author: string;
  origin: string;
  rating: number;
};
