import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import worker from "./offline-fallback-worker.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function stubFetch(handler) {
  globalThis.fetch = handler;
}

describe("BW.lab Cloudflare Workers offline/maintenance fallback", () => {
  it("1) 평상시 원본 200 OK 및 SSE 응답은 투명하게 그대로 통과시킨다", async () => {
    stubFetch(async () => new Response("event:delta\ndata:{}\n\n", {
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
    }));

    const res = await worker.fetch(
      new Request("https://bwlab.dev/api/v1/ai/chat/stream", {
        method: "POST",
        headers: { Accept: "text/event-stream" },
      }),
      {},
    );

    assert.equal(res.status, 200);
    assert.match(res.headers.get("Content-Type"), /text\/event-stream/);
    assert.equal(await res.text(), "event:delta\ndata:{}\n\n");
  });

  it("2) Cloudflare 원본 장애(521/522/523) HTML 요청 시 Base64 인라인 Cozy Desk 503 페이지를 반환한다", async () => {
    stubFetch(async () => new Response("Origin is unreachable", {
      status: 523,
      headers: { "Content-Type": "text/html" },
    }));

    const res = await worker.fetch(
      new Request("https://bwlab.dev/", {
        method: "GET",
        headers: { Accept: "text/html,application/xhtml+xml" },
      }),
      {},
    );

    assert.equal(res.status, 503);
    assert.equal(res.headers.get("Retry-After"), "3600");
    assert.match(res.headers.get("Cache-Control"), /no-store/);
    assert.equal(res.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.match(res.headers.get("Content-Security-Policy"), /default-src 'none'/);
    const html = await res.text();
    assert.match(html, /data:image\/webp;base64,/);
    assert.match(html, /미니 PC 연구실이 잠깐 쉬고 있어요/);
  });

  it("3) 원본 네트워크 연결 실패(fetch throw) 시 HTML은 503 페이지, /api/*는 JSON 503(HOMELAB_OFFLINE)을 반환한다", async () => {
    stubFetch(async () => {
      throw new TypeError("fetch failed");
    });

    const pageRes = await worker.fetch(
      new Request("https://bwlab.dev/lab", { headers: { Accept: "text/html" } }),
      {},
    );
    assert.equal(pageRes.status, 503);
    assert.match(pageRes.headers.get("Content-Type"), /text\/html/);

    const apiRes = await worker.fetch(
      new Request("https://bwlab.dev/api/v1/posts", { headers: { Accept: "application/json" } }),
      {},
    );
    assert.equal(apiRes.status, 503);
    assert.match(apiRes.headers.get("Content-Type"), /application\/json/);
    const json = await apiRes.json();
    assert.equal(json.code, "HOMELAB_OFFLINE");
  });

  it("4) 비-JSON 업스트림 502/503/504 응답은 커스텀 휴식 안내로 폴백한다", async () => {
    stubFetch(async () => new Response("<html>502 Bad Gateway</html>", {
      status: 502,
      headers: { "Content-Type": "text/html" },
    }));

    const res = await worker.fetch(
      new Request("https://bwlab.dev/projects", { headers: { Accept: "text/html" } }),
      {},
    );

    assert.equal(res.status, 503);
    assert.match(await res.text(), /Self-Hosted Homelab/);
  });

  it("5) 살아있는 원본(Spring Boot AI_UNAVAILABLE/AI_DISABLED, Nginx @api_unavailable)의 JSON 502/503은 투명 통과시킨다", async () => {
    stubFetch(async () => new Response(JSON.stringify({ code: "AI_DISABLED", message: "off" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    }));

    const res = await worker.fetch(
      new Request("https://bwlab.dev/api/v1/ai/chat/stream", {
        method: "POST",
        headers: { Accept: "application/json" },
      }),
      {},
    );

    assert.equal(res.status, 503);
    const json = await res.json();
    assert.equal(json.code, "AI_DISABLED");
  });

  it("6) Nginx 커스텀 에러 페이지(X-BWLab-Error-Page: 1)는 덮어쓰지 않고 그대로 통과시킨다", async () => {
    stubFetch(async () => new Response("<html>Nginx Buggy 50x</html>", {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-BWLab-Error-Page": "1",
      },
    }));

    const res = await worker.fetch(
      new Request("https://bwlab.dev/", { headers: { Accept: "text/html" } }),
      {},
    );

    assert.equal(res.status, 503);
    assert.equal(await res.text(), "<html>Nginx Buggy 50x</html>");
  });

  it("7) HEAD 요청은 HTML 및 /api/* 모두 빈 바디로 503 헤더만 반환한다", async () => {
    stubFetch(async () => new Response(null, { status: 521 }));

    const htmlHead = await worker.fetch(
      new Request("https://bwlab.dev/", { method: "HEAD", headers: { Accept: "text/html" } }),
      {},
    );
    assert.equal(htmlHead.status, 503);
    assert.equal(await htmlHead.text(), "");

    const apiHead = await worker.fetch(
      new Request("https://bwlab.dev/api/v1/home", { method: "HEAD", headers: { Accept: "application/json" } }),
      {},
    );
    assert.equal(apiHead.status, 503);
    assert.equal(await apiHead.text(), "");
  });

  it("8) 수동 점검 모드(MAINTENANCE_MODE=true) 시 점검 문구와 JSON HOMELAB_MAINTENANCE를 반환한다", async () => {
    let originCalled = false;
    stubFetch(async () => {
      originCalled = true;
      return new Response("ok", { status: 200 });
    });

    const env = {
      MAINTENANCE_MODE: "true",
      MAINTENANCE_TITLE: "DB 백업 점검",
      MAINTENANCE_ETA: "오늘 밤 11:00 KST",
    };

    const pageRes = await worker.fetch(
      new Request("https://bwlab.dev/", { headers: { Accept: "text/html" } }),
      env,
    );
    assert.equal(originCalled, false);
    assert.equal(pageRes.status, 503);
    const html = await pageRes.text();
    assert.match(html, /Scheduled Maintenance/);
    assert.match(html, /DB 백업 점검/);
    assert.match(html, /오늘 밤 11:00 KST/);

    const apiRes = await worker.fetch(
      new Request("https://bwlab.dev/api/v1/posts", { headers: { Accept: "application/json" } }),
      env,
    );
    assert.equal(apiRes.status, 503);
    const json = await apiRes.json();
    assert.equal(json.code, "HOMELAB_MAINTENANCE");
  });

  it("9) 수동 점검 모드 + ALLOW_ADMIN_DURING_MAINTENANCE=true 시 /admin 및 관리자 SPA 정적 에셋은 통과한다", async () => {
    stubFetch(async (req) => new Response(`origin:${new URL(req.url).pathname}`, { status: 200 }));
    const env = { MAINTENANCE_MODE: "true", ALLOW_ADMIN_DURING_MAINTENANCE: "true" };

    for (const path of [
      "/admin",
      "/admin/login",
      "/api/v1/admin/dashboard",
      "/api/v1/auth/me",
      "/assets/index-abc.js",
      "/uploads/2026/12/img.webp",
      "/favicon.svg",
    ]) {
      const res = await worker.fetch(new Request(`https://bwlab.dev${path}`), env);
      assert.equal(res.status, 200, `${path} should bypass maintenance`);
      assert.equal(await res.text(), `origin:${path}`);
    }
  });

  it("10) 수동 점검 모드 + ALLOW_ADMIN_DURING_MAINTENANCE=false 시 /admin 및 /assets/*도 503 차단한다", async () => {
    stubFetch(async () => new Response("should not reach origin", { status: 200 }));
    const env = { MAINTENANCE_MODE: "true", ALLOW_ADMIN_DURING_MAINTENANCE: "false" };

    const adminRes = await worker.fetch(
      new Request("https://bwlab.dev/admin", { headers: { Accept: "text/html" } }),
      env,
    );
    assert.equal(adminRes.status, 503);

    const assetRes = await worker.fetch(
      new Request("https://bwlab.dev/assets/index.js", { headers: { Accept: "*/*" } }),
      env,
    );
    assert.equal(assetRes.status, 503);
  });

  it("11) *.workers.dev 미리보기 도메인에서는 원본 호출 없이 휴식·점검 화면을 즉시 미리 볼 수 있다", async () => {
    stubFetch(async () => {
      throw new Error("Origin should not be called on workers.dev preview");
    });

    const offlinePreview = await worker.fetch(
      new Request("https://bwlab-offline-fallback.example.workers.dev/"),
      {},
    );
    assert.equal(offlinePreview.status, 503);
    assert.match(await offlinePreview.text(), /Self-Hosted Homelab/);

    const maintPreview = await worker.fetch(
      new Request("https://bwlab-offline-fallback.example.workers.dev/?mode=maintenance"),
      {},
    );
    assert.equal(maintPreview.status, 503);
    assert.match(await maintPreview.text(), /Scheduled Maintenance/);
  });

  it("12) RETRY_AFTER_SECONDS 범위 검증(60~86400)과 커스텀 문구 XSS 이스케이프를 보장한다", async () => {
    stubFetch(async () => new Response(null, { status: 522 }));

    const badRetry = await worker.fetch(
      new Request("https://bwlab.dev/", { headers: { Accept: "text/html" } }),
      {
        MAINTENANCE_MODE: "true",
        RETRY_AFTER_SECONDS: "10",
        MAINTENANCE_TITLE: "<script>alert(1)</script>",
        MAINTENANCE_ETA: "\"<img src=x onerror=alert(1)>",
      },
    );
    assert.equal(badRetry.headers.get("Retry-After"), "3600");
    const html = await badRetry.text();
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<img src=x onerror=/);

    const validRetry = await worker.fetch(
      new Request("https://bwlab.dev/", { headers: { Accept: "text/html" } }),
      { RETRY_AFTER_SECONDS: "900" },
    );
    assert.equal(validRetry.headers.get("Retry-After"), "900");
  });
});
