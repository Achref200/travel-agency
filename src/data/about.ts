import type { Localized } from "@/lib/utils";

/** "Our Story" timeline milestones. Years are plain; copy is localised. */
export type Milestone = {
  year: string;
  title: Localized;
  text: Localized;
};

export type Member = {
  name: string;
  role: Localized;
  image: string;
};

/** Placeholder partner wordmarks (rendered as muted text logos). */
