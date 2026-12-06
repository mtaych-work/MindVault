This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Admin setup

1. Set `MINDVAULT_DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, and `ENCRYPTION_MASTER_KEY` in `.env` (see `.env.example`).
2. Push the schema and seed starter content: `npm run db:push` then `npm run db:seed`.
3. Register a user at `/register`, then promote it: `npm run db:make-admin -- you@example.com`.
4. Sign out and back in. The **Admin** link appears in the dashboard nav, leading to `/admin` for content and LLM configuration.
5. Configure the AI provider at `/admin/llm-config`. Choose **Local** (Ollama / LM Studio) or **NVIDIA NIM**, click **Test connection** to load the model list, and save. The API key is encrypted before it is stored. For NIM you can instead set `NVIDIA_API_KEY` on the server, which is used when no key is saved.
6. If you are upgrading an existing database, run `npm run db:push` again to add the `reviewModel` column.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

