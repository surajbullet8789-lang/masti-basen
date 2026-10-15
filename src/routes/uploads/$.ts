import { createFileRoute } from "@tanstack/react-router";

const run = async ({ request }: { request: Request }) => {
  const { handleLegacy } = await import("@/server/legacy/handler");
  return handleLegacy(request);
};

export const Route = createFileRoute("/uploads/$")({
  server: { handlers: { GET: run, HEAD: run, OPTIONS: run } },
});
