/**
 * Builds the meta tag list for a route's `head()`.
 *
 * Every public page sets a title, a description and Open Graph tags
 * (CLAUDE.md section 9). Phase 5 task 5.2 extends this with canonicals,
 * sitemap and the rest.
 */
export const SITE_NAME = 'Bulls Energy'

export function siteUrl(): string {
  return import.meta.env?.VITE_SITE_URL ?? 'http://localhost:3000'
}

/** Absolute URL for a path, which Open Graph and canonicals both require. */
export function absoluteUrl(path: string): string {
  return new URL(path.replace(/^\//, ''), siteUrl().replace(/\/?$/, '/')).toString()
}

export interface SeoOptions {
  title: string
  description: string
  /** Absolute image URL for the social card. */
  image?: string
  /** Path on this site, e.g. `/products/foo`. Used for og:url. */
  path?: string
  type?: 'website' | 'product' | 'article'
}

export function seo({ title, description, image, path, type = 'website' }: SeoOptions) {
  const fullTitle = title === SITE_NAME ? title : `${title} — ${SITE_NAME}`

  return [
    { title: fullTitle },
    { name: 'description', content: description },

    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:type', content: type },
    { property: 'og:title', content: fullTitle },
    { property: 'og:description', content: description },
    ...(path ? [{ property: 'og:url', content: absoluteUrl(path) }] : []),
    ...(image ? [{ property: 'og:image', content: image }] : []),

    { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' },
    { name: 'twitter:title', content: fullTitle },
    { name: 'twitter:description', content: description },
    ...(image ? [{ name: 'twitter:image', content: image }] : []),
  ]
}

/** Canonical link, paired with `seo()` in a route's `head()`. */
export function canonical(path: string) {
  return [{ rel: 'canonical', href: absoluteUrl(path) }]
}
