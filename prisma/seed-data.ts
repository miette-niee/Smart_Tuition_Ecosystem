import type { QuizQuestion } from "../src/services/quiz";

export const GENDERS = [
  { code: "MALE", label: "Male", sortOrder: 1 },
  { code: "FEMALE", label: "Female", sortOrder: 2 },
  { code: "UNDISCLOSED", label: "Prefer not to say", sortOrder: 3 },
];

export const GRADE_LEVELS = [
  { code: "FORM_1", label: "Form 1", sortOrder: 1 },
  { code: "FORM_2", label: "Form 2", sortOrder: 2 },
  { code: "FORM_3", label: "Form 3", sortOrder: 3 },
  { code: "FORM_4", label: "Form 4", sortOrder: 4 },
  { code: "FORM_5", label: "Form 5", sortOrder: 5 },
];

export const RELATIONSHIP_TYPES = [
  { code: "FATHER", label: "Father", sortOrder: 1 },
  { code: "MOTHER", label: "Mother", sortOrder: 2 },
  { code: "GUARDIAN", label: "Guardian", sortOrder: 3 },
  { code: "GRANDPARENT", label: "Grandparent", sortOrder: 4 },
  { code: "SIBLING", label: "Sibling", sortOrder: 5 },
  { code: "OTHER", label: "Other", sortOrder: 6 },
];

export const PAYMENT_METHODS = [
  { code: "CASH", label: "Cash", sortOrder: 1 },
  { code: "BANK_TRANSFER", label: "Bank transfer", sortOrder: 2 },
  { code: "DUITNOW", label: "DuitNow QR", sortOrder: 3 },
  { code: "CHEQUE", label: "Cheque", sortOrder: 4 },
  { code: "CARD", label: "Card terminal", sortOrder: 5 },
];

export const MC_CATEGORIES = [
  { code: "ILLNESS", label: "Illness", sortOrder: 1 },
  { code: "MEDICAL_APPT", label: "Medical appointment", sortOrder: 2 },
  { code: "FAMILY", label: "Family emergency", sortOrder: 3 },
  { code: "SCHOOL_EVENT", label: "School event", sortOrder: 4 },
  { code: "RELIGIOUS", label: "Religious observance", sortOrder: 5 },
  { code: "OTHER", label: "Other", sortOrder: 6 },
];

export const LEAVE_TYPES = [
  { code: "ANNUAL", label: "Annual leave", defaultDays: 14, isPaid: true, allowsBackdating: false, sortOrder: 1 },
  { code: "MEDICAL", label: "Medical leave", defaultDays: 14, isPaid: true, allowsBackdating: true, sortOrder: 2 },
  { code: "EMERGENCY", label: "Emergency leave", defaultDays: 3, isPaid: true, allowsBackdating: true, sortOrder: 3 },
  { code: "HOSPITALISATION", label: "Hospitalisation leave", defaultDays: 60, isPaid: true, allowsBackdating: true, sortOrder: 4 },
  { code: "MATERNITY", label: "Maternity leave", defaultDays: 98, isPaid: true, allowsBackdating: true, sortOrder: 5 },
  { code: "UNPAID", label: "Unpaid leave", defaultDays: 0, isPaid: false, allowsBackdating: false, sortOrder: 6 },
];

export type Stream = "LANGUAGE" | "MATHS" | "SCIENCE" | "HUMANITIES" | "COMMERCE";

export interface SubjectSeed {
  code: string;
  name: string;
  grade: string;
  stream: Stream;
  fee: number;
  slots: number;
}

const LOWER_CORE: Omit<SubjectSeed, "code" | "grade">[] = [
  { name: "Bahasa Melayu", stream: "LANGUAGE", fee: 150, slots: 2 },
  { name: "English", stream: "LANGUAGE", fee: 160, slots: 2 },
  { name: "Mathematics", stream: "MATHS", fee: 180, slots: 2 },
  { name: "Science", stream: "SCIENCE", fee: 170, slots: 2 },
  { name: "Sejarah", stream: "HUMANITIES", fee: 140, slots: 2 },
  { name: "Geografi", stream: "HUMANITIES", fee: 140, slots: 2 },
];

const UPPER_SUBJECTS: Omit<SubjectSeed, "code" | "grade">[] = [
  { name: "Bahasa Melayu", stream: "LANGUAGE", fee: 170, slots: 2 },
  { name: "English", stream: "LANGUAGE", fee: 180, slots: 2 },
  { name: "Mathematics", stream: "MATHS", fee: 200, slots: 2 },
  { name: "Additional Mathematics", stream: "MATHS", fee: 240, slots: 2 },
  { name: "Physics", stream: "SCIENCE", fee: 230, slots: 2 },
  { name: "Chemistry", stream: "SCIENCE", fee: 230, slots: 2 },
  { name: "Biology", stream: "SCIENCE", fee: 230, slots: 2 },
  { name: "Accounting", stream: "COMMERCE", fee: 210, slots: 2 },
  { name: "Economics", stream: "COMMERCE", fee: 210, slots: 2 },
  { name: "Sejarah", stream: "HUMANITIES", fee: 160, slots: 2 },
];

const SHORT: Record<string, string> = {
  "Bahasa Melayu": "BM",
  English: "ENG",
  Mathematics: "MATH",
  "Additional Mathematics": "ADDMATH",
  Science: "SCI",
  Physics: "PHY",
  Chemistry: "CHEM",
  Biology: "BIO",
  Accounting: "ACC",
  Economics: "ECON",
  Sejarah: "SEJ",
  Geografi: "GEO",
};

export function buildSubjects(): SubjectSeed[] {
  const subjects: SubjectSeed[] = [];
  for (const grade of ["FORM_1", "FORM_2", "FORM_3"]) {
    const suffix = grade.replace("FORM_", "F");
    for (const base of LOWER_CORE) {
      subjects.push({
        ...base,
        grade,
        code: `${SHORT[base.name]}-${suffix}`,
      });
    }
  }
  for (const grade of ["FORM_4", "FORM_5"]) {
    const suffix = grade.replace("FORM_", "F");
    for (const base of UPPER_SUBJECTS) {
      subjects.push({
        ...base,
        grade,
        code: `${SHORT[base.name]}-${suffix}`,
      });
    }
  }
  return subjects;
}

export interface TutorSeed {
  name: string;
  email: string;
  streams: Stream[];
  qualification: string;
  rate: number;
  gender: string;
  ic: string;
}

export const TUTORS: TutorSeed[] = [
  { name: "Mei Ling Tan", email: "tutor.mei@tuition.test", streams: ["MATHS"], qualification: "BSc Mathematics, Universiti Malaya", rate: 90, gender: "FEMALE", ic: "900312105544" },
  { name: "Rajesh Kumar", email: "tutor.raj@tuition.test", streams: ["SCIENCE"], qualification: "MSc Physics, USM", rate: 95, gender: "MALE", ic: "880725075533" },
  { name: "Sara Abdullah", email: "tutor.sara@tuition.test", streams: ["LANGUAGE"], qualification: "BA English Literature, UKM", rate: 80, gender: "FEMALE", ic: "920918065522" },
  { name: "Nurul Hidayah", email: "tutor.nurul@tuition.test", streams: ["LANGUAGE", "HUMANITIES"], qualification: "BEd Bahasa Melayu, UPSI", rate: 78, gender: "FEMALE", ic: "930204105511" },
  { name: "Wong Kah Meng", email: "tutor.wong@tuition.test", streams: ["MATHS", "SCIENCE"], qualification: "BEng Chemical Engineering, UTM", rate: 92, gender: "MALE", ic: "870613085599" },
  { name: "Priya Ramasamy", email: "tutor.priya@tuition.test", streams: ["SCIENCE"], qualification: "BSc Biology, UPM", rate: 88, gender: "FEMALE", ic: "910427105588" },
  { name: "Ahmad Faizal", email: "tutor.faizal@tuition.test", streams: ["COMMERCE"], qualification: "BAcc (Hons), UiTM", rate: 85, gender: "MALE", ic: "890830075577" },
  { name: "Lim Siew Cheng", email: "tutor.limsc@tuition.test", streams: ["COMMERCE", "HUMANITIES"], qualification: "BBA Economics, Monash", rate: 84, gender: "FEMALE", ic: "940115105566" },
  { name: "Devi Krishnan", email: "tutor.devi@tuition.test", streams: ["HUMANITIES"], qualification: "BA History, UM", rate: 75, gender: "FEMALE", ic: "950722105555" },
  { name: "Hafizuddin Omar", email: "tutor.hafiz@tuition.test", streams: ["MATHS", "SCIENCE"], qualification: "BSc Applied Maths, UKM", rate: 86, gender: "MALE", ic: "900509075544" },
];

export const MALAY_FIRST_M = ["Ahmad", "Muhammad", "Amir", "Danial", "Haziq", "Irfan", "Zikri", "Aiman", "Firdaus", "Syafiq"];
export const MALAY_FIRST_F = ["Aisyah", "Nurul", "Siti", "Farah", "Alia", "Hana", "Iman", "Sofea", "Nadia", "Zahra"];
export const CHINESE_FIRST_M = ["Wei Jie", "Kah Wai", "Jun Hao", "Zi Xuan", "Ming Han", "Yong Sheng", "Chee Keong"];
export const CHINESE_FIRST_F = ["Xin Yi", "Hui Ling", "Mei Xin", "Jia Wen", "Shu Ting", "Pei Shan", "Yee Ling"];
export const INDIAN_FIRST_M = ["Arjun", "Karthik", "Vikram", "Nishant", "Dinesh", "Rahul"];
export const INDIAN_FIRST_F = ["Priya", "Divya", "Kavita", "Anjali", "Meera", "Shalini"];

export const MALAY_LAST = ["Rahman", "Ismail", "Abdullah", "Yusof", "Hashim", "Mansor", "Osman", "Karim"];
export const CHINESE_LAST = ["Tan", "Lim", "Wong", "Ng", "Chong", "Goh", "Lee", "Chan"];
export const INDIAN_LAST = ["Naidu", "Krishnan", "Ramasamy", "Pillai", "Menon", "Subramaniam"];

export const SCHOOLS = [
  "SMK Taman Desa",
  "SMK Bukit Jalil",
  "SMK Seri Petaling",
  "SMK Sungai Besi",
  "SMK Salak South",
  "SMK Kuchai Lama",
  "SMK Desa Perdana",
];

export const AREAS = [
  { street: "Jalan Kuchai Lama", postcode: "58200", city: "Kuala Lumpur" },
  { street: "Jalan Sri Petaling", postcode: "57000", city: "Kuala Lumpur" },
  { street: "Jalan Salak Selatan", postcode: "57100", city: "Kuala Lumpur" },
  { street: "Jalan Bukit Jalil", postcode: "57000", city: "Kuala Lumpur" },
  { street: "Jalan Desa Perdana", postcode: "58100", city: "Kuala Lumpur" },
];

export const SLOTS: { dayOfWeek: number; startTime: number; endTime: number }[] = [
  ...[1, 2, 3, 4, 5].flatMap((dayOfWeek) => [
    { dayOfWeek, startTime: 16 * 60, endTime: 17 * 60 + 30 },
    { dayOfWeek, startTime: 18 * 60, endTime: 19 * 60 + 30 },
    { dayOfWeek, startTime: 20 * 60, endTime: 21 * 60 + 30 },
  ]),
  { dayOfWeek: 6, startTime: 9 * 60, endTime: 10 * 60 + 30 },
  { dayOfWeek: 6, startTime: 11 * 60, endTime: 12 * 60 + 30 },
  { dayOfWeek: 6, startTime: 14 * 60, endTime: 15 * 60 + 30 },
  { dayOfWeek: 6, startTime: 16 * 60, endTime: 17 * 60 + 30 },
];

export const ROOMS = ["Room A", "Room B", "Room C", "Room D", "Lab 1", "Lab 2"];

export const HOMEWORK_TITLES: Record<Stream, string[]> = {
  MATHS: ["Algebraic expressions worksheet", "Past-year paper 1 section A", "Quadratic equations drill", "Trigonometry problem set"],
  SCIENCE: ["Lab report — density", "Chapter revision questions", "Experiment write-up", "Past-year structured questions"],
  LANGUAGE: ["Essay: my ambition", "Comprehension passage 4", "Summary writing practice", "Grammar exercise set B"],
  HUMANITIES: ["Timeline exercise", "Map skills worksheet", "Chapter notes and questions", "Source analysis task"],
  COMMERCE: ["Ledger posting exercise", "Trial balance practice", "Demand and supply questions", "Case study write-up"],
};

export const SYLLABUS: Record<Stream, { description: string; topics: string[] }> = {
  MATHS: {
    description:
      "Builds the working habits the exam rewards: set out every step, check the answer, and recognise which method a question is asking for.",
    topics: [
      "Number sense, indices and standard form",
      "Algebraic expressions, expansion and factorisation",
      "Linear and simultaneous equations",
      "Quadratic equations and graphs",
      "Trigonometry and solutions of triangles",
      "Statistics: mean, median, mode and dispersion",
      "Past-year paper technique and time management",
    ],
  },
  SCIENCE: {
    description:
      "Concepts first, then the experiments and definitions that carry marks. Every topic ends with structured-question practice.",
    topics: [
      "Scientific investigation and lab safety",
      "Matter, states and the particle model",
      "Cells, tissues and body systems",
      "Forces, motion and energy",
      "Electricity and simple circuits",
      "Writing up an experiment for full marks",
      "Definitions the marking scheme expects",
    ],
  },
  LANGUAGE: {
    description:
      "Reading closely and writing clearly. Weekly written work with individual feedback, not just model answers to copy.",
    topics: [
      "Comprehension: finding and inferring",
      "Summary writing within the word limit",
      "Continuous writing: narrative and descriptive",
      "Directed writing: letters, reports, speeches",
      "Grammar, tense consistency and punctuation",
      "Vocabulary building by theme",
      "Literature component and response writing",
    ],
  },
  HUMANITIES: {
    description:
      "Understanding why events and places matter, then structuring an answer an examiner can follow.",
    topics: [
      "Chronology and cause-and-effect",
      "Source analysis: reliability and bias",
      "Map skills and physical geography",
      "Human settlement and economic activity",
      "Key figures, treaties and turning points",
      "Essay structure and paragraphing",
      "Answering with dates, terms and examples",
    ],
  },
  COMMERCE: {
    description:
      "The recording and reasoning behind business decisions, worked step by step until the ledgers balance without hesitation.",
    topics: [
      "The accounting equation and double entry",
      "Books of prime entry and the ledger",
      "Trial balance and correcting errors",
      "Trading, profit and loss accounts",
      "Balance sheet preparation",
      "Demand, supply and market equilibrium",
      "Case-study interpretation",
    ],
  },
};

export interface ConversationTurn {
  from: "parent" | "tutor";
  body: string;
}

export const CONVERSATIONS: { subject: string; turns: ConversationTurn[] }[] = [
  {
    subject: "Progress in {subject}",
    turns: [
      { from: "parent", body: "Hi teacher, how is {student} doing in {subject}? We don't hear much at home." },
      { from: "tutor", body: "Doing fine overall — the working is neat, and {student} asks when stuck, which many won't. The weak spot is application questions, where the topic isn't named in the question." },
      { from: "tutor", body: "I've started setting one of those a week on top of the normal homework. Nothing extra needed at home." },
      { from: "parent", body: "That's reassuring, thank you. Should we get a reference book?" },
      { from: "tutor", body: "Not yet. Finish the past-year papers first — buying more books before those are done usually just adds pressure." },
    ],
  },
  {
    subject: "Missed class on {subject}",
    turns: [
      { from: "parent", body: "{student} had a fever last week and missed Thursday. Sorry for the late notice — I've submitted the MC through the app." },
      { from: "tutor", body: "Thank you, I've seen it and the register is updated. We covered the first half of the chapter." },
      { from: "tutor", body: "My notes and the worked examples are under Materials, so there's a way to catch up before the next session." },
      { from: "parent", body: "Got it, we'll go through them this weekend. Is the missed homework still due?" },
      { from: "tutor", body: "Yes, but take the extra week. I'd rather it was done properly than rushed." },
    ],
  },
  {
    subject: "Test result — {subject}",
    turns: [
      { from: "parent", body: "We saw the monthly test result. It's lower than last time and {student} is upset about it." },
      { from: "tutor", body: "I understand. Looking at the paper, the marks went in one section rather than across the whole thing — that's usually a gap in one topic, not a drop in ability." },
      { from: "tutor", body: "I'll go back over that section on Tuesday before we move on." },
      { from: "parent", body: "Thank you. Could we have a short call after that so I know what to watch for?" },
      { from: "tutor", body: "Of course — Saturday morning suits me. Ring the center and they'll put you through." },
    ],
  },
  {
    subject: "Homework not being submitted",
    turns: [
      { from: "tutor", body: "Hello, I wanted to raise this before it becomes a habit: {student} hasn't turned in the last two pieces of homework for {subject}." },
      { from: "parent", body: "That's news to me — we were told it was done. I'll check tonight." },
      { from: "tutor", body: "Thank you. {student} is engaged in class and answers well, so I don't think it's the material. It may just be the timing after school." },
      { from: "parent", body: "There is football on those days. Could the deadline be Sunday instead?" },
      { from: "tutor", body: "That's fine by me. I'd rather have it late and complete." },
    ],
  },
  {
    subject: "Extra practice before the exam",
    turns: [
      { from: "parent", body: "Exams are in a few weeks. Is there anything extra we should be doing for {subject}?" },
      { from: "tutor", body: "Past-year papers under timed conditions, one a week. Marking them together matters more than doing lots of them." },
      { from: "parent", body: "Should I sit with {student} during the paper?" },
      { from: "tutor", body: "Better not — the point is working without help. Sit together afterwards, going through what was wrong." },
    ],
  },
  {
    subject: "Doing well in {subject}",
    turns: [
      { from: "tutor", body: "Just a quick note: {student} has been answering and asking questions consistently this month, and it's showing in the written work. Worth mentioning at home." },
      { from: "parent", body: "That's lovely to hear, thank you for taking the time. It'll mean a lot." },
    ],
  },
  {
    subject: "Changing class time",
    turns: [
      { from: "parent", body: "We may need to move {student} to a later slot for {subject} — school transport times have changed." },
      { from: "tutor", body: "Understood. I don't handle the timetable myself, but the office can check what's open. Worth asking soon; the evening slots fill up." },
      { from: "parent", body: "Will do. Thanks for the heads-up." },
    ],
  },
  {
    subject: "Question about the syllabus",
    turns: [
      { from: "parent", body: "How much of the {subject} syllabus is left to cover this term?" },
      { from: "tutor", body: "About two topics. We're slightly ahead, which leaves room for revision at the end rather than finishing on the last day." },
    ],
  },
];

export function syllabusFor(subjectName: string, stream: Stream) {
  return SUBJECT_SYLLABUS[subjectName] ?? SYLLABUS[stream];
}

export const SUBJECT_SYLLABUS: Record<
  string,
  { description: string; topics: string[] }
> = {
  "Bahasa Melayu": {
    description:
      "Tatabahasa yang kukuh, karangan yang tersusun, dan teknik menjawab yang menepati skema pemarkahan.",
    topics: [
      "Golongan kata dan pembentukan kata",
      "Ayat tunggal, ayat majmuk dan tanda baca",
      "Peribahasa, simpulan bahasa dan kata banyak makna",
      "Karangan berformat: surat, laporan, ucapan",
      "Karangan tidak berformat: naratif dan gambaran",
      "Pemahaman dan rumusan dalam had perkataan",
      "Komponen sastera: prosa dan puisi",
    ],
  },
  English: {
    description:
      "Reading closely and writing clearly, with weekly written work and individual feedback rather than model answers to copy.",
    topics: [
      "Comprehension: finding and inferring",
      "Summary writing within the word limit",
      "Continuous writing: narrative and descriptive",
      "Directed writing: letters, reports and speeches",
      "Grammar, tense consistency and punctuation",
      "Vocabulary building by theme",
      "Literature component and response writing",
    ],
  },
  Mathematics: {
    description:
      "Method before answer: set out every step, check it, and recognise which technique a question is asking for.",
    topics: [
      "Number sense, indices and standard form",
      "Algebraic expressions, expansion and factorisation",
      "Linear equations and simultaneous equations",
      "Quadratic equations, graphs and inequalities",
      "Ratio, rate, proportion and percentage",
      "Geometry: angles, polygons and circles",
      "Trigonometry and solutions of triangles",
      "Statistics: measures of centre and spread",
    ],
  },
  "Additional Mathematics": {
    description:
      "The step up from Mathematics: heavier algebra, calculus, and questions that combine several topics at once.",
    topics: [
      "Functions, composite and inverse functions",
      "Quadratic functions and the discriminant",
      "Simultaneous equations with a quadratic",
      "Indices, surds and logarithms",
      "Progressions: arithmetic and geometric",
      "Coordinate geometry and loci",
      "Differentiation and its applications",
      "Integration and area under a curve",
    ],
  },
  Science: {
    description:
      "Concepts first, then the experiments and definitions that carry marks. Every topic ends with structured-question practice.",
    topics: [
      "Scientific investigation and lab safety",
      "Matter, states and the particle model",
      "Cells, tissues and body systems",
      "Nutrition, respiration and transport in organisms",
      "Forces, motion and energy",
      "Electricity and simple circuits",
      "Writing up an experiment for full marks",
    ],
  },
  Physics: {
    description:
      "Building physical intuition alongside the formulae, so a question can be reasoned through when the formula is not obvious.",
    topics: [
      "Physical quantities, units and measurement",
      "Linear motion and graphs of motion",
      "Forces, momentum and equilibrium",
      "Work, energy, power and efficiency",
      "Pressure in solids, liquids and gases",
      "Heat, specific heat capacity and latent heat",
      "Light, reflection, refraction and lenses",
      "Electricity, circuits and electromagnetism",
    ],
  },
  Chemistry: {
    description:
      "From the structure of the atom to why a reaction goes the way it does, with the calculations practised until they are routine.",
    topics: [
      "Atomic structure and the periodic table",
      "Chemical formulae, equations and the mole",
      "Chemical bonding: ionic and covalent",
      "Acids, bases, salts and neutralisation",
      "Rate of reaction and factors affecting it",
      "Electrochemistry and electrolysis",
      "Redox reactions and reactivity series",
      "Carbon compounds and homologous series",
    ],
  },
  Biology: {
    description:
      "Systems and processes explained in order, with the diagrams and definitions the marking scheme expects.",
    topics: [
      "Cell structure, organisation and transport",
      "Enzymes and the chemicals of life",
      "Nutrition and the digestive system",
      "Respiration and the transport system",
      "Excretion, homeostasis and the nervous system",
      "Support, movement and locomotion",
      "Reproduction, growth and inheritance",
      "Ecology and the balance of nature",
    ],
  },
  Sejarah: {
    description:
      "Sebab, kesan dan kesinambungan — bukan hafalan tarikh sahaja, tetapi jawapan yang tersusun dengan bukti.",
    topics: [
      "Kemunculan tamadun awal manusia",
      "Kerajaan alam Melayu dan Kesultanan Melayu Melaka",
      "Kedatangan kuasa Barat ke Tanah Melayu",
      "Gerakan nasionalisme dan kesedaran kebangsaan",
      "Perjuangan ke arah kemerdekaan",
      "Pembentukan Malaysia dan cabarannya",
      "Teknik menjawab soalan esei dan sumber",
    ],
  },
  Geografi: {
    description:
      "Membaca peta, memahami proses fizikal, dan menghubungkan keduanya dengan kegiatan manusia.",
    topics: [
      "Kemahiran peta: rujukan grid, bearing dan skala",
      "Bentuk muka bumi dan proses pembentukannya",
      "Cuaca, iklim dan tumbuh-tumbuhan semula jadi",
      "Taburan dan pertumbuhan penduduk",
      "Petempatan dan pengangkutan",
      "Kegiatan ekonomi dan sumber",
      "Kesan kegiatan manusia terhadap alam sekitar",
    ],
  },
  Accounting: {
    description:
      "Double entry worked step by step until the ledgers balance without hesitation, then the statements built on top.",
    topics: [
      "The accounting equation and double entry",
      "Books of prime entry and the ledger",
      "Cash book, petty cash and bank reconciliation",
      "Trial balance and correcting errors",
      "Adjustments: accruals, prepayments, depreciation",
      "Trading, profit and loss accounts",
      "Balance sheet preparation and interpretation",
    ],
  },
  Economics: {
    description:
      "The reasoning behind prices, markets and policy, practised on the case studies the exam actually sets.",
    topics: [
      "Scarcity, choice and opportunity cost",
      "Demand, supply and market equilibrium",
      "Elasticity and its applications",
      "Production, costs and the firm",
      "Market structures and competition",
      "National income and economic growth",
      "Money, banking and government policy",
    ],
  },
};

export const MATERIALS: Record<Stream, { title: string; description: string }[]> = {
  MATHS: [
    { title: "Formula sheet — algebra and indices", description: "One page, safe to print for the exam." },
    { title: "Worked solutions: past-year paper 1", description: "Full working, not just the answers." },
    { title: "Common mistakes in quadratics", description: "The five errors that cost the most marks." },
  ],
  SCIENCE: [
    { title: "Lab safety rules", description: "Read before the first practical session." },
    { title: "Diagram pack — cells and circuits", description: "Printable, unlabelled versions for practice." },
    { title: "Definitions you must know by heart", description: "Marking schemes accept these wordings." },
  ],
  LANGUAGE: [
    { title: "Essay structure guide", description: "Introduction, body, conclusion — with a worked example." },
    { title: "Vocabulary list for continuous writing", description: "Grouped by theme." },
    { title: "Model answers: comprehension section B", description: "Two grade-A responses with examiner notes." },
  ],
  HUMANITIES: [
    { title: "Timeline poster — key dates", description: "Covers the whole syllabus on one sheet." },
    { title: "Blank maps for practice", description: "Label these until you can do it from memory." },
    { title: "How to answer source questions", description: "The four-step method, with an example." },
  ],
  COMMERCE: [
    { title: "Double-entry cheat sheet", description: "Debits and credits, one page." },
    { title: "Worked example: trial balance", description: "Every line explained." },
    { title: "Glossary of economics terms", description: "Exam-safe definitions." },
  ],
};

export const QUIZ_BANK: Record<Stream, { title: string; questions: QuizQuestion[] }> = {
  MATHS: {
    title: "Quadratic functions — quick check",
    questions: [
      { id: "q1", type: "SINGLE", prompt: "What is the discriminant of x² − 5x + 6?", options: ["1", "5", "25", "-1"], correctIndex: 0 },
      { id: "q2", type: "SINGLE", prompt: "A quadratic with a negative discriminant has…", options: ["two real roots", "one repeated root", "no real roots", "three roots"], correctIndex: 2 },
      { id: "q3", type: "NUMBER", prompt: "What is the x-coordinate of the vertex of y = (x − 3)² + 2?", correctValue: 3 },
    ],
  },
  SCIENCE: {
    title: "Forces and motion — quick check",
    questions: [
      { id: "q1", type: "SINGLE", prompt: "The SI unit of force is the…", options: ["joule", "newton", "watt", "pascal"], correctIndex: 1 },
      { id: "q2", type: "SINGLE", prompt: "Acceleration is the rate of change of…", options: ["distance", "velocity", "mass", "energy"], correctIndex: 1 },
      { id: "q3", type: "MULTISELECT", prompt: "Which of these are vector quantities?", options: ["speed", "mass", "displacement", "velocity"], correctIndices: [2, 3] },
    ],
  },
  LANGUAGE: {
    title: "Grammar and comprehension check",
    questions: [
      { id: "q1", type: "SINGLE", prompt: "Choose the correct form: She ___ to school every day.", options: ["go", "goes", "going", "gone"], correctIndex: 1 },
      { id: "q2", type: "TEXT", prompt: "A synonym for 'diligent' is…", correctAnswer: "hardworking", minLength: 2, maxLength: 40 },
      { id: "q3", type: "SINGLE", prompt: "Identify the adverb: He ran quickly to the shop.", options: ["ran", "quickly", "shop", "he"], correctIndex: 1 },
    ],
  },
  HUMANITIES: {
    title: "Sejarah — chapter check",
    questions: [
      { id: "q1", type: "SINGLE", prompt: "Malaysia achieved independence in…", options: ["1955", "1957", "1963", "1965"], correctIndex: 1 },
      { id: "q2", type: "SINGLE", prompt: "Malaysia was formed in…", options: ["1957", "1961", "1963", "1969"], correctIndex: 2 },
      { id: "q3", type: "TEXTAREA", prompt: "Briefly explain the significance of the Rukun Negara.", minLength: 20, maxLength: 500 },
    ],
  },
  COMMERCE: {
    title: "Accounting basics check",
    questions: [
      { id: "q1", type: "SINGLE", prompt: "Assets = Liabilities + …", options: ["Revenue", "Equity", "Expenses", "Drawings"], correctIndex: 1 },
      { id: "q2", type: "SINGLE", prompt: "A debit increases which account?", options: ["Revenue", "Liability", "Asset", "Equity"], correctIndex: 2 },
      { id: "q3", type: "SINGLE", prompt: "Which statement shows profit for a period?", options: ["Balance sheet", "Income statement", "Cash flow", "Trial balance"], correctIndex: 1 },
    ],
  },
};

export const TEST_NAMES = ["Monthly Test 1", "Monthly Test 2", "Mid-term Exam", "Trial Exam"];
