import type { SVGProps } from "react";

/**
 * Inline brand glyphs. lucide-react removed brand icons for trademark reasons,
 * so we ship minimal, recognisable SVGs that inherit `currentColor`.
 */

export function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function FacebookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z" />
    </svg>
  );
}

export function YoutubeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M23 12s0-3.2-.41-4.73a2.48 2.48 0 0 0-1.75-1.75C19.31 5.1 12 5.1 12 5.1s-7.31 0-8.84.42A2.48 2.48 0 0 0 1.41 7.27C1 8.8 1 12 1 12s0 3.2.41 4.73a2.48 2.48 0 0 0 1.75 1.75c1.53.42 8.84.42 8.84.42s7.31 0 8.84-.42a2.48 2.48 0 0 0 1.75-1.75C23 15.2 23 12 23 12zM9.75 14.85v-5.7L14.7 12z" />
    </svg>
  );
}
