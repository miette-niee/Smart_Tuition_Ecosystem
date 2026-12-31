import { AiAgentRole, Prisma, PrismaClient, ProgrammeCategory, Role } from "@prisma/client";
import { AI_CAPABILITY_CODES } from "../src/services/ai/capabilities";
import { IT_PROGRAMME_CURRICULUM, type LevelSeed } from "./content/it-programme-curriculum";
import { IT_PROGRAMME_QUIZZES, type AssessmentSeed } from "./content/it-programme-quizzes";
import { DRIVING_PROGRAMME_CURRICULUM } from "./content/driving-programme-curriculum";
import { DRIVING_PROGRAMME_QUIZZES } from "./content/driving-programme-quizzes";
import { existsSync } from "node:fs";
import path from "node:path";
import { branchDirectUrl, databaseLabel, resolveBranch } from "../scripts/lib/branchDatabase";

let prisma: PrismaClient;

async function connect() {
  const slugIndex = process.argv.indexOf("--branch");
  const slug = slugIndex === -1 ? undefined : process.argv[slugIndex + 1];
  const branch = await resolveBranch(slug).catch(() => null);

  if (!branch) {
    prisma = new PrismaClient();
    console.log("Seeding into DATABASE_URL — no branch found in the control plane.");
    return;
  }

  const url = await branchDirectUrl(branch);
  prisma = new PrismaClient({ datasources: { db: { url } } });
  console.log(`Seeding into branch "${branch.slug}" (${databaseLabel(url)}).`);
}

function missingImages(assessments: AssessmentSeed[]): string[] {
  const absent: string[] = [];
  for (const spec of assessments) {
    for (const question of spec.questions) {
      const imageUrl = (question as { imageUrl?: string }).imageUrl;
      if (!imageUrl) continue;
      if (!existsSync(path.join(process.cwd(), "public", imageUrl))) absent.push(imageUrl);
    }
  }
  return absent;
}

async function seedAssessments(programmeId: string, assessments: AssessmentSeed[]) {
  for (const spec of assessments) {
    const lesson = await prisma.programmeLesson.findFirst({
      where: { title: spec.lessonTitle, module: { level: { programmeId } } },
    });
    if (!lesson) {
      console.warn(`  ! skipping quiz "${spec.title}" — no lesson titled "${spec.lessonTitle}" found`);
      continue;
    }

    const existing = await prisma.programmeAssessment.findFirst({
      where: { lessonId: lesson.id, title: spec.title },
    });
    const data = {
      instructions: spec.instructions,
      questions: spec.questions as unknown as Prisma.InputJsonValue,
      maxScore: spec.questions.length,
      randomizeOrder: spec.randomizeOrder ?? false,
      status: "PUBLISHED" as const,
    };
    if (existing) {
      await prisma.programmeAssessment.update({ where: { id: existing.id }, data });
    } else {
      await prisma.programmeAssessment.create({
        data: { lessonId: lesson.id, title: spec.title, ...data },
      });
    }
  }
}

async function seedCurriculum(programmeId: string, levels: LevelSeed[]) {
  for (const [levelIndex, levelSeed] of levels.entries()) {
    const existingLevel = await prisma.programmeLevel.findFirst({ where: { programmeId, name: levelSeed.name } });
    const level = existingLevel
      ? await prisma.programmeLevel.update({
          where: { id: existingLevel.id },
          data: { description: levelSeed.description, sortOrder: levelIndex },
        })
      : await prisma.programmeLevel.create({
          data: {
            programmeId,
            name: levelSeed.name,
            description: levelSeed.description,
            sortOrder: levelIndex,
            status: "PUBLISHED",
          },
        });

    for (const [moduleIndex, moduleSeed] of levelSeed.modules.entries()) {
      const existingModule = await prisma.programmeModule.findFirst({
        where: { levelId: level.id, name: moduleSeed.name },
      });
      const programmeModule = existingModule
        ? await prisma.programmeModule.update({
            where: { id: existingModule.id },
            data: { description: moduleSeed.description, sortOrder: moduleIndex },
          })
        : await prisma.programmeModule.create({
            data: {
              levelId: level.id,
              name: moduleSeed.name,
              description: moduleSeed.description,
              sortOrder: moduleIndex,
              status: "PUBLISHED",
            },
          });

      for (const [lessonIndex, lessonSeed] of moduleSeed.lessons.entries()) {
        const existingLesson = await prisma.programmeLesson.findFirst({
          where: { moduleId: programmeModule.id, title: lessonSeed.title },
        });
        if (existingLesson) {
          await prisma.programmeLesson.update({
            where: { id: existingLesson.id },
            data: {
              body: lessonSeed.body,
              images: (lessonSeed.images ?? []) as unknown as Prisma.InputJsonValue,
            },
          });
        } else {
          await prisma.programmeLesson.create({
            data: {
              moduleId: programmeModule.id,
              title: lessonSeed.title,
              body: lessonSeed.body,
              images: (lessonSeed.images ?? []) as unknown as Prisma.InputJsonValue,
              sortOrder: lessonIndex,
              status: "PUBLISHED",
            },
          });
        }
      }
    }
  }
}

async function seedAiCapabilities() {
  const specs: { code: string; label: string; agentRole: AiAgentRole; roles: Role[] }[] = [
    { code: "STUDENT_USE_LEARNING_AI", label: "General learning help", agentRole: "STUDENT_AI", roles: [Role.STUDENT] },
    { code: "STUDENT_USE_CAREER_EXPLORATION", label: "Career & university exploration", agentRole: "STUDENT_AI", roles: [Role.STUDENT] },
    { code: "STUDENT_USE_DRIVING_EDUCATION", label: "Driving theory education", agentRole: "STUDENT_AI", roles: [Role.STUDENT] },
    { code: "STUDENT_USE_IT_LEARNING", label: "IT & programming learning", agentRole: "STUDENT_AI", roles: [Role.STUDENT] },
    { code: "TUTOR_CREATE_QUIZ", label: "Draft a quiz", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "TUTOR_CREATE_LIVE_QUIZ", label: "Draft a live quiz", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "TUTOR_GRADE_HOMEWORK", label: "Review homework submissions", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "TUTOR_USE_AI_MARKING", label: "AI marking recommendation", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "TUTOR_CREATE_IT_CONTENT", label: "Author IT programme content", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "TUTOR_REVIEW_IT_PROJECT", label: "Review an IT/Multimedia project", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "TUTOR_CREATE_CAREER_ACTIVITY", label: "Author a career exploration activity", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "TUTOR_CREATE_DRIVING_CONTENT", label: "Author driving-theory content", agentRole: "TUTOR_AI", roles: [Role.TUTOR] },
    { code: "ADMIN_MANAGE_PROGRAMMES", label: "Manage programmes centre-wide", agentRole: "ADMIN_AI", roles: [Role.ADMIN, Role.SYSTEM_ADMIN] },
    { code: "ADMIN_MANAGE_IT_COURSES", label: "Manage IT courses", agentRole: "ADMIN_AI", roles: [Role.ADMIN, Role.SYSTEM_ADMIN] },
    { code: "ADMIN_MANAGE_MULTIMEDIA_COURSES", label: "Manage Multimedia courses", agentRole: "ADMIN_AI", roles: [Role.ADMIN, Role.SYSTEM_ADMIN] },
    { code: "ADMIN_MANAGE_CAREER_CATALOGUE", label: "Manage the career/university catalogue", agentRole: "ADMIN_AI", roles: [Role.ADMIN, Role.SYSTEM_ADMIN] },
    { code: "ADMIN_MANAGE_DRIVING_PROGRAMME", label: "Manage the driving programme", agentRole: "ADMIN_AI", roles: [Role.ADMIN, Role.SYSTEM_ADMIN] },
    { code: "ADMIN_VIEW_PROGRAMME_ANALYTICS", label: "View programme analytics", agentRole: "ADMIN_AI", roles: [Role.ADMIN, Role.SYSTEM_ADMIN] },
    { code: "ADMIN_USE_OPERATIONS_AI", label: "Front-desk operations Q&A", agentRole: "ADMIN_AI", roles: [Role.ADMIN, Role.SYSTEM_ADMIN] },
  ];
  if (specs.length !== AI_CAPABILITY_CODES.length) {
    throw new Error("ai-capabilities seed list drifted from AI_CAPABILITY_CODES — keep them in lockstep.");
  }

  for (const spec of specs) {
    const capability = await prisma.aiCapability.upsert({
      where: { code: spec.code },
      create: { code: spec.code, label: spec.label, agentRole: spec.agentRole },
      update: { label: spec.label, agentRole: spec.agentRole },
    });
    for (const role of spec.roles) {
      await prisma.aiRoleGrant.upsert({
        where: { role_capabilityId: { role, capabilityId: capability.id } },
        create: { role, capabilityId: capability.id },
        update: {},
      });
    }
  }
  console.log(`  ${specs.length} AI capabilities, granted to their default roles`);
}

async function seedInterestQuestions() {
  const dimensions = [
    ["TECHNOLOGY", "I enjoy figuring out how apps or gadgets work"],
    ["MATHEMATICS", "I like solving number puzzles or equations"],
    ["SCIENCE", "I'm curious about why things happen in nature"],
    ["CREATIVITY", "I enjoy coming up with original ideas"],
    ["DESIGN", "I notice when something looks well laid-out"],
    ["BUSINESS", "I like thinking about how a shop or company runs"],
    ["FINANCE", "I'm interested in how money and budgets work"],
    ["COMMUNICATION", "I enjoy explaining things to other people"],
    ["PEOPLE", "I like helping classmates who are stuck"],
    ["SPORTS", "I enjoy tracking performance in a sport I follow"],
    ["HANDS_ON_WORK", "I like building or fixing physical things"],
    ["PROBLEM_SOLVING", "I enjoy untangling a tricky problem"],
    ["WRITING", "I like putting my thoughts into a well-written piece"],
    ["RESEARCH", "I enjoy digging into a topic to learn more"],
    ["LEADERSHIP", "I like organising a group to get something done"],
  ] as const;

  for (const [dimension, prompt] of dimensions) {
    const existing = await prisma.interestQuestion.findFirst({ where: { dimension, prompt } });
    if (!existing) await prisma.interestQuestion.create({ data: { dimension, prompt } });
  }
  console.log(`  ${dimensions.length} interest-explorer questions across ${dimensions.length} dimensions`);
}

async function seedCareerCatalogue() {
  const fields = [
    { code: "COMPUTER_SCIENCE", label: "Computer Science" },
    { code: "INFORMATION_TECHNOLOGY", label: "Information Technology" },
    { code: "SOFTWARE_ENGINEERING", label: "Software Engineering" },
    { code: "MULTIMEDIA", label: "Multimedia" },
    { code: "DESIGN", label: "Design" },
    { code: "BUSINESS", label: "Business" },
    { code: "FINANCE", label: "Finance" },
    { code: "ACCOUNTING", label: "Accounting" },
    { code: "SPORTS_SCIENCE", label: "Sports Science" },
    { code: "ENGINEERING", label: "Engineering" },
  ];
  const created: Record<string, string> = {};
  for (const [i, field] of fields.entries()) {
    const row = await prisma.careerField.upsert({
      where: { code: field.code },
      create: { ...field, sortOrder: i },
      update: { label: field.label },
    });
    created[field.code] = row.id;
  }

  const csId = created["COMPUTER_SCIENCE"];
  const existing = await prisma.universityProgramme.findFirst({
    where: { careerFieldId: csId, courseName: "Diploma in Computer Science" },
  });
  if (!existing) {
    await prisma.universityProgramme.create({
      data: {
        careerFieldId: csId,
        courseName: "Diploma in Computer Science",
        description:
          "A foundation diploma covering programming, data structures, networks and databases, usually 2-3 years, often used as a pathway into a degree.",
        whatYouLearn: "Programming fundamentals, web development, databases, basic networking and systems concepts.",
        commonSubjects: ["Programming", "Discrete Mathematics", "Database Systems", "Networking Basics"],
        skillsDeveloped: ["Problem solving", "Logical thinking", "Programming", "Teamwork on projects"],
        possibleCareerAreas: ["Junior developer", "IT support", "QA tester", "Further study into a CS degree"],
        usefulSchoolSubjects: ["Additional Mathematics", "ICT"],
        entryRequirements: "Varies by institution — typically a pass in core SPM subjects including Mathematics.",
        studyDuration: "2-3 years",
        providerInformation: "Offered by most local polytechnics and private colleges.",
        source: "Illustrative example — verify against a real institution's published entry requirements.",
        sourceType: "SEED_PLACEHOLDER",
        lastVerified: new Date(),
        status: "PUBLISHED",
      },
    });
  }
  console.log(`  ${fields.length} career fields, 1 sample university programme`);
}

async function seedSampleProgrammes() {
  const specs: { category: ProgrammeCategory; name: string; description: string }[] = [
    {
      category: "IT",
      name: "IT & Programming",
      description: "From digital foundations through HTML/CSS/JavaScript, programming fundamentals, databases, to a full mini project.",
    },
    {
      category: "MULTIMEDIA",
      name: "Multimedia & Digital Creative",
      description: "Design foundations, graphic design, photography, video, animation and UI/UX, ending in a portfolio.",
    },
    {
      category: "UNIVERSITY_CAREER",
      name: "University & Career Exploration Orientation",
      description: "A short orientation module before students use the Interest Explorer and course catalogue directly.",
    },
    {
      category: "DRIVING",
      name: "KPP Driving Theory Test",
      description: "Structured road-safety theory and hazard awareness — education, not a substitute for a licensed instructor.",
    },
  ];

  for (const spec of specs) {
    const existing = await prisma.programme.findFirst({ where: { category: spec.category } });
    const programme = existing
      ? await prisma.programme.update({
          where: { id: existing.id },
          data: { name: spec.name, description: spec.description },
        })
      : await prisma.programme.create({
          data: { ...spec, status: "PUBLISHED", effectiveDate: new Date() },
        });

    if (spec.category === "IT") {
      await prisma.programmeLevel.deleteMany({
        where: { programmeId: programme.id, name: "Level 1 — Foundations" },
      });
      await seedCurriculum(programme.id, IT_PROGRAMME_CURRICULUM);
      await seedAssessments(programme.id, IT_PROGRAMME_QUIZZES);
      continue;
    }

    if (spec.category === "DRIVING") {
      const currentLevelNames = DRIVING_PROGRAMME_CURRICULUM.map((level) => level.name);
      const removedLevels = { programmeId: programme.id, name: { notIn: currentLevelNames } };
      await prisma.programmeProgress.deleteMany({
        where: { lesson: { module: { level: removedLevels } } },
      });
      await prisma.programmeLevel.deleteMany({ where: removedLevels });
      await seedCurriculum(programme.id, DRIVING_PROGRAMME_CURRICULUM);
      const absent = missingImages(DRIVING_PROGRAMME_QUIZZES);
      if (absent.length > 0) {
        console.warn(
          `  ! skipping the Colour Blind Test quiz — ${absent.length} plate image(s) are not in public/blind-test/. ` +
            `Add them and re-run this seed. First missing: ${absent[0]}`,
        );
      } else {
        await seedAssessments(programme.id, DRIVING_PROGRAMME_QUIZZES);
      }
      await prisma.programmeAssessment.deleteMany({
        where: {
          lesson: { module: { level: { programmeId: programme.id } } },
          title: { notIn: DRIVING_PROGRAMME_QUIZZES.map((quiz) => quiz.title) },
        },
      });
      continue;
    }

    const levelExists = await prisma.programmeLevel.findFirst({ where: { programmeId: programme.id } });
    if (!levelExists) {
      const level = await prisma.programmeLevel.create({
        data: { programmeId: programme.id, name: "Level 1 — Foundations", sortOrder: 0, status: "PUBLISHED" },
      });
      const programmeModule = await prisma.programmeModule.create({
        data: { levelId: level.id, name: "Module 1 — Getting Started", sortOrder: 0, status: "PUBLISHED" },
      });
      await prisma.programmeLesson.create({
        data: {
          moduleId: programmeModule.id,
          title: "Welcome & Orientation",
          body: `Welcome to ${spec.name}. This lesson introduces what the programme covers and how progress is tracked.`,
          sortOrder: 0,
          status: "PUBLISHED",
        },
      });
    }
  }
  console.log(
    `  ${specs.length} sample programmes: IT & Programming has a full ${IT_PROGRAMME_CURRICULUM.length}-level beginner curriculum, Driving has a Colour Blind Test quiz, the other 2 verticals have one placeholder lesson each`,
  );
}

async function main() {
  await connect();
  console.log("Seeding learning-programme + AI-governance domain…");
  await seedAiCapabilities();
  await seedInterestQuestions();
  await seedCareerCatalogue();
  await seedSampleProgrammes();
  console.log("Done.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma?.$disconnect();
  });
