import { Suspense } from "react";
import { LegalPage } from "@/components/legal-page";
import { metaTitle } from "@/lib/meta";

export const generateMetadata = metaTitle("legal", "privacyTitle");

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LegalPage kind="privacy" />
    </Suspense>
  );
}
