export function detectPlatform(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, platform: 'unknown', isChannel: false, error: 'URL is required' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, platform: 'unknown', isChannel: false, error: 'Only http/https URLs are supported' };
    }
  } catch {
    return { valid: false, platform: 'unknown', isChannel: false, error: 'Invalid URL format' };
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();

  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    const isChannel =
      pathname.startsWith('/@') ||
      pathname.startsWith('/channel/') ||
      pathname.startsWith('/c/') ||
      pathname.startsWith('/user/') ||
      pathname.includes('/playlist');
    return { valid: true, platform: 'youtube', isChannel, normalizedUrl: parsed.toString() };
  }

  if (host.includes('facebook.com') || host.includes('fb.watch')) {
    const isChannel = !pathname.includes('/videos/') && !pathname.includes('/reel/') && !host.includes('fb.watch');
    return { valid: true, platform: 'facebook', isChannel, normalizedUrl: parsed.toString() };
  }

  if (host.includes('tiktok.com')) {
    const isChannel = pathname.startsWith('/@') && !pathname.includes('/video/');
    return { valid: true, platform: 'tiktok', isChannel, normalizedUrl: parsed.toString() };
  }

  if (host.includes('instagram.com')) {
    const isChannel = !pathname.includes('/reel/') && !pathname.includes('/p/');
    return { valid: true, platform: 'instagram', isChannel, normalizedUrl: parsed.toString() };
  }

  if (host.includes('pinterest.') || host.includes('pin.it')) {
    const isChannel = !pathname.includes('/pin/') && !host.includes('pin.it');
    return { valid: true, platform: 'pinterest', isChannel, normalizedUrl: parsed.toString() };
  }

  // Direct media file URL
  if (/\.(mp4|webm|mkv|mov)(\?|$)/i.test(pathname)) {
    return { valid: true, platform: 'direct', isChannel: false, normalizedUrl: parsed.toString() };
  }

  return { valid: true, platform: 'other', isChannel: false, normalizedUrl: parsed.toString() };
}
