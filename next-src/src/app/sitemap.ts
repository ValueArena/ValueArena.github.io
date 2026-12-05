import type { MetadataRoute } from 'next';
import { papers } from '@/lib/papers';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

const BASE = SITE_URL;
const PAGES = ['/', '/lab/', '/research/', ...papers.map(p => `/research/${p.slug}/`), '/leaderboard/', '/constitutions/', '/explore/', '/experiments/', '/compare/', '/methodology/', '/responses/', '/evaluate/', '/contribute/', '/ict/results/'];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(path => ({ url: BASE + path, priority: path === '/' || path === '/lab/' ? 1 : .7 }));
}
