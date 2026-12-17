import type { APIRoute } from 'astro';
import { toXlsx } from '../../lib/export.ts';
import { exportContext } from '../../lib/feeds.ts';

export const GET: APIRoute = () => new Response(new Uint8Array(toXlsx(exportContext())), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } });
