import { client } from "./api/client.gen";

/**
 * The browser must call the API through this app's `/api` rewrite; an absolute
 * URL would be cross-origin and fail, because SPEC.md disables CORS. The
 * generated client defaults to the OpenAPI input URL, so configure it once here
 * and import SDK functions from this module instead of `@/lib/api`.
 *
 * Use this from client components: a relative URL is resolved by the browser,
 * while server-side calls would need an absolute URL and forwarded cookies.
 */
client.setConfig({ baseUrl: "" });

export const apiClient = client;

export * from "./api/sdk.gen";
export type * from "./api/types.gen";
