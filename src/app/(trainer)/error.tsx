"use client";

import MemberPortalError from "../(member)/error";

export default function TrainerPortalError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <MemberPortalError {...props} />;
}
