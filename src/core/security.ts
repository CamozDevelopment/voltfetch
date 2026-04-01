import { VoltFetchError } from "../errors.js";

export interface SecurityOptions {
  allowedDomains?: string[];
  blockedDomains?: string[];
  blockPrivateIPs?: boolean;
}

export function assertUrlSafe(href: string, opts: SecurityOptions): void {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    throw new VoltFetchError("Invalid URL", { code: "SECURITY_ERROR", url: href });
  }

  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new VoltFetchError(`Unsupported URL protocol: ${u.protocol}`, {
      code: "SECURITY_ERROR",
      url: href,
    });
  }

  const host = normalizeHost(u.hostname);

  if (opts.blockedDomains?.length) {
    if (matchesDomainList(host, opts.blockedDomains)) {
      throw new VoltFetchError(`Blocked host: ${host}`, {
        code: "SECURITY_ERROR",
        url: href,
      });
    }
  }

  if (opts.allowedDomains?.length) {
    if (!matchesDomainList(host, opts.allowedDomains)) {
      throw new VoltFetchError(`Host not in allowlist: ${host}`, {
        code: "SECURITY_ERROR",
        url: href,
      });
    }
  }

  if (opts.blockPrivateIPs) {
    if (isPrivateOrLocalHost(host)) {
      throw new VoltFetchError(`Private or local address blocked: ${host}`, {
        code: "SECURITY_ERROR",
        url: href,
      });
    }
  }
}

function normalizeHost(hostname: string): string {
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    return hostname.slice(1, -1).toLowerCase();
  }
  return hostname.toLowerCase();
}

function matchesDomainList(host: string, patterns: string[]): boolean {
  for (const p of patterns) {
    const pat = p.toLowerCase().trim();
    if (!pat) continue;
    if (pat.startsWith("*.")) {
      const rest = pat.slice(2);
      if (host === rest || host.endsWith(`.${rest}`)) return true;
    } else if (host === pat) {
      return true;
    }
  }
  return false;
}

/** Hostname-only checks: literal IPs and well-known local names (no DNS). */
export function isPrivateOrLocalHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost")) return true;
  if (h === "0.0.0.0") return true;

  const v4 = parseIPv4(h);
  if (v4) return isPrivateIPv4(v4);

  if (h.includes(":")) {
    return isPrivateIPv6(h);
  }

  return false;
}

function parseIPv4(host: string): [number, number, number, number] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = [m[1], m[2], m[3], m[4]].map((x) => Number(x));
  if (parts.some((n) => n < 0 || n > 255)) return null;
  return parts as [number, number, number, number];
}

function isPrivateIPv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

/**
 * Conservative IPv6 checks without full parsing: loopback, ULA, link-local, IPv4-mapped private.
 */
function isPrivateIPv6(host: string): boolean {
  const compact = host.toLowerCase();
  if (compact === "::1" || compact === "0:0:0:0:0:0:0:1") return true;
  if (compact.startsWith("fe80:") || compact.startsWith("fe8") || compact.startsWith("fe9") || compact.startsWith("fea") || compact.startsWith("feb")) {
    return true;
  }
  if (compact.startsWith("fc") || compact.startsWith("fd")) return true;
  if (compact.startsWith("::ffff:")) {
    const tail = compact.slice("::ffff:".length);
    const v4 = parseIPv4(tail);
    if (v4 && isPrivateIPv4(v4)) return true;
  }
  return false;
}
