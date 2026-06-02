This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Local Database

PostgreSQL is provided by Docker Compose for local development and tests.

```bash
npm run db:start
cp .env.example .env
cp .env.test.example .env.test
npx prisma migrate dev
npx prisma db seed
```

The local container exposes PostgreSQL on `localhost:5433`:

- Development database: `postgresql://airadar:airadar@localhost:5433/airadar`
- Test database: `postgresql://airadar:airadar@localhost:5433/airadar_test`

To stop the database without deleting its volume:

```bash
npm run db:stop
```

To remove the container while keeping Docker named volume management explicit:

```bash
npm run db:down
```



## Source Center

Open `/sources` to manage feeds. Core sources are intended for high-signal daily reading; explore sources are optional and may be noisier or more network-sensitive.

For Chinese sources without clear official RSS, paste a full third-party Feed/RSSHub URL into the source URL field. The app does not deploy RSSHub or scrape site HTML in the first version.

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

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
