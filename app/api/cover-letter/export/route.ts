import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { hasCoverLetterAccess } from "@/lib/auth/plan-access";
import {
  generateCoverLetterDocxBuffer,
  generateCoverLetterPdfBuffer,
} from "@/lib/document-generation/cover-letter-generator";
import { sanitizeFilename } from "@/lib/utils";

const exportCoverLetterSchema = z.object({
  format: z.enum(["pdf", "docx"]).default("pdf"),
  fullName: z.string().trim().max(160).default("Candidate"),
  professionalTitle: z.string().trim().max(160).optional().default(""),
  email: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().max(50).optional().default(""),
  location: z.string().trim().max(120).optional().default(""),
  company: z.string().trim().max(140).optional().default(""),
  jobTitle: z.string().trim().max(140).optional().default(""),
  subjectLine: z.string().trim().max(240).optional().default(""),
  bodyText: z.string().trim().min(20, "Cover letter body cannot be empty").max(12000),
});

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (!hasCoverLetterAccess(user)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Cover Letter export is exclusive to Standard Career Pro and Executive & Multi-Track packages. Please upgrade to unlock this feature.",
        paymentRequired: true,
        upgradeRequired: true,
        plansUrl: "/pricing",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = exportCoverLetterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid cover letter data." },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const baseName = sanitizeFilename(
      `${payload.fullName || "vitra"}_cover_letter_${payload.company || payload.jobTitle || "application"}`
    );

    if (payload.format === "docx") {
      const buffer = await generateCoverLetterDocxBuffer(payload);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${baseName}.docx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const buffer = await generateCoverLetterPdfBuffer(payload);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cover letter export failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
