import raw from '../data/site.json';

export interface NowItem {
  label: string;
  text: string;
}

export interface SiteData {
  name: string;
  title: string;
  tagline: string;
  description: string;
  intro: string;
  about: string;
  github?: string;
  email?: string;
  now: NowItem[];
  siteNote?: string;
}

export const site = raw as SiteData;
export const hasEmail = Boolean(site.email && site.email.trim().length > 0);
export const aboutParagraphs = (site.about ?? '')
  .split(/\n\s*\n/)
  .map((paragraph) => paragraph.trim())
  .filter(Boolean);
