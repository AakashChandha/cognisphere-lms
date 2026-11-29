import type { StudentProgressDetail } from "@/types/student-progress";

const minutes = (seconds: number) => (seconds / 60).toFixed(1);
// Quoted, and a leading formula character is neutralised so spreadsheets keep it as text.
const cell = (value: unknown) => `"${String(value ?? "").replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;

/** One audit file per delegate: study time, interaction log and every attempt. */
export function downloadProgressCsv({ student, courses }: StudentProgressDetail) {
  const rows: unknown[][] = [
    ["Delegate", `${student.firstName} ${student.lastName}`, student.email],
    ["Course", "Record", "Item", "Estimated min", "Studied min", "Files viewed", "Date and time", "Status", "Score %", "Identity confirmed"],
  ];
  for (const course of courses) {
    rows.push([course.courseTitle, "Total", "", "", minutes(course.studySeconds)]);
    for (const l of course.lessons) {
      rows.push([course.courseTitle, "Lesson", l.title, l.estimatedMinutes, minutes(l.studySeconds), `${l.filesViewed} of ${l.filesTotal}`, l.completedAt, l.isCompleted ? "Completed" : "Not completed"]);
    }
    for (const a of course.assessments) {
      for (const t of a.attempts) {
        const taken = t.submittedAt ? minutes((Date.parse(t.submittedAt) - Date.parse(t.startedAt)) / 1000) : "";
        rows.push([course.courseTitle, `Attempt ${t.attemptNumber}`, a.title, "", taken, "", t.submittedAt ?? t.startedAt, t.status, t.scorePercent, t.identityConfirmedAt]);
      }
    }
  }
  const blob = new Blob([rows.map((row) => row.map(cell).join(",")).join("\r\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${student.firstName}-${student.lastName}-audit.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
