import { useEffect } from 'react';

interface PageMetaProps {
  title: string;
  description?: string;
  ogImage?: string | null;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function toAbsoluteUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (typeof window === 'undefined') return url;
  return new URL(url, window.location.origin).toString();
}

export function PageMeta({ title, description, ogImage }: PageMetaProps) {
  useEffect(() => {
    const fullTitle = title.includes('BW.lab') ? title : `${title} | BW.lab`;
    const desc = description?.trim() || '개인 PR, IT 포트폴리오 및 홈랩 기술 문서 플랫폼';
    const absoluteImage = toAbsoluteUrl(ogImage || '/og-cover.png');

    document.title = fullTitle;
    upsertMeta('name', 'description', desc);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', desc);
    upsertMeta('property', 'og:url', window.location.href);
    upsertMeta('property', 'og:image', absoluteImage);
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', desc);
    upsertMeta('name', 'twitter:image', absoluteImage);
  }, [title, description, ogImage]);

  return null;
}
