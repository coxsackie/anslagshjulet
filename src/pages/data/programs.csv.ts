import type { APIRoute } from 'astro';
import { toCsv } from '../../lib/export.ts';
import { exportContext } from '../../lib/feeds.ts';

export const GET: APIRoute = () => new Response(toCsv(exportContext()), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
