import { AuthFrame } from "@/components/app/AuthFrame";
import { siteConfig } from "@/config/site";

export default function PartnerAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthFrame
      space="Partner space"
      headline="Book Istanbul for your clients, with every dinar accounted for."
      text="Your balance, your reservations and every voucher in one place, shared with the Marwen Travel team in real time."
      footer={
        <span>
          Partner support{" "}
          <a href={`tel:${siteConfig.contact.phone}`} className="underline-offset-4 hover:underline" dir="ltr">
            {siteConfig.contact.phoneDisplay}
          </a>
        </span>
      }
    >
      {children}
    </AuthFrame>
  );
}
