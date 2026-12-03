/**
 * Deterministic hardware/browser fingerprint utility + public IP lookup.
 * Produces a stable SHA-256 hex digest per device/browser profile.
 */

function getWebGLRenderer(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'no-webgl';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return 'webgl-basic';
    return String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? 'unknown-renderer');
  } catch {
    return 'webgl-error';
  }
}

let cachedFingerprintPromise: Promise<string> | null = null;

export function getDeviceFingerprint(): Promise<string> {
  if (!cachedFingerprintPromise) {
    cachedFingerprintPromise = computeDeviceFingerprint();
  }
  return cachedFingerprintPromise;
}

async function computeDeviceFingerprint(): Promise<string> {
  const components = [
    navigator.userAgent || 'unknown-ua',
    `${window.screen?.width ?? 0}x${window.screen?.height ?? 0}`,
    String(window.screen?.colorDepth ?? 0),
    String(navigator.hardwareConcurrency ?? 0),
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    getWebGLRenderer(),
  ].join('|');

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(components);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Fallback FNV-1a 64-bit style hex if subtle crypto is unavailable
  let hash = 2166136261;
  for (let i = 0; i < components.length; i++) {
    hash ^= components.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fp-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export async function getClientIpAddress(): Promise<string> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);
    const res = await fetch('https://api.ipify.org?format=json', {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!res.ok) return '0.0.0.0';
    const data = (await res.json()) as { ip?: string };
    return data.ip?.trim() || '0.0.0.0';
  } catch {
    return '0.0.0.0';
  }
}

