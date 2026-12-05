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

// Additional lessons for every category. Categories are matched by name, so these attach to existing ones.
const additionalCategories: CategorySeed[] = [
  {
    name: "Technology",
    slug: "technology",
    color: "indigo",
    lessons: [
      {
        title: "How the Internet Works",
        slug: "how-the-internet-works",
        description: "From a click in your browser to a web page appearing on screen.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "When you visit a website, your device sends a request across networks to a server. Routers pass the request along, using addresses like IP addresses and names resolved by DNS, and the server sends back the page data.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A laptop sending a packet through a chain of routers to a server, with the response returning along the same path.",
            order: 2,
          },
        ],
        quiz: {
          question: "What does DNS do when you visit a website by name?",
          options: ["Encrypts your traffic", "Translates the name into an IP address", "Stores your passwords", "Speeds up your display"],
          correctAnswer: 1,
        },
      },
      {
        title: "What Is Cloud Computing?",
        slug: "what-is-cloud-computing",
        description: "Renting computing power over the internet instead of owning servers.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Cloud computing means using someone else's servers, storage, and software over the internet. You pay for what you use and can scale up or down without buying hardware.",
            order: 1,
          },
          {
            type: "text",
            content: "Common models are IaaS (raw infrastructure), PaaS (a platform for building apps), and SaaS (finished software you log into).",
            order: 2,
          },
        ],
      },
      {
        title: "Version Control with Git",
        slug: "version-control-with-git",
        description: "Track changes to files so you can review history and undo mistakes.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Git records snapshots of your project called commits. Each commit has a message, so you can see what changed and why, and return to any earlier state.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A timeline of commits drawn as dots on a line, with a branch splitting off and merging back.",
            order: 2,
          },
        ],
        quiz: {
          question: "What is a commit in Git?",
          options: ["A backup of your entire computer", "A saved snapshot of changes with a message", "A request to another developer", "A type of password"],
          correctAnswer: 1,
        },
      },
      {
        title: "Passwords and Two-Factor Authentication",
        slug: "passwords-and-two-factor-auth",
        description: "Simple habits that block most account takeovers.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Use a long, unique password for every account, and store them in a password manager. Two-factor authentication adds a second proof of identity, such as a code from an app, so a stolen password alone is not enough.",
            order: 1,
          },
        ],
      },
      {
        title: "What Is an API?",
        slug: "what-is-an-api",
        description: "The contract that lets one piece of software talk to another.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "An API, or application programming interface, defines how software asks for data or actions. A weather app might call a weather service's API to get today's forecast without knowing how that service works internally.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A waiter carrying an order between a customer (app) and a kitchen (server).",
            order: 2,
          },
        ],
        quiz: {
          question: "What is the main role of an API?",
          options: ["To design the user interface", "To define how software components communicate", "To store large files", "To replace databases"],
          correctAnswer: 1,
        },
      },
    ],
  },
  {
    name: "Design",
    slug: "design",
    color: "purple",
    lessons: [
      {
        title: "Choosing Readable Typography",
        slug: "choosing-readable-typography",
        description: "Pick fonts and sizes that people can read comfortably.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Body text should be large enough to read easily, with comfortable line spacing around 1.5 times the font size. Limit yourself to one or two typefaces to keep pages calm and consistent.",
            order: 1,
          },
        ],
      },
      {
        title: "The Principle of Contrast",
        slug: "the-principle-of-contrast",
        description: "Use differences in size, color, and weight to guide attention.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Contrast makes elements stand out. A bold headline over light body text tells the eye where to start. Too little contrast blends everything together; too much can feel chaotic.",
            order: 1,
          },
          {
            type: "illustration",
            content: "Two versions of the same poster: one with uniform text, one with a large bold title and muted supporting text.",
            order: 2,
          },
        ],
      },
      {
        title: "White Space in Layouts",
        slug: "white-space-in-layouts",
        description: "Why empty space is a design tool, not wasted room.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "White space, the empty area around content, separates ideas and gives the eye room to rest. Generous spacing often makes a design feel more premium and easier to scan.",
            order: 1,
          },
        ],
        quiz: {
          question: "What is the main benefit of white space in a layout?",
          options: ["It hides unused features", "It separates ideas and improves readability", "It makes pages load faster", "It reduces the number of colors needed"],
          correctAnswer: 1,
        },
      },
      {
        title: "Visual Hierarchy",
        slug: "visual-hierarchy",
        description: "Arrange elements so people see the most important things first.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Visual hierarchy orders information by importance. Size, position, color, and spacing signal what matters most. A clear hierarchy lets someone understand a page in a few seconds.",
            order: 1,
          },
        ],
      },
      {
        title: "Designing for Accessibility",
        slug: "designing-for-accessibility",
        description: "Small choices that let more people use your designs.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Accessible design includes sufficient color contrast, meaningful labels for form fields, and not relying on color alone to convey meaning. Test with the keyboard and a screen reader when you can.",
            order: 1,
          },
        ],
        quiz: {
          question: "Which practice improves accessibility for people with color vision differences?",
          options: ["Using color alone to show errors", "Adding text or icons alongside color", "Using low-contrast grey text", "Removing all labels"],
          correctAnswer: 1,
        },
      },
      {
        title: "Grids and Alignment",
        slug: "grids-and-alignment",
        description: "A hidden structure that makes layouts feel orderly.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "A grid divides a page into columns and rows. Aligning elements to the same edges creates order and makes related items look connected.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A page with faint column guides, and cards snapped to the same left and top edges.",
            order: 2,
          },
        ],
      },
    ],
  },
  {
    name: "Business",
    slug: "business",
    color: "emerald",
    lessons: [
      {
        title: "Product-Market Fit",
        slug: "product-market-fit",
        description: "The point where customers clearly want what you make.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Product-market fit means a product solves a real problem for a defined group of customers who would be disappointed without it. Signs include steady referrals, retention, and people paying without much persuasion.",
            order: 1,
          },
        ],
      },
      {
        title: "Understanding Cash Flow",
        slug: "understanding-cash-flow",
        description: "Why a profitable business can still run out of money.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Cash flow is the movement of money into and out of a business. Profit is on paper; cash is what pays the bills. Timing matters: late customer payments can leave a profitable company short of cash.",
            order: 1,
          },
        ],
        quiz: {
          question: "Why can a profitable business still face cash shortages?",
          options: ["Profit is always in cash", "Customers may pay late, so money arrives after bills are due", "Taxes never apply to profit", "Cash is only needed for startups"],
          correctAnswer: 1,
        },
      },
      {
        title: "The Value Proposition",
        slug: "the-value-proposition",
        description: "Explain clearly why customers should choose you.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "A value proposition states the specific benefit you deliver, to whom, and why it beats alternatives. Focus on outcomes customers care about, not just features.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A simple diagram linking a customer's pain point to the product's benefit, with competitors shown as weaker bridges.",
            order: 2,
          },
        ],
      },
      {
        title: "SWOT Analysis",
        slug: "swot-analysis",
        description: "A quick framework to size up your business position.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "SWOT stands for Strengths, Weaknesses, Opportunities, and Threats. Strengths and weaknesses are internal; opportunities and threats are external. Use it to decide where to focus.",
            order: 1,
          },
        ],
        quiz: {
          question: "In a SWOT analysis, which category is external?",
          options: ["Strengths", "Weaknesses", "Opportunities", "Skills"],
          correctAnswer: 2,
        },
      },
      {
        title: "Pricing Strategies Basics",
        slug: "pricing-strategies-basics",
        description: "Common ways to set prices and what each signals.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Cost-plus pricing adds a margin to your costs. Value-based pricing sets prices by the value customers receive. Competitive pricing matches the market. Value-based pricing often earns the most when your benefit is clear.",
            order: 1,
          },
        ],
      },
    ],
  },
  {
    name: "Science",
    slug: "science",
    color: "rose",
    lessons: [
      {
        title: "The Scientific Method",
        slug: "the-scientific-method",
        description: "A repeatable way to test ideas against evidence.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "The scientific method starts with an observation and a question, turns it into a testable hypothesis, runs an experiment, and draws conclusions from the results. Other scientists then try to repeat the findings.",
            order: 1,
          },
        ],
        quiz: {
          question: "What makes a hypothesis scientific?",
          options: ["It is widely popular", "It can be tested and potentially shown false", "It was written by an expert", "It has no evidence against it"],
          correctAnswer: 1,
        },
      },
      {
        title: "Newton's Three Laws of Motion",
        slug: "newtons-three-laws",
        description: "The rules that govern how objects move and interact.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "First: an object stays at rest or in motion unless a force acts on it. Second: force equals mass times acceleration. Third: every action has an equal and opposite reaction.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A rocket pushing exhaust downward while being pushed upward in reaction.",
            order: 2,
          },
        ],
      },
      {
        title: "What Is DNA?",
        slug: "what-is-dna",
        description: "The molecule that carries instructions for living things.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "DNA is a double helix made of four chemical bases: adenine, thymine, guanine, and cytosine. The order of these bases encodes genes, which guide how cells build proteins.",
            order: 1,
          },
        ],
        quiz: {
          question: "What carries the instructions for building proteins in DNA?",
          options: ["The sugar backbone", "The order of the bases", "The cell membrane", "The water content"],
          correctAnswer: 1,
        },
      },
      {
        title: "Plate Tectonics in Brief",
        slug: "plate-tectonics-in-brief",
        description: "Why continents drift and mountains and earthquakes form.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Earth's outer shell is broken into plates that float on the hotter, softer layer beneath. Where plates collide, spread apart, or slide past each other, we see mountains, volcanoes, and earthquakes.",
            order: 1,
          },
        ],
      },
      {
        title: "Why the Sky Is Blue",
        slug: "why-the-sky-is-blue",
        description: "How sunlight scatters in the atmosphere.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Sunlight contains all colors. Air molecules scatter shorter blue wavelengths much more than longer red ones, so blue light reaches our eyes from every part of the sky.",
            order: 1,
          },
          {
            type: "illustration",
            content: "White sunlight entering the atmosphere, with blue light scattering in all directions.",
            order: 2,
          },
        ],
        quiz: {
          question: "Why does the sky look blue?",
          options: ["It reflects the ocean", "Air scatters shorter blue wavelengths more", "Blue is the sun's main color", "Clouds are blue"],
          correctAnswer: 1,
        },
      },
    ],
  },
  {
    name: "Personal Finance",
    slug: "personal-finance",
    color: "teal",
    lessons: [
      {
        title: "Understanding Credit Scores",
        slug: "understanding-credit-scores",
        description: "What drives your score and how to keep it healthy.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "A credit score summarizes how reliably you repay borrowed money. Paying on time has the biggest effect. Keeping balances low relative to your credit limits also helps.",
            order: 1,
          },
        ],
        quiz: {
          question: "Which habit usually has the biggest positive effect on a credit score?",
          options: ["Closing old accounts", "Paying bills on time", "Applying for many cards", "Carrying high balances"],
          correctAnswer: 1,
        },
      },
      {
        title: "Avalanche vs Snowball Debt Payoff",
        slug: "avalanche-vs-snowball",
        description: "Two proven ways to pay off several debts.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "With the avalanche method, you pay minimums on everything and put extra money toward the highest-interest debt. With the snowball method, you target the smallest balance first for quick wins.",
            order: 1,
          },
        ],
      },
      {
        title: "Why Inflation Matters",
        slug: "why-inflation-matters",
        description: "How rising prices quietly shrink your savings.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Inflation is the general rise in prices over time. If your savings earn less than inflation, they buy less each year. That is why money often needs to grow faster than cash alone.",
            order: 1,
          },
        ],
        quiz: {
          question: "What happens to the buying power of cash that earns less than inflation?",
          options: ["It increases", "It stays the same", "It decreases", "It doubles"],
          correctAnswer: 2,
        },
      },
      {
        title: "Tracking Expenses Without the Tedium",
        slug: "tracking-expenses-without-tedium",
        description: "A light-touch system you will actually keep up.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Pick one method: a monthly spreadsheet, your bank's categories, or a weekly 10-minute review. Consistency beats precision. Review the big categories first, since they hold most of the savings opportunities.",
            order: 1,
          },
        ],
      },
      {
        title: "Setting SMART Financial Goals",
        slug: "setting-smart-financial-goals",
        description: "Turn vague money wishes into concrete targets.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "SMART goals are Specific, Measurable, Achievable, Relevant, and Time-bound. 'Save more' becomes 'Save $3,000 for a car down payment by next December.'",
            order: 1,
          },
        ],
        quiz: {
          question: "Which goal is the most SMART?",
          options: ["Save more money", "Be rich someday", "Save $3,000 by next December", "Spend less eventually"],
          correctAnswer: 2,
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
        title: "The Pomodoro Technique",
        slug: "the-pomodoro-technique",
        description: "Work in focused 25-minute sprints with short breaks.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Set a timer for 25 minutes and work on one task without interruption. Take a five-minute break, and after four sprints take a longer rest.",
            order: 1,
          },
        ],
        quiz: {
          question: "How long is a standard Pomodoro work session?",
          options: ["5 minutes", "25 minutes", "60 minutes", "90 minutes"],
          correctAnswer: 1,
        },
      },
      {
        title: "The Eisenhower Matrix",
        slug: "the-eisenhower-matrix",
        description: "Sort tasks by urgency and importance to decide what to do first.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Divide tasks into four boxes: urgent and important (do now), important but not urgent (schedule), urgent but not important (delegate), and neither (drop).",
            order: 1,
          },
          {
            type: "illustration",
            content: "A two-by-two grid labeled with the four quadrants and a sample task in each.",
            order: 2,
          },
        ],
      },
      {
        title: "Batching Similar Tasks",
        slug: "batching-similar-tasks",
        description: "Group similar work together to reduce context switching.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Switching between different kinds of work costs time to refocus. Batch emails, errands, or calls into one block so your brain stays in the same mode.",
            order: 1,
          },
        ],
        quiz: {
          question: "What is the main benefit of batching similar tasks?",
          options: ["It eliminates all deadlines", "It reduces the cost of switching between task types", "It makes tasks longer", "It removes the need for planning"],
          correctAnswer: 1,
        },
      },
      {
        title: "The Weekly Review",
        slug: "the-weekly-review",
        description: "A 20-minute habit that keeps your plans realistic.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Once a week, clear your inbox and notes, check progress on goals, and plan the next week's top three priorities. This keeps small tasks from quietly piling up.",
            order: 1,
          },
        ],
      },
      {
        title: "Single-Tasking Over Multitasking",
        slug: "single-tasking-over-multitasking",
        description: "Why doing one thing at a time usually finishes faster.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Rapidly switching between tasks adds errors and slows each one down. Close unrelated tabs and silence notifications during focused work.",
            order: 1,
          },
        ],
        quiz: {
          question: "What usually happens when you rapidly switch between tasks?",
          options: ["Work gets faster", "Errors increase and each task slows", "Your energy doubles", "Deadlines disappear"],
          correctAnswer: 1,
        },
      },
    ],
  },
  {
    name: "Wealth Management",
    slug: "wealth-management",
    color: "sky",
    lessons: [
      {
        title: "Asset Allocation Explained",
        slug: "asset-allocation-explained",
        description: "How to split money between stocks, bonds, and cash.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Asset allocation is how you divide investments among asset classes such as stocks, bonds, and cash. It is a major driver of long-term risk and return, and it should match your timeline and tolerance for swings.",
            order: 1,
          },
        ],
        quiz: {
          question: "What does asset allocation mainly determine?",
          options: ["The exact stock to pick", "How your money is split across asset classes", "Your tax bracket", "The date you retire"],
          correctAnswer: 1,
        },
      },
      {
        title: "Rebalancing Your Portfolio",
        slug: "rebalancing-your-portfolio",
        description: "Bring your mix back in line after markets move.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Over time, the asset that grew fastest can take up a larger share than you intended. Rebalancing means selling some of the winner and buying the laggard to restore your target mix.",
            order: 1,
          },
        ],
      },
      {
        title: "Dollar-Cost Averaging",
        slug: "dollar-cost-averaging",
        description: "Invest a fixed amount on a regular schedule.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Dollar-cost averaging means investing the same amount at regular intervals. You buy more shares when prices are low and fewer when high, which smooths out the effect of timing.",
            order: 1,
          },
        ],
        quiz: {
          question: "What is the main idea of dollar-cost averaging?",
          options: ["Invest everything at the market low", "Invest a fixed amount regularly", "Avoid investing during recessions", "Only buy bonds"],
          correctAnswer: 1,
        },
      },
      {
        title: "Understanding Bonds",
        slug: "understanding-bonds",
        description: "What bonds are and why they are often used for stability.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "A bond is a loan to a government or company. In return you receive regular interest and your principal back at maturity. Bond prices typically fall when interest rates rise.",
            order: 1,
          },
          {
            type: "illustration",
            content: "A seesaw with interest rates on one side and bond prices on the other, showing they move in opposite directions.",
            order: 2,
          },
        ],
      },
      {
        title: "Tax-Advantaged Accounts",
        slug: "tax-advantaged-accounts",
        description: "Accounts that let your investments grow with tax benefits.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Retirement accounts such as 401(k)s and IRAs offer tax advantages, either by deferring taxes until withdrawal or by letting growth be tax-free. Rules vary by country, so check local options.",
            order: 1,
          },
        ],
        quiz: {
          question: "What is a common benefit of tax-advantaged retirement accounts?",
          options: ["They guarantee returns", "They offer tax deferral or tax-free growth", "They have no contribution limits", "They remove the need to save"],
          correctAnswer: 1,
        },
      },
    ],
  },
  {
    name: "Life Hacks",
    slug: "life-hacks",
    color: "fuchsia",
    lessons: [
      {
        title: "Habit Stacking",
        slug: "habit-stacking",
        description: "Attach a new habit to one you already do every day.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Habit stacking uses an existing routine as a cue: 'After I pour my morning coffee, I will write one sentence in my journal.' The old habit becomes the trigger for the new one.",
            order: 1,
          },
        ],
        quiz: {
          question: "What makes habit stacking effective?",
          options: ["It needs a new schedule", "It uses an existing habit as the trigger", "It requires willpower alone", "It works only for big goals"],
          correctAnswer: 1,
        },
      },
      {
        title: "Meal Prep on a Budget",
        slug: "meal-prep-on-a-budget",
        description: "Cook once, eat well all week, and spend less.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Plan three or four meals, buy staples in bulk, and cook a large batch on one day. Grains, beans, and frozen vegetables stretch a budget and keep well.",
            order: 1,
          },
        ],
      },
      {
        title: "The Power of Routines",
        slug: "the-power-of-routines",
        description: "Why fixed morning and evening routines reduce daily friction.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "A routine turns repeated decisions into automatic actions. When the same steps happen at the same time, your energy goes to what matters rather than to deciding what to do next.",
            order: 1,
          },
        ],
        quiz: {
          question: "How do routines help you day to day?",
          options: ["They add more decisions", "They turn repeated decisions into automatic actions", "They remove the need for sleep", "They make every day identical in outcome"],
          correctAnswer: 1,
        },
      },
      {
        title: "Beating Decision Fatigue",
        slug: "beating-decision-fatigue",
        description: "Simple ways to save mental energy for important choices.",
        estimatedMinutes: 3,
        contents: [
          {
            type: "text",
            content:
              "Each decision draws on limited mental energy. Plan outfits or meals in advance, set default options, and reserve your best thinking for the choices that matter most.",
            order: 1,
          },
        ],
      },
      {
        title: "Sleep Hygiene Basics",
        slug: "sleep-hygiene-basics",
        description: "Small changes that help you fall asleep and stay asleep.",
        estimatedMinutes: 4,
        contents: [
          {
            type: "text",
            content:
              "Keep a consistent wake time, dim lights an hour before bed, and keep the bedroom cool and dark. Limiting caffeine after the early afternoon also helps many people sleep better.",
            order: 1,
          },
        ],
        quiz: {
          question: "Which habit supports better sleep?",
          options: ["Drinking coffee late in the day", "Keeping a consistent wake time", "Using bright screens until you sleep", "Napping for several hours"],
          correctAnswer: 1,
        },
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
  for (const cat of [...newCategories, ...additionalCategories]) {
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
