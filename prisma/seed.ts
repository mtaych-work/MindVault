import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type LessonSeed = {
  title: string;
  slug?: string;
  description?: string;
  categoryId: string;
  estimatedMinutes?: number;
  contents: Array<{ type: string; content: string; order: number }>;
  quiz?: { question: string; options: string[]; correctAnswer: number };
};

type CategorySeed = {
  name: string;
  slug: string;
  color: string;
  lessons: Array<Omit<LessonSeed, "categoryId">>;
};

// Helper: create category if not exists by name
async function createCategory(data: { name: string; slug: string; color: string }) {
  let cat = await prisma.category.findFirst({ where: { name: data.name } });
  if (!cat) {
    cat = await prisma.category.create({ data });
  }
  return cat;
}

// Helper: create lesson if not exists by title
async function createLesson(data: LessonSeed) {
  let lesson = await prisma.lesson.findFirst({ where: { title: data.title } });
  if (!lesson) {
    lesson = await prisma.lesson.create({
      data: {
        title: data.title,
        slug: data.slug ?? "",
        description: data.description,
        categoryId: data.categoryId,
        estimatedMinutes: data.estimatedMinutes ?? 5,
        isPublished: true,
        contents: {
          create: data.contents.map((c) => ({
            type: c.type,
            content: c.content,
            order: c.order,
          })),
        },
      },
    });
    if (data.quiz) {
      await prisma.lessonContent.create({
        data: {
          lessonId: lesson.id,
          type: "quiz",
          content: JSON.stringify({
            question: data.quiz.question,
            options: data.quiz.options,
            correctAnswer: data.quiz.correctAnswer,
          }),
          order: data.contents.length + 1,
        },
      });
    }
  }
  return lesson;
}

const newCategories: CategorySeed[] = [
  {
    name: "Personal Finance",
    slug: "personal-finance",
    color: "teal",
    lessons: [
      {
        title: "The 50/30/20 Budget Rule",
        slug: "50-30-20-budget-rule",
        description: "A simple way to split your take-home pay without tracking every cent.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "The 50/30/20 rule divides your after-tax income into three buckets: 50% for needs (rent, groceries, utilities), 30% for wants (dining out, subscriptions, hobbies), and 20% for savings and debt repayment.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A pie chart split into three slices labeled Needs (50%), Wants (30%), and Savings (20%).",
            order: 2,
          },
          {
            type: "text",
            content:
              "If your needs take up more than 50%, that's a signal to look at housing or transport costs. The rule is a starting point, so adjust the split to fit your situation.",
            order: 3,
          },
        ],
        quiz: {
          question: "In the 50/30/20 rule, what share of income goes to savings and debt repayment?",
          options: ["50%", "30%", "20%", "10%"],
          correctAnswer: 2,
        },
      },
      {
        title: "Build an Emergency Fund First",
        slug: "build-an-emergency-fund",
        description: "Why a cash cushion comes before investing, and how big it should be.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "An emergency fund is cash set aside for unexpected costs like a car repair, medical bill, or job loss. A common target is three to six months of essential expenses.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A sturdy piggy bank with a safety net underneath, catching falling coins from unexpected bills.",
            order: 2,
          },
          {
            type: "text",
            content:
              "Keep the fund in a separate, easy-to-access savings account. Without it, one surprise expense can push you onto high-interest credit cards.",
            order: 3,
          },
        ],
        quiz: {
          question: "What is the main purpose of an emergency fund?",
          options: [
            "To buy luxury items",
            "To cover unexpected costs without going into debt",
            "To earn high investment returns",
            "To pay for planned vacations",
          ],
          correctAnswer: 1,
        },
      },
    ],
  },
  {
    name: "Productivity",
    slug: "productivity",
    color: "amber",
    lessons: [
      {
        title: "The Two-Minute Rule",
        slug: "the-two-minute-rule",
        description: "A quick filter that clears small tasks before they pile up.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "The two-minute rule says: if a task takes less than two minutes, do it right now instead of scheduling or postponing it. Replying to a short message or filing a receipt are good examples.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A stopwatch showing 2:00 next to a checklist with small tasks being ticked off.",
            order: 2,
          },
          {
            type: "text",
            content:
              "The rule works because small tasks create mental clutter. Clearing them immediately frees your attention for the bigger work that matters.",
            order: 3,
          },
        ],
        quiz: {
          question: "According to the two-minute rule, when should you do a task that takes under two minutes?",
          options: [
            "Schedule it for next week",
            "Delegate it to someone else",
            "Do it right away",
            "Add it to a long-term project list",
          ],
          correctAnswer: 2,
        },
      },
      {
        title: "Time Blocking Your Day",
        slug: "time-blocking-your-day",
        description: "Assign each part of your day a purpose so work gets done on purpose.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Time blocking means dividing your calendar into blocks, each dedicated to one type of work, such as deep focus, email, meetings, or rest. You decide what you'll work on before the day starts.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A daily calendar grid with colored blocks labeled Deep Work, Email, Meetings, and Break.",
            order: 2,
          },
          {
            type: "text",
            content:
              "Protect your most important work in the first blocks of the day, when your energy is highest. Leave some open space, because plans always run a little over.",
            order: 3,
          },
        ],
      },
    ],
  },
  {
    name: "Wealth Management",
    slug: "wealth-management",
    color: "sky",
    lessons: [
      {
        title: "Diversification: Don't Put All Your Eggs in One Basket",
        slug: "diversification-basics",
        description: "How spreading investments across assets reduces the impact of any single loss.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Diversification means spreading your investments across different assets, such as stocks, bonds, and cash, and across different industries and countries. Losses in one area can be offset by gains or stability in another.",
            order: 1,
          },
          {
            type: "illustration",
            content: "Several eggs in different colored baskets, with one basket tipping over while the others stay upright.",
            order: 2,
          },
          {
            type: "text",
            content:
              "Diversification doesn't guarantee a profit or prevent all losses. It helps manage risk, so a single bad investment has less power to derail your whole portfolio.",
            order: 3,
          },
        ],
        quiz: {
          question: "What is the main benefit of diversification?",
          options: [
            "It guarantees higher returns",
            "It removes all investment risk",
            "It reduces the impact of any single investment loss",
            "It eliminates the need for savings",
          ],
          correctAnswer: 2,
        },
      },
      {
        title: "Understanding Index Funds",
        slug: "understanding-index-funds",
        description: "What index funds are and why many investors use them as a low-cost default.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "An index fund is a fund that holds many stocks or bonds to match a market index, such as the S&P 500. Instead of picking winners, it simply tracks the whole market.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A basket containing many small company logos, all moving together up a rising line graph.",
            order: 2,
          },
          {
            type: "text",
            content:
              "Index funds usually have low fees, which leaves more of your returns invested. Over long periods, lower costs can make a meaningful difference to your final balance.",
            order: 3,
          },
        ],
      },
    ],
  },
  {
    name: "Life Hacks",
    slug: "life-hacks",
    color: "fuchsia",
    lessons: [
      {
        title: "The 5-Second Rule for Starting",
        slug: "the-five-second-rule",
        description: "A countdown trick that helps you act before your brain talks you out of it.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "The 5-second rule, popularized by Mel Robbins, asks you to count backward from five and then move. The countdown interrupts hesitation before it turns into an excuse.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A countdown timer from 5 to 1 above a person stepping off a diving board.",
            order: 2,
          },
          {
            type: "text",
            content:
              "Use it for any action you keep putting off, like getting out of bed, starting a workout, or making a difficult call. The goal is to act before doubt has time to build.",
            order: 3,
          },
        ],
        quiz: {
          question: "What is the purpose of counting backward in the 5-second rule?",
          options: [
            "To calculate how much time you have left",
            "To interrupt hesitation and act quickly",
            "To fall asleep faster",
            "To track your daily habits",
          ],
          correctAnswer: 1,
        },
      },
      {
        title: "If-Then Plans for Better Habits",
        slug: "if-then-plans",
        description: "Turn good intentions into automatic actions with simple if-then statements.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "An if-then plan, also called an implementation intention, links a specific situation to a specific action: 'If it is 7 a.m., then I will drink a glass of water.' Research by Peter Gollwitzer shows these plans significantly improve follow-through.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A flowchart with an 'If' box connected by an arrow to a 'Then' box, with a checkmark at the end.",
            order: 2,
          },
          {
            type: "text",
            content:
              "Be specific about the trigger and the action. Vague goals like 'exercise more' are hard to act on, while 'If I finish my morning coffee, then I will do ten push-ups' is easy to start.",
            order: 3,
          },
        ],
      },
    ],
  },
];

async function main() {
  // Existing demo categories and lessons
  const tech = await createCategory({ name: "Technology", slug: "technology", color: "indigo" });
  const design = await createCategory({ name: "Design", slug: "design", color: "purple" });
  const business = await createCategory({ name: "Business", slug: "business", color: "emerald" });
  const science = await createCategory({ name: "Science", slug: "science", color: "rose" });

  // Sample lessons
  await createLesson({
    title: "What is Artificial Intelligence?",
    description: "A gentle introduction to AI and how it shapes our world.",
    categoryId: tech.id,
    estimatedMinutes: 4,
    quiz: {
      question: "What is the main idea behind Artificial Intelligence?",
      options: [
        "Machines that can think and learn like humans",
        "Robots that look exactly like people",
        "Computers that are faster than humans",
        "Software that never crashes",
      ],
      correctAnswer: 0,
    },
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

  // Content added in this seed: new categories with two lessons each
  for (const cat of newCategories) {
    const category = await createCategory({ name: cat.name, slug: cat.slug, color: cat.color });
    for (const lesson of cat.lessons) {
      await createLesson({ ...lesson, categoryId: category.id });
    }
  }

  console.log("Seed complete: categories and lessons added (existing records are skipped).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
