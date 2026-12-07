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

export function PageMeta({ title, description, ogImage }: PageMetaProps) {
  useEffect(() => {
    const fullTitle = title.includes('BW.lab') ? title : `${title} | BW.lab`;
    const desc = description?.trim() || '개인 PR, IT 포트폴리오 및 홈랩 기술 문서 플랫폼';

    document.title = fullTitle;
    upsertMeta('name', 'description', desc);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', desc);
    if (ogImage) {
      upsertMeta('property', 'og:image', ogImage);
    }
  }, [title, description, ogImage]);

  return null;
}
