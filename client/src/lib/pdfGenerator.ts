import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Teacher, ScheduleSlot } from "@shared/schema";
import type { ScheduleSlotData } from "@/types/schedule";
import type { ClassScheduleSlot } from "@/components/ClassScheduleTable";
import { DAYS, PERIODS } from "@shared/schema";
import { loadMultipleFonts } from "./arabicFont";
import type { PDFCustomizationOptions } from "@/types/pdfCustomization";
import { DEFAULT_PDF_OPTIONS } from "@/types/pdfCustomization";

// Calculate academic year based on current date
// If month >= July (7): current year to next year (e.g., July 2025 = 2025-2026)
// If month < July: previous year to current year (e.g., March 2025 = 2024-2025)
function getAcademicYear(): string {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // getMonth() returns 0-11 (0 = January)

  // July is month 6 in JavaScript (0-indexed)
  if (currentMonth >= 6) {
    return `${currentYear}-${currentYear + 1}`;
  } else {
    return `${currentYear - 1}-${currentYear}`;
  }
}

export async function exportTeacherSchedulePDF(
  teacher: Teacher,
  slots: ScheduleSlotData[],
  customOptions?: PDFCustomizationOptions
) {
  const options = { ...DEFAULT_PDF_OPTIONS, ...customOptions };
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const fonts = await loadMultipleFonts(
    doc,
    options.headerFont,
    options.contentFont,
    options.dayFont,
    options.customHeaderFont,
    options.customContentFont,
    options.customDayFont
  );

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont(fonts.header);
  doc.setFontSize(22);
  doc.text(`جدول حصص المعلم: ${teacher.name}`, pageWidth / 2, 15, {
    align: "center",
  });

  doc.setFontSize(16);
  doc.text(`المادة: ${teacher.subject}`, pageWidth / 2, 25, {
    align: "center",
  });

  const headers = ["اليوم", ...PERIODS.map((p) => `الحصة ${p}`)];
  const body = DAYS.map((day) => {
    const row: string[] = [day];
    PERIODS.forEach((period) => {
      const slot = slots.find((s) => s.day === day && s.period === period);
      row.push(slot ? `${slot.grade}/${slot.section}` : "-");
    });
    return row;
  });

  autoTable(doc, {
    head: [headers],
    body: body,
    startY: 35,
    styles: {
      font: fonts.content,
      fontSize: options.contentFontSize,
      halign: "center",
      valign: "middle",
      cellPadding: { top: 6, right: 8, bottom: 6, left: 8 },
      textColor: options.contentFontColor,
      minCellHeight: 12,
    },
    headStyles: {
      fillColor: options.themeColor,
      textColor: 255,
      fontStyle: "normal",
      fontSize: options.headerFontSize,
      font: fonts.header,
      cellPadding: { top: 7, right: 8, bottom: 7, left: 8 },
      minCellHeight: 14,
    },
    columnStyles: {
      0: { halign: "right", fontStyle: "normal", fontSize: options.dayFontSize, font: fonts.day, textColor: options.dayFontColor },
    },
    margin: { left: 15, right: 15 },
    tableWidth: 'auto',
  });

  const academicYear = getAcademicYear();
  doc.setFont(fonts.content);
  doc.setFontSize(9);
  doc.text(
    `العام الدراسي ${academicYear} - عدد الحصص: ${slots.length}`,
    pageWidth - 15,
    doc.internal.pageSize.getHeight() - 10,
    { align: "right" }
  );

  doc.save(`جدول_${teacher.name}.pdf`);
}

export async function exportClassSchedulePDF(
  grade: number,
  section: number,
  slots: ClassScheduleSlot[],
  showTeacherNames: boolean,
  customOptions?: PDFCustomizationOptions
) {
  const options = { ...DEFAULT_PDF_OPTIONS, ...customOptions };
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const fonts = await loadMultipleFonts(
    doc,
    options.headerFont,
    options.contentFont,
    options.dayFont,
    options.customHeaderFont,
    options.customContentFont,
    options.customDayFont
  );

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont(fonts.header);
  doc.setFontSize(22);
  const title = `جدول حصص الصف ${grade}/${section}`;
  doc.text(
    title,
    pageWidth / 2,
    15,
    { align: "center" }
  );

  const academicYear = getAcademicYear();
  doc.setFontSize(16);
  const yearText = `العام الدراسي ${academicYear}`;
  doc.text(
    yearText,
    pageWidth / 2,
    25,
    { align: "center" }
  );

  const headers = ["اليوم", ...PERIODS.map((p) => `الحصة ${p}`)];
  const body = DAYS.map((day) => {
    const row: string[] = [day];
    PERIODS.forEach((period) => {
      const slot = slots.find((s) => s.day === day && s.period === period);
      if (slot) {
        const cellContent = showTeacherNames
          ? `${slot.subject}\n${slot.teacherName}`
          : slot.subject;
        row.push(cellContent);
      } else {
        row.push("-");
      }
    });
    return row;
  });

  autoTable(doc, {
    head: [headers],
    body: body,
    startY: 35,
    styles: {
      font: fonts.content,
      fontSize: options.contentFontSize,
      halign: "center",
      valign: "middle",
      cellPadding: { top: 6, right: 8, bottom: 6, left: 8 },
      textColor: options.contentFontColor,
      minCellHeight: 12,
    },
    headStyles: {
      fillColor: options.themeColor,
      textColor: 255,
      fontStyle: "normal",
      fontSize: options.headerFontSize,
      font: fonts.header,
      cellPadding: { top: 7, right: 8, bottom: 7, left: 8 },
      minCellHeight: 14,
    },
    columnStyles: {
      0: { halign: "right", fontStyle: "normal", fontSize: options.dayFontSize, font: fonts.day, textColor: options.dayTextColor },
    },
    margin: { left: 15, right: 15 },
    tableWidth: 'auto',
  });

  doc.save(`جدول_صف_${grade}_${section}.pdf`);
}

export async function exportAllTeachersPDF(
  teachers: Teacher[],
  allSlots: ScheduleSlot[],
  customOptions?: PDFCustomizationOptions
) {
  const options = { ...DEFAULT_PDF_OPTIONS, ...customOptions };
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const fonts = await loadMultipleFonts(
    doc,
    options.headerFont,
    options.contentFont,
    options.dayFont,
    options.customHeaderFont,
    options.customContentFont,
    options.customDayFont
  );

  const pageWidth = doc.internal.pageSize.getWidth();
  let isFirstPage = true;

  teachers.forEach((teacher) => {
    if (!isFirstPage) {
      doc.addPage();
    }
    isFirstPage = false;

    const teacherSlots: ScheduleSlotData[] = allSlots
      .filter((slot) => slot.teacherId === teacher.id)
      .map((slot) => ({
        day: slot.day,
        period: slot.period,
        grade: slot.grade,
        section: slot.section,
      }));

    doc.setFont(fonts.header);
    doc.setFontSize(16);
    doc.text(
      `جدول حصص: ${teacher.name}`,
      pageWidth - 15,
      15,
      { align: "right" }
    );

    doc.setFontSize(11);
    doc.text(
      `المادة: ${teacher.subject}`,
      pageWidth - 15,
      23,
      { align: "right" }
    );

    const headers = ["اليوم", ...PERIODS.map((p) => `الحصة ${p}`)];
    const body = DAYS.map((day) => {
      const row: string[] = [day];
      PERIODS.forEach((period) => {
        const slot = teacherSlots.find(
          (s) => s.day === day && s.period === period
        );
        row.push(slot ? `${slot.grade}/${slot.section}` : "-");
      });
      return row;
    });

    autoTable(doc, {
      head: [headers],
      body: body,
      startY: 30,
      styles: {
        font: fonts.content,
        fontSize: options.contentFontSize,
        halign: "center",
        valign: "middle",
        cellPadding: { top: 5, right: 7, bottom: 5, left: 7 },
        textColor: options.contentFontColor,
        minCellHeight: 10,
      },
      headStyles: {
        fillColor: options.themeColor,
        textColor: 255,
        fontStyle: "normal",
        fontSize: options.headerFontSize,
        font: fonts.header,
        cellPadding: { top: 6, right: 7, bottom: 6, left: 7 },
        minCellHeight: 12,
      },
      columnStyles: {
        0: { halign: "right", fontStyle: "normal", fontSize: options.dayFontSize, font: fonts.day, textColor: options.dayTextColor },
      },
      margin: { left: 12, right: 12 },
      tableWidth: 'auto',
    });

    doc.setFont(fonts.content);
    doc.setFontSize(8);
    doc.text(
      `عدد الحصص: ${teacherSlots.length}`,
      pageWidth - 15,
      doc.internal.pageSize.getHeight() - 10,
      { align: "right" }
    );
  });

  doc.save("جداول_جميع_المعلمين.pdf");
}

export async function exportAllClassesPDF(
  allSlots: ScheduleSlot[],
  allTeachers: Teacher[],
  showTeacherNames: boolean,
  customOptions?: PDFCustomizationOptions
) {
  const options = { ...DEFAULT_PDF_OPTIONS, ...customOptions };
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const fonts = await loadMultipleFonts(
    doc,
    options.headerFont,
    options.contentFont,
    options.dayFont,
    options.customHeaderFont,
    options.customContentFont,
    options.customDayFont
  );

  const pageWidth = doc.internal.pageSize.getWidth();
  const teacherMap = new Map(allTeachers.map((t) => [t.id, t]));
  let isFirstPage = true;

  for (let grade = 10; grade <= 12; grade++) {
    for (let section = 1; section <= 8; section++) {
      if (!isFirstPage) {
        doc.addPage();
      }
      isFirstPage = false;

      const classSlots = allSlots.filter(
        (slot) => slot.grade === grade && slot.section === section
      );

      const schedule: ClassScheduleSlot[] = classSlots.map((slot) => {
        const teacher = teacherMap.get(slot.teacherId);
        return {
          day: slot.day,
          period: slot.period,
          subject: (teacher?.subject || "عربي") as any,
          teacherName: teacher?.name || "Unknown",
        };
      });

      doc.setFont(fonts.header);
      doc.setFontSize(16);
      doc.text(
        `جدول حصص الصف ${grade}/${section}`,
        pageWidth - 15,
        15,
        { align: "right" }
      );

      const academicYear = getAcademicYear();
      doc.setFontSize(10);
      doc.text(
        `العام الدراسي ${academicYear}`,
        pageWidth - 15,
        23,
        { align: "right" }
      );

      const headers = ["اليوم", ...PERIODS.map((p) => `الحصة ${p}`)];
      const body = DAYS.map((day) => {
        const row: string[] = [day];
        PERIODS.forEach((period) => {
          const slot = schedule.find(
            (s) => s.day === day && s.period === period
          );
          if (slot) {
            const cellContent = showTeacherNames
              ? `${slot.subject}\n${slot.teacherName}`
              : slot.subject;
            row.push(cellContent);
          } else {
            row.push("-");
          }
        });
        return row;
      });

      autoTable(doc, {
        head: [headers],
        body: body,
        startY: 30,
        styles: {
          font: fonts.content,
          fontSize: options.contentFontSize,
          halign: "center",
          valign: "middle",
          cellPadding: { top: 5, right: 7, bottom: 5, left: 7 },
          textColor: options.contentFontColor,
          minCellHeight: 10,
        },
        headStyles: {
          fillColor: options.themeColor,
          textColor: 255,
          fontStyle: "normal",
          fontSize: options.headerFontSize,
          font: fonts.header,
          cellPadding: { top: 6, right: 7, bottom: 6, left: 7 },
          minCellHeight: 12,
        },
        columnStyles: {
          0: { font: fonts.day, fontSize: options.dayFontSize, textColor: options.dayFontColor, halign: "right" },
        },
        margin: { left: 12, right: 12 },
        tableWidth: 'auto',
      });
    }
  }

  doc.save("جداول_جميع_الصفوف.pdf");
}