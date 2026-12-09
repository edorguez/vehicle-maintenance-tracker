import { defineConfig } from '@hey-api/openapi-ts';

const apiUrl = process.env.API_URL ?? 'http://localhost:8080';

// The generated client is committed; `gen:api:check` fails when it drifts.
// Source: https://heyapi.dev/docs/openapi/typescript/configuration
export default defineConfig({
  input: `${apiUrl}/openapi/v1.json`,
  output: 'src/lib/api',
});
