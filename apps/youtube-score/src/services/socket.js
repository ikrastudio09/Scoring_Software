// ONE Socket.IO connection for the whole page (the shared client from packages/client: subscribes
// as a public viewer, auto-reconnects with backoff, re-subscribes on every reconnect and receives
// a fresh snapshot — no replay). Read-only: the server accepts only subscribe/unsubscribe.
import { createLiveConnection } from '@cricket/client';

const url = (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || undefined;

export const live = createLiveConnection({ url, client: 'viewer' });

// ?debug=1 only: expose the connection so a test can drop the transport and watch it recover.
if (new URLSearchParams(window.location.search).has('debug')) window.__ytLive = live;
