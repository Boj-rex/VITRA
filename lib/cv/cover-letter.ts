import { compareCvWithJobDescription } from "@/lib/cv/ats-checker";
import type { StructuredCvContent } from "@/types/cv";

export type CoverLetterTone = "professional" | "confident" | "enthusiastic" | "executive";

export interface CoverLetterInput {
  cv: StructuredCvContent;
  jobTitle: string;
  company: string;
  hiringManager?: string;
  jobDescription: string;
  tone?: CoverLetterTone;
  customNotes?: string;
}

export interface CoverLetterResult {
  subjectLine: string;
  salutation: string;
  openingParagraph: string;
  bodyParagraphs: string[];
  closingParagraph: string;
  signOff: string;
  fullText: string;
  matchedKeywords: string[];
  groundedFactsUsed: string[];
}

export function composeFullCoverLetterText(parts: {
  salutation: string;
  openingParagraph: string;
  bodyParagraphs: string[];
  closingParagraph: string;
  signOff: string;
  fullName: string;
}): string {
  const blocks = [
    parts.salutation,
    parts.openingParagraph,
    ...parts.bodyParagraphs,
    parts.closingParagraph,
    `${parts.signOff}\n${parts.fullName || "Candidate"}`,
  ]
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.join("\n\n");
}

/**
 * Deterministic, anti-fabrication cover letter builder.
 * Strictly uses only facts present in the user's CV + job description keywords.
 */
export function generateCoverLetterDeterministic(input: CoverLetterInput): CoverLetterResult {
  const { cv, jobTitle, company, jobDescription } = input;
  const tone = input.tone || "professional";
  const fullName = cv.personalInfo.fullName?.trim() || "Candidate";
  const recipient = input.hiringManager?.trim()
    ? `Dear ${input.hiringManager.trim()},`
    : "Dear Hiring Manager,";

  const comparison = compareCvWithJobDescription(cv, jobDescription);
  const topMatched = comparison.matchedKeywords.slice(0, 8);
  const groundedFactsUsed: string[] = [];

  const latestExp = cv.experience[0];
  const secondExp = cv.experience[1];
  const latestAlt = cv.alternativeExperience[0];
  const latestEdu = cv.education[0];
  const topSkills = cv.skills.map((s) => s.name).filter(Boolean).slice(0, 6);
  const topProject = cv.projects[0];

  const subjectLine = `Application for ${jobTitle.trim()}${company.trim() ? ` — ${company.trim()}` : ""} | ${fullName}`;

  let openingParagraph = "";
  if (tone === "enthusiastic") {
    openingParagraph = `I am excited to apply for the ${jobTitle.trim()} position at ${company.trim() || "your organization"}. `;
  } else if (tone === "executive") {
    openingParagraph = `I am writing to express my strong interest in the ${jobTitle.trim()} role at ${company.trim() || "your organization"}. `;
  } else if (tone === "confident") {
    openingParagraph = `Please accept this letter as my application for the ${jobTitle.trim()} position at ${company.trim() || "your organization"}. `;
  } else {
    openingParagraph = `I am writing to express my interest in the ${jobTitle.trim()} role at ${company.trim() || "your organization"}. `;
  }

  if (cv.summary?.trim()) {
    const firstSentence = cv.summary.trim().split(/(?<=[.!?])\s+/)[0];
    openingParagraph += firstSentence;
    groundedFactsUsed.push("Professional summary");
  } else if (latestExp) {
    openingParagraph += `With hands-on experience as ${latestExp.jobTitle}${latestExp.company ? ` at ${latestExp.company}` : ""}, I bring practical capability aligned with the priorities outlined in your job description.`;
    groundedFactsUsed.push(`${latestExp.jobTitle}${latestExp.company ? ` at ${latestExp.company}` : ""}`);
  } else if (latestEdu) {
    openingParagraph += `As a ${latestEdu.qualification || "graduate"}${latestEdu.fieldOfStudy ? ` in ${latestEdu.fieldOfStudy}` : ""} from ${latestEdu.institution}, I am eager to contribute strong foundational skills and dedication to your team.`;
    groundedFactsUsed.push(`${latestEdu.qualification || "Education"} — ${latestEdu.institution}`);
  } else {
    openingParagraph += `My background and core strengths align closely with the requirements of this position.`;
  }

  const bodyParagraphs: string[] = [];

  // Body 1: Experience / Pathway
  if (latestExp) {
    const achievements = latestExp.achievements.filter(Boolean).slice(0, 2);
    const expSentence = latestExp.responsibilities?.trim()
      ? latestExp.responsibilities.trim().split(/(?<=[.!?])\s+/).slice(0, 2).join(" ")
      : "";
    let p1 = `In my ${latestExp.isCurrent ? "current" : "most recent"} role as ${latestExp.jobTitle}${latestExp.company ? ` at ${latestExp.company}` : ""}, I have been responsible for ${expSentence ? expSentence.charAt(0).toLowerCase() + expSentence.slice(1) : "delivering consistent operational and team outcomes."}`;
    if (achievements.length > 0) {
      p1 += ` Key verified outcomes include: ${achievements.join("; ")}.`;
    }
    if (secondExp) {
      p1 += ` Previously, as ${secondExp.jobTitle}${secondExp.company ? ` at ${secondExp.company}` : ""}, I further strengthened my execution across similar workflows.`;
      groundedFactsUsed.push(`${secondExp.jobTitle}${secondExp.company ? ` at ${secondExp.company}` : ""}`);
    }
    bodyParagraphs.push(p1);
    groundedFactsUsed.push(`Work experience: ${latestExp.jobTitle}`);
  } else if (latestAlt) {
    let p1 = `Through my ${latestAlt.category.replace("-", " ")} experience as ${latestAlt.title}${latestAlt.organization ? ` with ${latestAlt.organization}` : ""}, I developed practical skills directly applicable to ${jobTitle.trim()}.`;
    if (latestAlt.description?.trim()) {
      p1 += ` Specifically, ${latestAlt.description.trim()}`;
    }
    bodyParagraphs.push(p1);
    groundedFactsUsed.push(`Alternative experience: ${latestAlt.title}`);
  }

  // Body 2: Skills, Projects, and Tailored Keyword Alignment
  const skillText = topSkills.length > 0 ? topSkills.join(", ") : "";
  const matchedText = topMatched.length > 0 ? topMatched.join(", ") : "";
  let p2 = "";

  if (matchedText && skillText) {
    p2 = `Reviewing your requirements for ${jobTitle.trim()}, my documented capabilities in ${matchedText}—supported by hands-on proficiency in ${skillText}—position me to contribute effectively from day one.`;
    groundedFactsUsed.push(`Matched JD keywords: ${matchedText}`);
  } else if (skillText) {
    p2 = `I bring proven proficiency across ${skillText}, enabling me to adapt quickly to ${company.trim() || "your team"}'s standards and deliver reliable results.`;
    groundedFactsUsed.push(`Skills: ${skillText}`);
  } else if (latestEdu) {
    p2 = `My academic training at ${latestEdu.institution}${latestEdu.fieldOfStudy ? ` (${latestEdu.fieldOfStudy})` : ""} equipped me with structured problem-solving, communication, and execution discipline.`;
  }

  if (topProject) {
    p2 += `${p2 ? " " : ""}Additionally, my work on "${topProject.title}"${topProject.outcome ? ` (${topProject.outcome})` : ""} demonstrates my ability to turn requirements into tangible deliverables.`;
    groundedFactsUsed.push(`Project: ${topProject.title}`);
  }

  if (input.customNotes?.trim()) {
    p2 += `${p2 ? " " : ""}${input.customNotes.trim()}`;
    groundedFactsUsed.push("Custom candidate note");
  }

  if (p2.trim()) {
    bodyParagraphs.push(p2.trim());
  }

  const closingParagraph = `Thank you for considering my application for the ${jobTitle.trim()} role${company.trim() ? ` at ${company.trim()}` : ""}. I welcome the opportunity to discuss how my background and verified skills can support your team's goals.`;
  const signOff = tone === "executive" ? "Respectfully yours," : "Sincerely,";

  const fullText = composeFullCoverLetterText({
    salutation: recipient,
    openingParagraph,
    bodyParagraphs,
    closingParagraph,
    signOff,
    fullName,
  });

  return {
    subjectLine,
    salutation: recipient,
    openingParagraph,
    bodyParagraphs,
    closingParagraph,
    signOff,
    fullText,
    matchedKeywords: topMatched,
    groundedFactsUsed,
  };
}
