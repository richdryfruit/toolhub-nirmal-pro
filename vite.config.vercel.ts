import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Vercel build: same TanStack Start SSR pipeline as Lovable preview, but
// without the Cloudflare Workers plugin so the output is a standard Node /
// Vite SSR build that Vercel's serverless functions can consume.
export default defineConfig({
  cloudflare: false,
});
