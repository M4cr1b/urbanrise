/**
 * Server-only switch for the Gbawe source-report reconstruction and its PDFs.
 * Off unless `URBANRISE_REFERENCE_TOOLS=1` is set, so public deployments never
 * expose confidential-source material. Never read this in client components.
 */
export function referenceToolsEnabled(): boolean {
  return process.env.URBANRISE_REFERENCE_TOOLS === "1";
}

export const notFoundResponse = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
