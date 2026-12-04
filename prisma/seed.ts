import { PrismaClient } from "@prisma/client";
import { encrypt } from "../src/lib/encryption";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Default admin user
  const adminPassword = await bcrypt.hash("admin123", 10);
  await prisma.user.upsert({
    where: { email: "admin@mindvault.app" },
    update: {},
    create: {
      email: "admin@mindvault.app",
      password: adminPassword,
      name: "Admin",
      role: "ADMIN",
    },
  });

  // Demo user
  const userPassword = await bcrypt.hash("user123", 10);
  await prisma.user.upsert({
    where: { email: "user@mindvault.app" },
    update: {},
    create: {
      email: "user@mindvault.app",
      password: userPassword,
      name: "Learner",
      role: "USER",
    },
  });

  // Helper: create category if not exists by name
  async function createCategory(name: string, color: string) {
    let cat = await prisma.category.findFirst({ where: { name } });
    if (!cat) {
      cat = await prisma.category.create({ data: { name, color } });
    }
    return cat;
  }

  // Categories
  const tech = await createCategory("Technology", "indigo");
  const design = await createCategory("Design", "purple");
  const business = await createCategory("Business", "emerald");
  const science = await createCategory("Science", "rose");

  // Helper: create lesson if not exists by title
  async function createLesson(data: {
    title: string;
    description?: string;
    categoryId: string;
    estimatedMinutes?: number;
    contents: Array<{ type: string; content: string; order: number }>;
  }) {
    let lesson = await prisma.lesson.findFirst({ where: { title: data.title } });
    if (!lesson) {
      lesson = await prisma.lesson.create({
        data: {
          title: data.title,
          description: data.description,
          categoryId: data.categoryId,
          estimatedMinutes: data.estimatedMinutes ?? 5,
          contents: {
            create: data.contents.map((c) => ({
              type: c.type,
              content: c.content,
              order: c.order,
            })),
          },
        },
      });
    }
    return lesson;
  }

  // Sample lessons
  const aiLesson = await createLesson({
    title: "What is Artificial Intelligence?",
    description: "A gentle introduction to AI and how it shapes our world.",
    categoryId: tech.id,
    estimatedMinutes: 4,
    contents: [
      {
        type: "text",
        content:
          "Artificial Intelligence (AI) is the ability of machines to perform tasks that typically require human intelligence — such as understanding language, recognizing images, making decisions, and learning from experience.",
        order: 1,
      },
      {
        type: "illustration",
        content: "A robot brain made of colorful puzzle pieces, each representing a different AI capability like vision, language, and reasoning.",
        order: 2,
      },
      {
        type: "text",
        content:
          "From voice assistants to recommendation engines, AI is already part of everyday life. The key idea: machines learn patterns from data, then apply those patterns to new situations.",
        order: 3,
      },
    ],
  });

  await createLesson({
    title: "Color Theory Basics",
    description: "How colors work together and why it matters in design.",
    categoryId: design.id,
    estimatedMinutes: 3,
    contents: [
      {
        type: "text",
        content:
          "Color theory is the art and science of using color. It explains how humans perceive color, how colors mix, and which combinations create harmony or contrast.",
        order: 1,
      },
      {
        type: "illustration",
        content: "A classic color wheel showing primary (red, blue, yellow), secondary, and tertiary colors arranged in a circle.",
        order: 2,
      },
      {
        type: "text",
        content:
          "Complementary colors sit opposite each other on the wheel and create maximum contrast. Analogous colors sit side by side and feel harmonious and calm.",
        order: 3,
      },
    ],
  });

  await createLesson({
    title: "Compound Interest in 3 Minutes",
    description: "Why starting early is the secret to growing wealth.",
    categoryId: business.id,
    estimatedMinutes: 3,
    contents: [
      {
        type: "text",
        content:
          "Compound interest is interest earned on both your original money and the interest it has already earned. It's often called the eighth wonder of the world.",
        order: 1,
      },
      {
        type: "illustration",
        content: "A snowball rolling down a hill, growing larger as it picks up more snow — representing how small investments grow over time.",
        order: 2,
      },
      {
        type: "text",
        content:
          "The earlier you start, the more time your money has to compound. Small, consistent contributions beat large, late ones.",
        order: 3,
      },
    ],
  });

  await createLesson({
    title: "Photosynthesis Simplified",
    description: "How plants turn sunlight into food.",
    categoryId: science.id,
    estimatedMinutes: 3,
    contents: [
      {
        type: "text",
        content:
          "Photosynthesis is the process plants use to convert light energy, water, and carbon dioxide into glucose (food) and oxygen.",
        order: 1,
      },
      {
        type: "illustration",
        content: "A leaf absorbing sunlight, taking in CO2, and releasing oxygen — with arrows showing the flow of energy.",
        order: 2,
      },
      {
        type: "text",
        content:
          "Without photosynthesis, most life on Earth wouldn't exist. It's the foundation of the food chain and the source of our atmosphere's oxygen.",
        order: 3,
      },
    ],
  });

  // Add a quiz to the AI lesson
  await prisma.lessonContent.create({
    data: {
      lessonId: aiLesson.id,
      type: "quiz",
      content: JSON.stringify({
        question: "What is the main idea behind Artificial Intelligence?",
        options: [
          "Machines that can think and learn like humans",
          "Robots that look exactly like people",
          "Computers that are faster than humans",
          "Software that never crashes",
        ],
        correctAnswer: 0,
      }),
      order: 4,
    },
  });

  console.log("Seed complete:");
  console.log("  Admin: admin@mindvault.app / admin123");
  console.log("  User:  user@mindvault.app / user123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
