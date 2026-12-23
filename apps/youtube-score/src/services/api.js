// READ-ONLY REST access to the scoring server. Only GET requests are ever made from this app.
import { createApi } from '@cricket/client';

const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const client = createApi({ baseUrl });

/** GET only: the broadcast output never writes. */
export const api = Object.freeze({ get: client.get });
