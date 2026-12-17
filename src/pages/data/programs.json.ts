import type { APIRoute } from 'astro';
import { toJson } from '../../lib/export.ts';
import { exportContext } from '../../lib/feeds.ts';

export const GET: APIRoute = () => new Response(toJson(exportContext()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
