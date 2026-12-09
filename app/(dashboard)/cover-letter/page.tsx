import React from "react";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { hasCoverLetterAccess } from "@/lib/auth/plan-access";
import { cvService } from "@/services/cv-service";
import { CoverLetterStudio } from "@/components/cover-letter/CoverLetterStudio";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Write a Cover Letter — Vitra Studio",
};

export default async function CoverLetterPage({
  searchParams,
}: {
  searchParams: Promise<{ cvId?: string }>;
}) {
  const user = await requireAuthenticatedUser("/login");
  const { cvId } = await searchParams;
  const cvs = await cvService.listCvs(user.id);
  const canAccessCoverLetter = hasCoverLetterAccess(user);

  return (
    <CoverLetterStudio
      cvs={cvs}
      initialCvId={cvId}
      userDefaults={{
        fullName: user.fullName,
        email: user.email,
        country: user.country || "Nigeria",
      }}
      hasCoverLetterAccess={canAccessCoverLetter}
      currentPlanId={user.planId || null}
    />
  );
}
