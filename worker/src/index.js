const FIREBASE_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const MAX_POSTER_SIZE = 10 * 1024 * 1024;
const MAX_SUBTITLE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"]
]);
const ALLOWED_SUBTITLE_EXTENSIONS = new Set(["srt", "vtt", "ass", "ssa"]);

let cachedKeys = new Map();
let keysExpireAt = 0;

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function corsHeaders(origin, env) {
  const headers = new Headers({
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400"
  });
  if (origin && allowedOrigins(env).includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function json(data, status, headers = new Headers()) {
  const out = new Headers(headers);
  out.set("Content-Type", "application/json; charset=utf-8");
  out.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers: out });
}

function base64UrlToBytes(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value)));
}

async function getPublicKey(kid) {
  const now = Date.now();
  if (now >= keysExpireAt || !cachedKeys.has(kid)) {
    const response = await fetch(FIREBASE_JWKS_URL, {
      headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("Firebase public key ကို ရယူမရပါ");
    const body = await response.json();
    if (!Array.isArray(body.keys)) throw new Error("Firebase public key format မမှန်ပါ");
    cachedKeys = new Map(body.keys.map((key) => [key.kid, key]));
    const cacheControl = response.headers.get("Cache-Control") || "";
    const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1] || 3600);
    keysExpireAt = now + Math.min(Math.max(maxAge, 60), 86400) * 1000;
  }
  const jwk = cachedKeys.get(kid);
  if (!jwk) throw new Error("Firebase token signing key မတွေ့ပါ");
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
}

async function verifyAdminToken(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;

  const token = match[1].trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  try {
    const header = decodeJsonPart(parts[0]);
    const claims = decodeJsonPart(parts[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return false;

    const now = Math.floor(Date.now() / 1000);
    const projectId = String(env.FIREBASE_PROJECT_ID || "");
    if (!projectId || !env.ADMIN_UID) return false;
    if (claims.aud !== projectId) return false;
    if (claims.iss !== `https://securetoken.google.com/${projectId}`) return false;
    if (typeof claims.sub !== "string" || claims.sub !== env.ADMIN_UID) return false;
    if (typeof claims.exp !== "number" || claims.exp <= now) return false;
    if (typeof claims.iat !== "number" || claims.iat > now + 60) return false;
    if (typeof claims.auth_time !== "number" || claims.auth_time > now + 60) return false;

    const key = await getPublicKey(header.kid);
    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToBytes(parts[2]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signingInput);
  } catch (error) {
    console.error("Firebase token verification failed:", error?.message || error);
    return false;
  }
}


async function isValidUtf8Text(file) {
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    return true;
  } catch {
    return false;
  }
}

function subtitleMimeType(extension) {
  return extension === "vtt" ? "text/vtt; charset=utf-8" : "text/plain; charset=utf-8";
}

async function hasValidImageSignature(file, mimeType) {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (mimeType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === "image/png") return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => bytes[i] === v);
  if (mimeType === "image/webp") {
    return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }
  if (mimeType === "image/avif") {
    return String.fromCharCode(...bytes.slice(4, 8)) === "ftyp" && ["avif", "avis"].includes(String.fromCharCode(...bytes.slice(8, 12)));
  }
  return false;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin, env);

    if (origin && !allowedOrigins(env).includes(origin)) {
      return json({ success: false, error: "Origin not allowed" }, 403);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ success: true, service: "Flickverse R2 Upload Worker", bucketBound: !!env.POSTERS }, 200, headers);
    }
    const isPosterUpload = url.pathname === "/upload";
    const isSubtitleUpload = url.pathname === "/upload-subtitle";
    if ((!isPosterUpload && !isSubtitleUpload) || request.method !== "POST") {
      return json({ success: false, error: "Not found" }, 404, headers);
    }

    if (!(await verifyAdminToken(request, env))) {
      return json({ success: false, error: "Unauthorized: Admin login required" }, 401, headers);
    }
    if (!env.POSTERS || !env.IMAGE_BASE_URL) {
      return json({ success: false, error: "R2 bucket binding or image domain is not configured" }, 500, headers);
    }

    const maxSize = isPosterUpload ? MAX_POSTER_SIZE : MAX_SUBTITLE_SIZE;
    const fileLabel = isPosterUpload ? "Poster" : "Subtitle";
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (contentLength > maxSize + 64 * 1024) {
      return json({ success: false, error: `${fileLabel} file is too large` }, 413, headers);
    }

    let form;
    try {
      form = await request.formData();
    } catch {
      return json({ success: false, error: "Multipart form data is invalid" }, 400, headers);
    }
    const file = form.get("file");
    if (!file || typeof file.arrayBuffer !== "function") {
      return json({ success: false, error: `${fileLabel} file is required` }, 400, headers);
    }
    if (file.size <= 0 || file.size > maxSize) {
      return json({ success: false, error: `${fileLabel} file size is not allowed` }, 413, headers);
    }

    let extension;
    let contentType;
    let folder;
    if (isPosterUpload) {
      const mimeType = String(file.type || "").toLowerCase();
      extension = ALLOWED_TYPES.get(mimeType);
      if (!extension || !(await hasValidImageSignature(file, mimeType))) {
        return json({ success: false, error: "Only valid JPEG, PNG, WebP, or AVIF images are accepted" }, 415, headers);
      }
      contentType = mimeType;
      folder = "posters";
    } else {
      extension = String(file.name || "").split(".").pop().toLowerCase();
      if (!ALLOWED_SUBTITLE_EXTENSIONS.has(extension)) {
        return json({ success: false, error: "Only SRT, VTT, ASS, or SSA subtitle files are accepted" }, 415, headers);
      }
      if (!(await isValidUtf8Text(file))) {
        return json({ success: false, error: "Subtitle file must be valid UTF-8 text" }, 415, headers);
      }
      contentType = subtitleMimeType(extension);
      folder = "subtitles";
    }

    const key = `${folder}/${crypto.randomUUID()}.${extension}`;
    try {
      await env.POSTERS.put(key, file.stream(), {
        httpMetadata: {
          contentType,
          contentDisposition: "inline",
          cacheControl: "public, max-age=31536000, immutable"
        }
      });
    } catch (error) {
      console.error("R2 upload failed:", error?.message || error);
      return json({ success: false, error: "R2 upload failed. Check bucket binding and Worker permissions." }, 502, headers);
    }

    const base = String(env.IMAGE_BASE_URL).replace(/\/+$/, "");
    return json({
      success: true,
      key,
      url: `${base}/${key}`,
      size: file.size,
      contentType
    }, 201, headers);
  }
};
