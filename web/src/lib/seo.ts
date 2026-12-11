import { useEffect } from 'react';

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/** Per-page title, description, Open Graph and optional JSON-LD structured data. */
export function useSeo(opts: { title: string; description?: string; image?: string; jsonLd?: object | null; type?: string }) {
  const { title, description, image, jsonLd, type } = opts;
  useEffect(() => {
    document.title = title;
    if (description) { setMeta('name', 'description', description); setMeta('property', 'og:description', description); }
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:type', type ?? 'website');
    setMeta('property', 'og:url', window.location.href);
    if (image) setMeta('property', 'og:image', image.startsWith('http') ? image : window.location.origin + image);
    let script: HTMLScriptElement | null = null;
    if (jsonLd) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.text = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
    return () => { script?.remove(); };
  }, [title, description, image, type, JSON.stringify(jsonLd ?? null)]); // eslint-disable-line react-hooks/exhaustive-deps
}
