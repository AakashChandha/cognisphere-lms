"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AuthLayout } from "@/components/layout/auth-layout";
import { FullPageSpinner } from "@/components/shared/full-page-spinner";
import { SignaturePad } from "@/components/profile/signature-pad";
import { useAuth } from "@/lib/auth/auth-context";
import { getHomePathForRoles } from "@/lib/constants/roles";

/** Required once for tutors and admins; the role layouts redirect here until it is done. */
export default function SignaturePage() {
  const router = useRouter();
  const { user, isLoading, refreshUser, logout } = useAuth();

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace("/login");
    else if (!user.needsSignature) router.replace(getHomePathForRoles(user.roles));
  }, [isLoading, user, router]);

  if (isLoading || !user?.needsSignature) return <FullPageSpinner />;

  return (
    <AuthLayout title="Add your signature" description="It is printed on student certificates, so it is needed before you continue.">
      <SignaturePad onSaved={() => void refreshUser()} />
      <Button variant="ghost" className="mt-3" onClick={() => void logout()}>
        Sign out
      </Button>
    </AuthLayout>
  );
}
