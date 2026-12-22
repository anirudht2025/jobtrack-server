const dns = require("node:dns").promises;
const net = require("node:net");

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe80:")) return true;
    if (normalized.startsWith("::ffff:")) {
      return isPrivateIp(normalized.slice(7));
    }
    return false;
  }

  return true;
}

async function assertPublicUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS URLs are supported.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Private or local URLs are not allowed.");
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error("Private IP addresses are not allowed.");
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((record) => isPrivateIp(record.address))) {
    throw new Error("Target host resolves to a private IP address.");
  }

  return parsed;
}

function detectPlatform(hostname) {
  const host = hostname.toLowerCase();
  if (host.includes("linkedin.com")) return "LinkedIn";
  if (host.includes("naukri.com")) return "Naukri";
  if (host.includes("indeed.")) return "Indeed";
  if (host.includes("glassdoor.")) return "Glassdoor";
  if (host.includes("foundit.")) return "Foundit";
  if (host.includes("monster.")) return "Monster";
  return "Company Website";
}

function decodeHtmlEntities(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findJobPosting(node) {
  if (!node || typeof node !== "object") return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobPosting(item);
      if (found) return found;
    }
    return null;
  }

  const type = node["@type"];
  if (
    type === "JobPosting" ||
    (Array.isArray(type) && type.includes("JobPosting"))
  ) {
    return node;
  }

  if (node["@graph"]) {
    const found = findJobPosting(node["@graph"]);
    if (found) return found;
  }

  return null;
}

function normalizeEmploymentType(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || typeof raw !== "string") return "";
  const upper = raw.toUpperCase().replace(/[\s-]+/g, "_");
  if (upper.includes("FULL")) return "Full-time";
  if (upper.includes("PART")) return "Part-time";
  if (upper.includes("CONTRACT") || upper.includes("TEMP")) return "Contract";
  if (upper.includes("INTERN")) return "Internship";
  if (upper.includes("FREELANCE")) return "Freelance";
  return "";
}

function formatLocation(job) {
  const rawLocation = Array.isArray(job.jobLocation)
    ? job.jobLocation[0]
    : job.jobLocation;
  const addr = rawLocation?.address;
  if (!addr || typeof addr === "string") {
    return typeof addr === "string" ? decodeHtmlEntities(addr) : "";
  }

  const parts = [addr.addressLocality, addr.addressRegion, addr.addressCountry]
    .filter((part) => typeof part === "string" && part.trim())
    .map((part) => decodeHtmlEntities(part));

  return [...new Set(parts)].join(", ");
}

function formatSalary(baseSalary) {
  if (!baseSalary || typeof baseSalary !== "object") return "";
  const currency = baseSalary.currency || "";
  const val = baseSalary.value;
  if (!val || typeof val !== "object") {
    return typeof val === "number" || typeof val === "string"
      ? `${currency} ${val}`.trim()
      : "";
  }

  const unit = val.unitText ? ` / ${String(val.unitText).toLowerCase()}` : "";
  if (val.minValue != null && val.maxValue != null) {
    return `${currency} ${val.minValue}–${val.maxValue}${unit}`.trim();
  }
  if (val.value != null) {
    return `${currency} ${val.value}${unit}`.trim();
  }
  return "";
}

function extractMetaContent(html, key) {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
      "i",
    ),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtmlEntities(match[1]);
  }
  return "";
}

function parseJobHtml(html) {
  const result = {};

  const ldJsonRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = ldJsonRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const job = findJobPosting(parsed);
      if (job) {
        if (typeof job.title === "string") {
          result.title = decodeHtmlEntities(job.title);
        }
        if (typeof job.hiringOrganization?.name === "string") {
          result.company = decodeHtmlEntities(job.hiringOrganization.name);
        }
        const location = formatLocation(job);
        if (location) result.location = location;

        if (job.jobLocationType === "TELECOMMUTE") {
          result.workMode = "Remote";
        }

        const employmentType = normalizeEmploymentType(job.employmentType);
        if (employmentType) result.employmentType = employmentType;

        const salary = formatSalary(job.baseSalary);
        if (salary) result.salary = salary;

        break;
      }
    } catch {
      // Ignore malformed JSON-LD blocks and continue.
    }
  }

  if (!result.title) {
    const ogTitle = extractMetaContent(html, "og:title");
    const pageTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const candidate = ogTitle || (pageTitle ? decodeHtmlEntities(pageTitle) : "");
    if (candidate) {
      result.title = candidate;
    }
  }

  if (!result.company) {
    const siteName = extractMetaContent(html, "og:site_name");
    if (siteName) result.company = siteName;
  }

  return result;
}

async function readHtmlWithLimit(response, maxBytes = 512 * 1024) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      chunks.push(value.slice(0, value.byteLength - (totalBytes - maxBytes)));
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks).toString("utf8");
}

async function extractJobFromUrl(rawUrl) {
  const parsedUrl = await assertPublicUrl(rawUrl);
  const platform = detectPlatform(parsedUrl.hostname);

  try {
    const response = await fetch(parsedUrl.toString(), {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!response.ok) {
      return { platform, blocked: true, extracted: {} };
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return { platform, blocked: false, extracted: {} };
    }

    const html = await readHtmlWithLimit(response);
    const extracted = parseJobHtml(html);

    return { platform, blocked: false, extracted };
  } catch {
    return { platform, blocked: true, extracted: {} };
  }
}

module.exports = {
  extractJobFromUrl,
};
