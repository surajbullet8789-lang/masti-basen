import { createFileRoute } from "@tanstack/react-router";

const run = async ({ request }: { request: Request }) => {
  const { handleLegacy } = await import("@/server/legacy/handler");
  return handleLegacy(request);
};

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: { GET: run, POST: run, PUT: run, PATCH: run, DELETE: run, OPTIONS: run, HEAD: run },
  },
});
