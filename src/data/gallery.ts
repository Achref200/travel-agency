import type { Localized } from "@/lib/utils";

export type GalleryImage = {
  src: string;
  alt: Localized;
  /** Grid emphasis for a subtly asymmetric, editorial layout. */
  wide?: boolean;
  tall?: boolean;
};
