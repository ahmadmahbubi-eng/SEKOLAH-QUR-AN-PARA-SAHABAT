import { createSqpsApp } from '../src/server/app.ts';

// Vercel Serverless Function adapter preserving all /api/*, /sitemap.xml, and /robots.txt routes
const app = createSqpsApp();

export default app;
