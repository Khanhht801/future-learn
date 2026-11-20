import manifest from '../supabase/website-images.json';

const uploaded = new Map(manifest.images
  .filter(image => image.status === 'verified')
  .map(image => [image.source, image.publicUrl]));

/** Resolve known project assets, including catalog paths and SVG-to-PNG copies. */
export function websiteImage(source: string | undefined, base = document.baseURI): string | undefined {
  if (!source) return source;
  const direct = uploaded.get(source.replace(/^\.\//, ''));
  if (direct) return direct;
  try {
    const resolved = new URL(source, base);
    if (resolved.origin !== new URL(base).origin) return source;
    const pathname = decodeURIComponent(resolved.pathname);
    for (const [local, remote] of uploaded) {
      if (pathname.endsWith(`/${local}`)) return remote + resolved.search + resolved.hash;
    }
  } catch {
    // Unrecognized and third-party URLs keep their existing behavior.
  }
  return source;
}
