/**
 * BW.lab Cloudflare Workers — 집 서버 휴식·점검 자동 폴백 안내 페이지
 *
 * 동작 원리:
 * 1. 평소(홈랩 서버 ON): 요청을 원본 서버(bwlab.dev)로 투명하게 그대로 통과 (SSE 스트리밍 포함).
 * 2. 집 서버 OFF / 절전 / 장애(Cloudflare 520~530, 502~504 또는 연결 실패):
 *    - 브라우저 HTML 요청: BW.lab Cozy Desk 전용 휴식 안내 페이지(HTTP 503 + Retry-After) 자동 응답
 *    - /api/* 또는 비-HTML 요청: JSON 503 응답 (프론트/클라이언트 파싱 오류 방지)
 * 3. 수동 점검 모드: Cloudflare Workers 환경변수 MAINTENANCE_MODE="true" 설정 시 즉시 점검 화면 전환
 *    (선택: MAINTENANCE_TITLE, MAINTENANCE_MESSAGE, MAINTENANCE_ETA, RETRY_AFTER_SECONDS)
 * 4. Cloudflare 대시보드 미리보기(*.workers.dev)에서는 즉시 오프라인 화면을 미리 확인할 수 있습니다.
 */

const CLOUDFLARE_ORIGIN_DOWN_STATUSES = new Set([520, 521, 522, 523, 524, 525, 526, 530]);
const UPSTREAM_ERROR_STATUSES = new Set([502, 503, 504]);
const DESK_SCENE_DATA_URI = "data:image/webp;base64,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";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseRetryAfter(env) {
  const n = Number.parseInt(String(env?.RETRY_AFTER_SECONDS ?? "3600"), 10);
  return Number.isFinite(n) && n >= 60 && n <= 86400 ? String(n) : "3600";
}

function isAdminPath(pathname) {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/v1/admin/") ||
    pathname.startsWith("/api/v1/auth/")
  );
}

function isAdminAllowedAsset(pathname) {
  return (
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/uploads/") ||
    pathname === "/favicon.svg" ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest"
  );
}

function isStaticOrApiPath(pathname) {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/uploads/") ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt"
  );
}

function buildJson503(isManualMaintenance, retryAfter, method) {
  const payload = {
    code: isManualMaintenance ? "HOMELAB_MAINTENANCE" : "HOMELAB_OFFLINE",
    message: isManualMaintenance
      ? "BW.lab 홈랩 서버가 예정된 점검 중입니다. 잠시 후 다시 시도해 주세요."
      : "BW.lab 홈랩 서버가 잠시 휴식 중입니다. 서버가 켜지면 자동으로 복구됩니다.",
  };
  return new Response(method === "HEAD" ? null : JSON.stringify(payload), {
    status: 503,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Retry-After": retryAfter,
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function buildOfflineHtml({ isManualMaintenance, env }) {
  const badgeText = isManualMaintenance
    ? "Scheduled Maintenance · 예정된 점검 중"
    : "Self-Hosted Homelab · 잠시 휴식 중";

  const title = escapeHtml(
    env?.MAINTENANCE_TITLE ||
      (isManualMaintenance
        ? "연구실 장비를 점검하고 있어요"
        : "미니 PC 연구실이 잠깐 쉬고 있어요"),
  );

  const description = escapeHtml(
    env?.MAINTENANCE_MESSAGE ||
      (isManualMaintenance
        ? "더 안정적인 홈랩 운영을 위해 Proxmox 서버와 서비스를 점검하는 중이에요. 작업이 끝나면 바로 돌아올게요!"
        : "BW.lab은 집에서 직접 운영하는 개인 미니 PC 홈랩 서버예요. 전력 절약이나 점검으로 잠시 전원을 꺼 두었고, 다시 켜지면 자동으로 복구돼요."),
  );

  const eta = env?.MAINTENANCE_ETA ? escapeHtml(env.MAINTENANCE_ETA) : "";
  const githubUrl = "https://github.com/bawool-dev/homelab-web";

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="#FAF8F3" />
  <title>BW.lab — ${title}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background-color: #FAF8F3;
      color: #2B2520;
      font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    body {
      min-height: 100vh;
      min-height: 100dvh;
      background-image: radial-gradient(rgba(181, 165, 146, 0.28) 1px, transparent 1px);
      background-size: 22px 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
    }
    @keyframes floatSlow {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-7px); }
    }
    @keyframes pulseDot {
      0%, 100% { opacity: 0.45; transform: scale(0.95); }
      50% { opacity: 1; transform: scale(1.1); }
    }
    @keyframes twinkle {
      0%, 100% { opacity: 0.35; transform: scale(0.85); }
      50% { opacity: 1; transform: scale(1.15); }
    }
    .card {
      position: relative;
      width: 100%;
      max-width: 660px;
      background: rgba(255, 255, 255, 0.96);
      border: 1.5px solid #E5DACB;
      border-radius: 30px;
      padding: 36px 28px 32px;
      box-shadow: 0 24px 56px -28px rgba(64, 48, 34, 0.24);
      text-align: center;
      overflow: hidden;
    }
    .glow-left {
      position: absolute;
      left: -48px;
      top: -48px;
      width: 180px;
      height: 180px;
      border-radius: 9999px;
      background: radial-gradient(circle, rgba(244, 197, 83, 0.22), transparent 70%);
      pointer-events: none;
    }
    .glow-right {
      position: absolute;
      right: -48px;
      bottom: -48px;
      width: 190px;
      height: 190px;
      border-radius: 9999px;
      background: radial-gradient(circle, rgba(122, 158, 126, 0.2), transparent 70%);
      pointer-events: none;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 800;
      font-size: 16px;
      letter-spacing: -0.02em;
      color: #2B2520;
    }
    .brand .dot { color: #7A9E7E; }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-top: 14px;
      padding: 6px 14px;
      border-radius: 9999px;
      border: 1px solid #F3DFAB;
      background: #FEF7E2;
      color: #9E6B0E;
      font-size: 12px;
      font-weight: 700;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .badge-dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      background: #E5A93B;
      animation: pulseDot 2.2s ease-in-out infinite;
    }
    .scene-wrap {
      position: relative;
      margin: 22px auto 16px;
      width: fit-content;
      max-width: 100%;
    }
    .scene-img {
      display: block;
      width: 296px;
      max-width: 80vw;
      height: auto;
      margin: 0 auto;
      filter: drop-shadow(0 12px 20px rgba(64, 48, 34, 0.14));
      animation: floatSlow 4.2s ease-in-out infinite;
    }
    .star {
      position: absolute;
      font-size: 15px;
      color: #E5A93B;
      animation: twinkle 2.6s ease-in-out infinite;
      pointer-events: none;
    }
    .star-1 { left: -8px; top: 8px; }
    .star-2 { right: -6px; top: -6px; font-size: 13px; animation-delay: 0.9s; }
    h1 {
      margin: 8px 0 0;
      font-size: clamp(1.38rem, 4vw, 1.85rem);
      line-height: 1.28;
      letter-spacing: -0.025em;
      font-weight: 800;
      color: #2B2520;
      word-break: keep-all;
    }
    .desc {
      margin: 12px auto 0;
      max-width: 500px;
      font-size: 14px;
      line-height: 1.68;
      color: #62574D;
      word-break: keep-all;
    }
    .eta-box {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-top: 14px;
      padding: 7px 14px;
      border-radius: 14px;
      border: 1px solid #CEE0D0;
      background: #EEF4EF;
      color: #436B4E;
      font-size: 12.5px;
      font-weight: 700;
    }
    .notes {
      margin: 22px auto 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      text-align: left;
    }
    .note {
      border-radius: 18px;
      padding: 12px 13px;
      border: 1px solid #EFE7DA;
      background: #FAF8F3;
    }
    .note-tag {
      display: inline-block;
      font-size: 11px;
      font-weight: 800;
      margin-bottom: 4px;
    }
    .note-buggy .note-tag { color: #4F7253; }
    .note-lumo .note-tag { color: #B37B12; }
    .note-pip .note-tag { color: #B84734; }
    .note p {
      margin: 0;
      font-size: 12px;
      line-height: 1.5;
      color: #5C5147;
      word-break: keep-all;
    }
    .actions {
      margin-top: 24px;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 10px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 11px 22px;
      border-radius: 9999px;
      font-size: 13.5px;
      font-weight: 700;
      text-decoration: none;
      transition: transform 0.16s ease, background-color 0.18s ease, border-color 0.18s ease;
    }
    .btn:hover { transform: translateY(-1px); }
    .btn-primary { background: #2B2520; color: #FAF8F3; }
    .btn-primary:hover { background: #4F7253; }
    .btn-secondary { background: #FFFFFF; color: #2B2520; border: 1.5px solid #DFD4C4; }
    .btn-secondary:hover { border-color: #7A9E7E; color: #4F7253; }
    .footer-meta {
      margin-top: 22px;
      padding-top: 14px;
      border-top: 1px solid #F1EAE0;
      font-size: 11.5px;
      color: #8C7E71;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    @media (max-width: 600px) {
      .card { padding: 28px 18px 24px; border-radius: 24px; }
      .notes { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <main class="card" role="main">
    <div class="glow-left" aria-hidden="true"></div>
    <div class="glow-right" aria-hidden="true"></div>

    <div class="brand">BW<span class="dot">.</span>lab · AI Buddies Homelab</div>
    <div>
      <span class="badge">
        <span class="badge-dot" aria-hidden="true"></span>
        <span>${badgeText}</span>
      </span>
    </div>

    <div class="scene-wrap">
      <span class="star star-1" aria-hidden="true">✦</span>
      <span class="star star-2" aria-hidden="true">✦</span>
      <img class="scene-img" src="${DESK_SCENE_DATA_URI}" alt="휴식 중인 BW.lab AI Buddies" />
    </div>

    <h1>${title}</h1>
    <p class="desc">${description}</p>

    ${eta ? `<div class="eta-box">🕒 예상 복구 시각: ${eta}</div>` : ""}

    <section class="notes" aria-label="버디들의 안내">
      <div class="note note-buggy">
        <span class="note-tag">buggy · 탐험가</span>
        <p>미니 PC 전원이 켜지면 Docker와 로컬 AI가 자동으로 살아나요!</p>
      </div>
      <div class="note note-lumo">
        <span class="note-tag">lumo · 지킴이</span>
        <p>기다리시는 동안 GitHub에서 홈랩 코드와 문서를 먼저 보실 수 있어요 ✨</p>
      </div>
      <div class="note note-pip">
        <span class="note-tag">pip · 행동대장</span>
        <p>조금 뒤에 아래 버튼으로 새로고침해 보세요! 바로 열어드릴게요!</p>
      </div>
    </section>

    <div class="actions">
      <a href="" class="btn btn-primary">↻ 다시 확인하기</a>
      <a href="${githubUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">GitHub 구경하기 ↗</a>
    </div>

    <p class="footer-meta">HTTP 503 Service Unavailable · Served via Cloudflare Edge</p>
  </main>
</body>
</html>`;
}

function buildHtml503(isManualMaintenance, env, method) {
  const retryAfter = parseRetryAfter(env);
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Retry-After": retryAfter,
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'",
  };
  if (method === "HEAD") {
    return new Response(null, { status: 503, headers });
  }
  return new Response(buildOfflineHtml({ isManualMaintenance, env }), {
    status: 503,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const accept = request.headers.get("Accept") || "";
    const wantsHtml =
      (request.method === "GET" || request.method === "HEAD") &&
      !isStaticOrApiPath(url.pathname) &&
      (accept.includes("text/html") || accept === "*/*" || accept === "");
    const retryAfter = parseRetryAfter(env);

    // Cloudflare Workers 대시보드 Preview(*.workers.dev)에서는 즉시 오프라인 화면 미리보기 제공
    if (url.hostname.endsWith(".workers.dev")) {
      const manualPreview = url.searchParams.get("mode") === "maintenance";
      return buildHtml503(manualPreview, env, request.method);
    }

    // 1) 수동 점검 모드 (MAINTENANCE_MODE=true)
    // ALLOW_ADMIN_DURING_MAINTENANCE=true이면 관리자 경로와 SPA 구동용 정적 에셋(/assets/, /uploads/, /favicon.*)만 통과
    const manualMaintenance = String(env?.MAINTENANCE_MODE ?? "").toLowerCase() === "true";
    const allowAdmin = String(env?.ALLOW_ADMIN_DURING_MAINTENANCE ?? "true").toLowerCase() !== "false";
    const bypassForAdmin = allowAdmin && (isAdminPath(url.pathname) || isAdminAllowedAsset(url.pathname));
    if (manualMaintenance && !bypassForAdmin) {
      return wantsHtml
        ? buildHtml503(true, env, request.method)
        : buildJson503(true, retryAfter, request.method);
    }

    // 2) 평상시 투명 프록시 + 집 서버 OFF(520~530 / 502~504 / 연결 실패) 자동 폴백
    try {
      const originResponse = await fetch(request);
      const status = originResponse.status;
      const alreadyCustomError = originResponse.headers.get("X-BWLab-Error-Page") === "1";
      const contentType = (originResponse.headers.get("Content-Type") || "").toLowerCase();
      const isOriginJson = contentType.includes("application/json");

      const shouldFallback =
        CLOUDFLARE_ORIGIN_DOWN_STATUSES.has(status) ||
        (UPSTREAM_ERROR_STATUSES.has(status) && !alreadyCustomError && !isOriginJson);

      if (shouldFallback) {
        try {
          await originResponse.body?.cancel();
        } catch {
          // ignore body cancel error
        }
        return wantsHtml
          ? buildHtml503(false, env, request.method)
          : buildJson503(false, retryAfter, request.method);
      }

      return originResponse;
    } catch {
      return wantsHtml
        ? buildHtml503(false, env, request.method)
        : buildJson503(false, retryAfter, request.method);
    }
  },
};
