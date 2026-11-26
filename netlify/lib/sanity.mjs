/* Sanity connection WITH write access — server side only.
   The token comes from an environment variable:
     - on your computer: the private .env file (never committed)
     - on Netlify:       Site settings → Environment variables (Phase 5/7)
   It is never sent to the browser. */
import { createClient } from '@sanity/client';

export const PROJECT_ID = 'u125nrmq';
export const DATASET = 'production';
export const API_VERSION = '2025-02-19';

let client = null;

export class ConfigError extends Error {}

export function sanity() {
  const token = process.env.SANITY_WRITE_TOKEN;
  if (!token) {
    throw new ConfigError('The Sanity write token is not set up yet (SANITY_WRITE_TOKEN in the .env file).');
  }
  if (!client) {
    client = createClient({
      projectId: PROJECT_ID,
      dataset: DATASET,
      apiVersion: API_VERSION,
      token,
      useCdn: false,
      perspective: 'raw' // see drafts and published versions exactly as stored
    });
  }
  return client;
}
