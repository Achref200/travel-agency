import { ErrorState } from "@/components/app/states";
import { ButtonLink } from "@/components/app/ui";

export default function PartnerNotFound() {
  return (
    <ErrorState
      title="Not found"
      body="This page or reservation does not exist, or it belongs to another account."
      action={<ButtonLink href="/partner" variant="primary">Back to overview</ButtonLink>}
    />
  );
}
