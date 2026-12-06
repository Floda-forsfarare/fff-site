/**
 * Photos resized and recompressed by Cloudflare Image Transformations, on the club's own domain:
 * each width the page asks for, as AVIF or WebP where the browser takes them. Used only when the
 * build sets IMAGE_TRANSFORMS=on (next.config.ts), which needs transformations switched on for the
 * zone; everywhere else, previews included, the photos are served as they are.
 */
export default function cloudflareLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  return `/cdn-cgi/image/width=${width},quality=${quality ?? 75},format=auto${src}`;
}
