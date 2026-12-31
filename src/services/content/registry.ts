export interface ContentSlot {
  key: string;
  where: string;
  title: string;
  subtitle?: string;
  acceptsBlocks?: boolean;
}

export const CONTENT_SLOTS: ContentSlot[] = [
  {
    key: "student.enrolment",
    where: "Student → Enrolment (page heading)",
    title: "Enrolment",
    subtitle: "Your classes, and every subject offered for {gradeLevel}.",
    acceptsBlocks: true,
  },
  {
    key: "student.enrolment.mine",
    where: "Student → Enrolment (your classes card)",
    title: "Your classes",
  },
  {
    key: "student.enrolment.subjects",
    where: "Student → Enrolment (subject list heading)",
    title: "Subjects for {gradeLevel}",
    subtitle: "Open a subject to see what it covers and when it runs.",
    acceptsBlocks: true,
  },
  {
    key: "student.subject",
    where: "Student → Subject page (choose a class card)",
    title: "Choose a class",
    subtitle:
      "Every slot below teaches the same syllabus — pick the day, time and tutor that suit you.",
    acceptsBlocks: true,
  },
  {
    key: "student.subject.syllabus",
    where: "Student → Subject page (syllabus card)",
    title: "Syllabus",
    subtitle: "{topicCount} topics, in the order they are taught across the year.",
  },
];

export const SLOT_BY_KEY = new Map(CONTENT_SLOTS.map((slot) => [slot.key, slot]));

export function fillTokens(
  text: string,
  tokens: Record<string, string | number>,
): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in tokens ? String(tokens[name]) : whole,
  );
}
