import { ErrorState } from "@/components/app/states";
import { ButtonLink } from "@/components/app/ui";

export default function AdminNotFound() {
  return (
    <ErrorState
      title="Not found"
      body="This record does not exist or was removed."
      action={<ButtonLink href="/admin" variant="primary">Back to dashboard</ButtonLink>}
    />
  );
}
