import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { Document, Packer, Paragraph, TextRun } from "docx";

export interface CoverLetterExportPayload {
  fullName: string;
  professionalTitle?: string;
  email?: string;
  phone?: string;
  location?: string;
  company?: string;
  jobTitle?: string;
  subjectLine?: string;
  bodyText: string;
}

function wrapLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function generateCoverLetterPdfBuffer(
  payload: CoverLetterExportPayload
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const marginX = 56;
  const maxWidth = pageWidth - marginX * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 56;

  // Header
  const name = payload.fullName.trim() || "Candidate";
  page.drawText(name, {
    x: marginX,
    y,
    size: 18,
    font: bold,
    color: rgb(0.09, 0.23, 0.19),
  });
  y -= 18;

  if (payload.professionalTitle?.trim()) {
    page.drawText(payload.professionalTitle.trim(), {
      x: marginX,
      y,
      size: 10.5,
      font: bold,
      color: rgb(0.18, 0.19, 0.17),
    });
    y -= 15;
  }

  const contactLine = [payload.location, payload.phone, payload.email]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join("  |  ");
  if (contactLine) {
    page.drawText(contactLine, {
      x: marginX,
      y,
      size: 9.5,
      font: regular,
      color: rgb(0.32, 0.34, 0.32),
    });
    y -= 14;
  }

  // Divider line
  page.drawLine({
    start: { x: marginX, y },
    end: { x: pageWidth - marginX, y },
    thickness: 1,
    color: rgb(0.77, 0.64, 0.42),
  });
  y -= 22;

  // Date & Subject
  const todayStr = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  page.drawText(todayStr, {
    x: marginX,
    y,
    size: 10,
    font: regular,
    color: rgb(0.25, 0.25, 0.25),
  });
  y -= 18;

  if (payload.subjectLine?.trim()) {
    const subjLines = wrapLines(`Re: ${payload.subjectLine.trim()}`, bold, 10.5, maxWidth);
    for (const line of subjLines) {
      page.drawText(line, {
        x: marginX,
        y,
        size: 10.5,
        font: bold,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= 15;
    }
    y -= 8;
  }

  // Body lines
  const fontSize = 10.5;
  const lineHeight = 15.5;
  const bodyLines = wrapLines(payload.bodyText, regular, fontSize, maxWidth);

  for (const line of bodyLines) {
    if (y < 56) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - 56;
    }
    if (line === "") {
      y -= 9;
      continue;
    }
    page.drawText(line, {
      x: marginX,
      y,
      size: fontSize,
      font: regular,
      color: rgb(0.12, 0.12, 0.12),
    });
    y -= lineHeight;
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

export async function generateCoverLetterDocxBuffer(
  payload: CoverLetterExportPayload
): Promise<Buffer> {
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: payload.fullName.trim() || "Candidate",
          bold: true,
          size: 32,
          color: "173B30",
          font: "Calibri",
        }),
      ],
      spacing: { after: 60 },
    })
  );

  if (payload.professionalTitle?.trim()) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: payload.professionalTitle.trim(),
            bold: true,
            size: 22,
            color: "252821",
            font: "Calibri",
          }),
        ],
        spacing: { after: 60 },
      })
    );
  }

  const contactLine = [payload.location, payload.phone, payload.email]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join("  |  ");
  if (contactLine) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: contactLine,
            size: 20,
            color: "55564E",
            font: "Calibri",
          }),
        ],
        spacing: { after: 220 },
      })
    );
  }

  const todayStr = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: todayStr,
          size: 21,
          color: "444444",
          font: "Calibri",
        }),
      ],
      spacing: { after: 160 },
    })
  );

  if (payload.subjectLine?.trim()) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Re: ${payload.subjectLine.trim()}`,
            bold: true,
            size: 22,
            color: "111111",
            font: "Calibri",
          }),
        ],
        spacing: { after: 200 },
      })
    );
  }

  const rawParagraphs = payload.bodyText.replace(/\r\n/g, "\n").split(/\n\s*\n/);
  for (const para of rawParagraphs) {
    const lines = para.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    children.push(
      new Paragraph({
        children: lines.flatMap((line, idx) =>
          idx === 0
            ? [new TextRun({ text: line, size: 22, font: "Calibri", color: "1A1A1A" })]
            : [
                new TextRun({ break: 1, font: "Calibri" }),
                new TextRun({ text: line, size: 22, font: "Calibri", color: "1A1A1A" }),
              ]
        ),
        spacing: { after: 180, line: 276 },
      })
    );
  }

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}
