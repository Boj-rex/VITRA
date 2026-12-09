"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  FileSignature,
  Loader2,
  Lock,
  Sparkles,
  Target,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { FieldLabel, Input, Select, Textarea } from "@/components/ui/input";
import { SubscriptionRequiredModal } from "@/components/billing/SubscriptionRequiredModal";
import type { CoverLetterTone } from "@/lib/cv/cover-letter";
import type { CvRecord } from "@/types/cv";

interface CoverLetterStudioProps {
  cvs: CvRecord[];
  initialCvId?: string;
  userDefaults: {
    fullName: string;
    email: string;
    country: string;
  };
  hasCoverLetterAccess: boolean;
  currentPlanId?: string | null;
}

export function CoverLetterStudio({
  cvs,
  initialCvId,
  userDefaults,
  hasCoverLetterAccess,
  currentPlanId,
}: CoverLetterStudioProps) {
  const defaultCv = useMemo(
    () => cvs.find((c) => c.id === initialCvId) || cvs[0] || null,
    [cvs, initialCvId]
  );

  const [selectedCvId, setSelectedCvId] = useState<string>(defaultCv?.id || "");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [hiringManager, setHiringManager] = useState("");
  const [tone, setTone] = useState<CoverLetterTone>("professional");
  const [jobDescription, setJobDescription] = useState("");
  const [customNotes, setCustomNotes] = useState("");

  // Fallback sender details when no CV is selected
  const [customName, setCustomName] = useState(userDefaults.fullName);
  const [customEmail, setCustomEmail] = useState(userDefaults.email);
  const [customPhone, setCustomPhone] = useState("");
  const [customLocation, setCustomLocation] = useState(userDefaults.country || "Nigeria");

  // Generated / editable letter state
  const [subjectLine, setSubjectLine] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [matchedKeywords, setMatchedKeywords] = useState<string[]>([]);
  const [groundedFacts, setGroundedFacts] = useState<string[]>([]);
  const [engineBadge, setEngineBadge] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);
  const [showSubModal, setShowSubModal] = useState(false);
  const [requestedFormat, setRequestedFormat] = useState<"pdf" | "docx">("pdf");

  const activeCv = useMemo(
    () => cvs.find((c) => c.id === selectedCvId) || null,
    [cvs, selectedCvId]
  );

  const senderMeta = useMemo(() => {
    if (activeCv) {
      const p = activeCv.structuredContent.personalInfo;
      return {
        fullName: p.fullName || userDefaults.fullName || "Candidate",
        professionalTitle: p.professionalTitle || "",
        email: p.email || userDefaults.email || "",
        phone: p.phone || "",
        location: [p.city, p.country].filter(Boolean).join(", "),
      };
    }
    return {
      fullName: customName || userDefaults.fullName || "Candidate",
      professionalTitle: jobTitle || "",
      email: customEmail || userDefaults.email || "",
      phone: customPhone || "",
      location: customLocation || "",
    };
  }, [activeCv, customName, customEmail, customPhone, customLocation, jobTitle, userDefaults]);

  async function handleGenerate() {
    if (!jobTitle.trim() || jobDescription.trim().length < 20) {
      setStatusMessage({
        type: "error",
        text: "Enter the target job title and paste at least a short job description (20+ characters).",
      });
      return;
    }

    setGenerating(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cover-letter",
          cvId: selectedCvId || undefined,
          fullName: senderMeta.fullName,
          professionalTitle: senderMeta.professionalTitle,
          email: senderMeta.email,
          phone: senderMeta.phone,
          location: senderMeta.location,
          jobTitle: jobTitle.trim(),
          company: company.trim(),
          hiringManager: hiringManager.trim(),
          jobDescription: jobDescription.trim(),
          tone,
          customNotes: customNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStatusMessage({
          type: "error",
          text: data.error || "Could not generate cover letter. Please try again.",
        });
        return;
      }

      setSubjectLine(data.data.subjectLine || "");
      setBodyText(data.data.fullText || "");
      setMatchedKeywords(data.data.matchedKeywords || []);
      setGroundedFacts(data.data.groundedFactsUsed || []);
      setEngineBadge(data.engine === "ai" ? "AI Tailored" : "Structured ATS");
      setStatusMessage({
        type: "info",
        text: data.warning
          ? data.warning
          : "Tailored cover letter generated strictly from your verified CV details and the job description.",
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while generating your cover letter.",
      });
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopy() {
    if (!bodyText.trim()) return;
    const textToCopy = subjectLine.trim()
      ? `Subject: ${subjectLine.trim()}\n\n${bodyText.trim()}`
      : bodyText.trim();
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMessage({
        type: "error",
        text: "Could not copy automatically. Please select and copy the text manually.",
      });
    }
  }

  async function handleExport(format: "pdf" | "docx") {
    if (!bodyText.trim()) {
      setStatusMessage({
        type: "error",
        text: "Generate or write your cover letter first before downloading.",
      });
      return;
    }

    setRequestedFormat(format);
    if (!hasCoverLetterAccess) {
      setShowSubModal(true);
      return;
    }

    setExporting(format);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/cover-letter/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          fullName: senderMeta.fullName,
          professionalTitle: senderMeta.professionalTitle,
          email: senderMeta.email,
          phone: senderMeta.phone,
          location: senderMeta.location,
          company: company.trim(),
          jobTitle: jobTitle.trim(),
          subjectLine: subjectLine.trim(),
          bodyText: bodyText.trim(),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 403 && err.paymentRequired) {
          setShowSubModal(true);
          return;
        }
        setStatusMessage({
          type: "error",
          text: err.error || `Failed to export ${format.toUpperCase()}.`,
        });
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = (senderMeta.fullName || "vitra")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .slice(0, 40);
      a.download = `${safeName}_cover_letter.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while exporting cover letter.",
      });
    } finally {
      setExporting(null);
    }
  }

  if (!hasCoverLetterAccess) {
    return (
      <div className="mx-auto max-w-3xl py-6">
        <Card className="p-6 sm:p-10 space-y-6 border-2 border-black dark:border-[#333C52] shadow-sticker">
          <div className="flex items-start gap-4">
            <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-black dark:border-[#333C52] bg-[#FEF3C7] dark:bg-[#252210] text-[#92400E] dark:text-[#FBBF24]">
              <Lock className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-black/20 dark:border-white/20 bg-[#EDE9FE] dark:bg-[#2E1065] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5B21B6] dark:text-[#C4B5FD]">
                  Pro &amp; Executive Exclusive
                </span>
                {currentPlanId === "starter" && (
                  <Badge variant="neutral">Current Plan: Starter (2 CVs)</Badge>
                )}
              </div>
              <h1 className="font-tech text-2xl sm:text-3xl font-bold text-[#111111] dark:text-white">
                Unlock the AI Cover Letter Studio
              </h1>
              <p className="text-sm text-[#55564E] dark:text-[#CBD5E1] leading-relaxed">
                Write a Cover Letter—with AI job-description tailoring grounded in your saved CV
                plus instant PDF and Word (.docx) export—is available exclusively on the{" "}
                <strong className="text-[#111111] dark:text-white">
                  Standard Career Pro (₦15,000)
                </strong>{" "}
                and{" "}
                <strong className="text-[#111111] dark:text-white">
                  Executive &amp; Multi-Track (₦20,000)
                </strong>{" "}
                packages.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-[#E2DDD2] dark:border-[#333C52] bg-[#D1FAE5]/60 dark:bg-[#0E2E23]/60 p-4 space-y-1">
              <p className="font-bold text-[#065F46] dark:text-[#34D399]">
                Standard Career Pro · ₦15,000
              </p>
              <p className="text-[#55564E] dark:text-[#CBD5E1]">
                Up to 6 tailored CVs + full AI Cover Letter Studio &amp; PDF/Word downloads.
              </p>
            </div>
            <div className="rounded-xl border border-[#E2DDD2] dark:border-[#333C52] bg-[#E0F2FE]/60 dark:bg-[#0F2942]/60 p-4 space-y-1">
              <p className="font-bold text-[#0369A1] dark:text-[#60A5FA]">
                Executive &amp; Multi-Track · ₦20,000
              </p>
              <p className="text-[#55564E] dark:text-[#CBD5E1]">
                Up to 13 tailored CVs + priority AI &amp; full AI Cover Letter Studio access.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href="/pricing" className={buttonVariants({ variant: "primary" })}>
              Upgrade to Pro or Executive
            </Link>
            <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
              Back to Dashboard
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#111111] dark:border-[#333C52] bg-[#EDE9FE] dark:bg-[#2E1065] px-3 py-0.5 text-[11px] font-bold text-[#5B21B6] dark:text-[#C4B5FD] font-tech">
            <FileSignature className="h-3.5 w-3.5" />
            <span>COVER LETTER STUDIO</span>
          </span>
          <h1 className="mt-2 font-tech text-3xl font-bold text-[#111111] dark:text-white">
            Write a Tailored Cover Letter
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#55564E] dark:text-[#CBD5E1]">
            Paste any job description and let Vitra AI draft a factual, role-tailored cover letter
            grounded directly in your CV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            disabled={!bodyText.trim()}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy Letter"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleExport("docx")}
            disabled={exporting !== null || !bodyText.trim()}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting === "docx" ? "Exporting..." : "Download DOCX"}</span>
            {!hasCoverLetterAccess && <Lock className="h-3 w-3 text-amber-600 ml-0.5" />}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => handleExport("pdf")}
            disabled={exporting !== null || !bodyText.trim()}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting === "pdf" ? "Exporting..." : "Download PDF"}</span>
            {!hasCoverLetterAccess && <Lock className="h-3 w-3 text-amber-300 ml-0.5" />}
          </Button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={
            statusMessage.type === "error"
              ? "rounded-xl border-2 border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs sm:text-sm text-red-900 dark:text-red-200"
              : "rounded-xl border-2 border-[#173B30]/30 dark:border-[#34D399]/30 bg-[#FFFEFA] dark:bg-[#1E2333] px-4 py-3 text-xs sm:text-sm text-[#252821] dark:text-[#E2E8F0]"
          }
        >
          {statusMessage.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* LEFT PANEL: Inputs & Job Description */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-[#111111] dark:text-white flex items-center gap-2">
                <Target className="h-4 w-4 text-[#173B30] dark:text-[#34D399]" />
                <span>Role &amp; CV Context</span>
              </h2>
              {engineBadge && <Badge variant="forest">{engineBadge}</Badge>}
            </div>

            <div>
              <FieldLabel>Base on Saved CV</FieldLabel>
              <Select
                value={selectedCvId}
                onChange={(e) => setSelectedCvId(e.target.value)}
              >
                <option value="">Use my profile details only (no CV selected)</option>
                {cvs.map((cv) => (
                  <option key={cv.id} value={cv.id}>
                    {cv.title} ({cv.structuredContent.personalInfo.fullName || "Draft"})
                  </option>
                ))}
              </Select>
              {cvs.length === 0 && (
                <p className="mt-1.5 text-[11px] text-[#77786F] dark:text-[#94A3B8]">
                  Tip:{" "}
                  <Link href="/create" className="font-bold text-[#173B30] dark:text-[#34D399] underline">
                    Create a CV
                  </Link>{" "}
                  first so AI can pull your exact roles, NYSC, and skills.
                </p>
              )}
            </div>

            {!selectedCvId && (
              <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[#E2DDD2] dark:border-[#333C52] bg-[#F6F3ED]/60 dark:bg-[#242A3D]/50 p-3">
                <div>
                  <FieldLabel>Your Full Name</FieldLabel>
                  <Input
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Bolaji Dawodu"
                  />
                </div>
                <div>
                  <FieldLabel>Email</FieldLabel>
                  <Input
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <FieldLabel>Phone</FieldLabel>
                  <Input
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                    placeholder="+234 803 123 4567"
                  />
                </div>
                <div>
                  <FieldLabel>Location</FieldLabel>
                  <Input
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="Lagos, Nigeria"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>Target Job Title *</FieldLabel>
                <Input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Product Designer"
                />
              </div>
              <div>
                <FieldLabel>Company Name</FieldLabel>
                <Input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Paystack"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>Hiring Manager (Optional)</FieldLabel>
                <Input
                  value={hiringManager}
                  onChange={(e) => setHiringManager(e.target.value)}
                  placeholder="e.g. Tunde Bakare"
                />
              </div>
              <div>
                <FieldLabel>Letter Tone</FieldLabel>
                <Select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as CoverLetterTone)}
                >
                  <option value="professional">Professional &amp; Crisp</option>
                  <option value="confident">Confident &amp; Results-Driven</option>
                  <option value="enthusiastic">Warm &amp; Enthusiastic</option>
                  <option value="executive">Executive &amp; Formal</option>
                </Select>
              </div>
            </div>

            <div>
              <FieldLabel>Job Description *</FieldLabel>
              <Textarea
                rows={7}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the full job description here so AI can tailor your cover letter to the employer's exact keywords and requirements..."
              />
            </div>

            <div>
              <FieldLabel>Anything Specific to Highlight (Optional)</FieldLabel>
              <Textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="e.g. Highlight my NYSC service in Abuja or my 3 years of remote customer support experience."
              />
            </div>

            <Button
              type="button"
              variant="primary"
              className="w-full"
              onClick={handleGenerate}
              disabled={generating}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Writing Tailored Cover Letter...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Tailored Cover Letter</span>
                </>
              )}
            </Button>
          </Card>

          {(matchedKeywords.length > 0 || groundedFacts.length > 0) && (
            <Card className="p-4 space-y-3 text-xs">
              {matchedKeywords.length > 0 && (
                <div>
                  <p className="font-bold text-[#173B30] dark:text-[#34D399] uppercase tracking-wider text-[10px]">
                    Matched Job Keywords
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {matchedKeywords.map((kw) => (
                      <Badge key={kw} variant="forest">
                        {kw}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {groundedFacts.length > 0 && (
                <div>
                  <p className="font-bold text-[#55564E] dark:text-[#CBD5E1] uppercase tracking-wider text-[10px]">
                    Verified CV Facts Referenced
                  </p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[#55564E] dark:text-[#CBD5E1]">
                    {groundedFacts.map((fact) => (
                      <li key={fact}>{fact}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* RIGHT PANEL: Editable Cover Letter Sheet */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border-2 border-black dark:border-[#333C52] bg-[#EAE5DA] dark:bg-[#191D2B] p-4 sm:p-6 shadow-sticker space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#55564E] dark:text-[#CBD5E1]">
              <span className="font-semibold">
                Editable Cover Letter Document · Ready for PDF &amp; Word Export
              </span>
              {bodyText.trim() && (
                <span>
                  {bodyText.trim().split(/\s+/).length} words
                </span>
              )}
            </div>

            <div
              data-keep-white="true"
              className="rounded-xl border border-[#E2DDD2] bg-white p-6 sm:p-10 text-[#111111] shadow-sm space-y-5"
            >
              {/* Letterhead */}
              <div className="border-b border-[#C4A46B] pb-4">
                <h2 className="text-xl font-bold text-[#173B30]">
                  {senderMeta.fullName || "Your Full Name"}
                </h2>
                {senderMeta.professionalTitle && (
                  <p className="text-xs font-semibold text-[#252821] mt-0.5">
                    {senderMeta.professionalTitle}
                  </p>
                )}
                <p className="text-xs text-[#55564E] mt-1">
                  {[senderMeta.location, senderMeta.phone, senderMeta.email]
                    .filter(Boolean)
                    .join("  |  ")}
                </p>
              </div>

              {/* Subject Line */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#77786F] mb-1">
                  Subject Line
                </label>
                <Input
                  value={subjectLine}
                  onChange={(e) => setSubjectLine(e.target.value)}
                  placeholder="Application for [Job Title] — [Company Name]"
                  className="bg-[#FAF8F5] text-[#111111] border-[#E2DDD2] font-semibold"
                />
              </div>

              {/* Body */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#77786F] mb-1">
                  Letter Body (Fully Editable)
                </label>
                <Textarea
                  rows={18}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder={
                    "Paste a job description on the left and click \"Generate Tailored Cover Letter\", or write your own letter here..."
                  }
                  className="bg-white text-[#111111] border-[#E2DDD2] leading-relaxed text-sm font-sans"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <SubscriptionRequiredModal
        open={showSubModal}
        onClose={() => setShowSubModal(false)}
        cvId={selectedCvId || undefined}
        format={requestedFormat}
      />
    </div>
  );
}
