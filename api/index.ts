import { createSqpsApp } from '../src/server/app.js';

// Vercel Serverless Function adapter preserving all /api/*, /sitemap.xml, and /robots.txt routes
const app = createSqpsApp();

export default app;
