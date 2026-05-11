// Postbuild script: takes the TanStack Start SSR build output (dist/client +
// dist/server) and packages it into Vercel's Build Output API at
// .vercel/output, with the SSR handler bundled into a single self-contained
// Node.js serverless function via esbuild.
//
// This runs after `vite build --config vite.config.vercel.ts`.
import { build as esbuild } from "esbuild";
import { cpSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const dist = resolve(root, "dist");
const outDir = resolve(root, ".vercel/output");
const fnDir = resolve(outDir, "functions/_ssr.func");
const staticDir = resolve(outDir, "static");

if (!existsSync(resolve(dist, "server/server.js"))) {
  console.error(
    "[vercel-build] dist/server/server.js missing — did `vite build --config vite.config.vercel.ts` run?",
  );
  process.exit(1);
}

// Reset .vercel/output
rmSync(outDir, { recursive: true, force: true });
mkdirSync(fnDir, { recursive: true });
mkdirSync(staticDir, { recursive: true });

// Copy client assets → static/
cpSync(resolve(dist, "client"), staticDir, { recursive: true });

// Write a tiny Node.js handler that adapts (req, res) → Request → Response.
const launcher = `
import { Readable } from "node:stream";
import server from "./server.bundle.mjs";

function buildRequest(req) {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const url = new URL(req.url, proto + "://" + host);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) for (const vv of v) headers.append(k, vv);
    else headers.set(k, String(v));
  }
  const method = (req.method || "GET").toUpperCase();
  const init = { method, headers };
  if (method !== "GET" && method !== "HEAD") {
    init.body = Readable.toWeb(req);
    init.duplex = "half";
  }
  return new Request(url, init);
}

export default async function handler(req, res) {
  try {
    const request = buildRequest(req);
    const response = await server.fetch(request, {}, {});
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    console.error("[ssr-handler]", err);
    res.statusCode = 500;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("Internal Server Error");
  }
}
`;

writeFileSync(resolve(fnDir, "index.mjs"), launcher);

// Bundle the SSR entry (and all npm deps) into a single ESM file.
await esbuild({
  entryPoints: [resolve(dist, "server/server.js")],
  outfile: resolve(fnDir, "server.bundle.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  // Keep node: built-ins external; bundle everything else.
  external: [],
  banner: {
    js: "import{createRequire as __cr}from 'node:module';const require=__cr(import.meta.url);",
  },
  logLevel: "info",
});

// .vc-config.json — tells Vercel how to run the function.
writeFileSync(
  resolve(fnDir, ".vc-config.json"),
  JSON.stringify(
    {
      runtime: "nodejs20.x",
      handler: "index.mjs",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
      supportsResponseStreaming: true,
    },
    null,
    2,
  ),
);

// Top-level config.json — routing rules.
writeFileSync(
  resolve(outDir, "config.json"),
  JSON.stringify(
    {
      version: 3,
      routes: [
        // Serve hashed assets from /static directly.
        { handle: "filesystem" },
        // Everything else (pages, server functions under /_serverFn, etc.) → SSR.
        { src: "/.*", dest: "/_ssr" },
      ],
    },
    null,
    2,
  ),
);

console.log("[vercel-build] .vercel/output ready");
