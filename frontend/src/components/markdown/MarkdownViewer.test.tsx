import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarkdownViewer } from './MarkdownViewer';

function renderMarkdown(content: string): string {
  return renderToStaticMarkup(<MarkdownViewer content={content} />);
}

describe('MarkdownViewer XSS sanitization & safe link policy', () => {
  it('내부 경로(/), 앵커(#), mailto 링크는 허용하고 target="_blank"를 붙이지 않는다', () => {
    const html = renderMarkdown(
      '[내부 글](/lab/spring-boot-4) [섹션](#overview) [메일](mailto:test@example.com)',
    );

    expect(html).toContain('href="/lab/spring-boot-4"');
    expect(html).toContain('href="#overview"');
    expect(html).toContain('href="mailto:test@example.com"');
    expect(html).not.toContain('target="_blank"');
  });

  it('외부 http/https 링크에는 target="_blank"와 rel="noopener noreferrer"를 강제한다', () => {
    const html = renderMarkdown('[GitHub](https://github.com/bawool-dev/homelab-web)');

    expect(html).toContain('href="https://github.com/bawool-dev/homelab-web"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('프로토콜 상대 URL(//evil.example)은 href 속성을 제거해 오픈 리다이렉트/피싱을 차단한다', () => {
    const html = renderMarkdown('[의심 링크](//evil.example/phish)');

    expect(html).toContain('>의심 링크</a>');
    expect(html).not.toContain('href="//evil.example');
    expect(html).not.toContain('target="_blank"');
  });

  it('javascript:, data:, vbscript: 위험 스킴 링크는 href 속성을 제거한다', () => {
    const html = renderMarkdown(
      '[js](javascript:alert(1)) [data](data:text/html;base64,PHNjcmlwdD4=) [vbs](vbscript:msgbox(1))',
    );

    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('data:text/html');
    expect(html).not.toContain('vbscript:');
    expect(html).not.toContain('href=');
  });

  it('원시 HTML 스크립트 및 이벤트 핸들러 XSS 페이로드는 실행 가능한 태그로 렌더링되지 않는다', () => {
    const html = renderMarkdown(
      [
        '안전한 문단',
        '<script>alert("xss")</script>',
        '<img src="x" onerror="alert(1)" />',
        '<iframe src="https://evil.example"></iframe>',
        '<a href="https://example.com" onclick="alert(2)">click</a>',
      ].join('\n\n'),
    );

    expect(html).toContain('안전한 문단');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror=');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('onclick=');
  });

  it('GFM 테이블과 코드 블록은 정상 렌더링되고 하이라이팅 클래스가 적용된다', () => {
    const html = renderMarkdown(
      [
        '| 항목 | 상태 |',
        '| --- | --- |',
        '| Spring Boot | 4.2.1 |',
        '',
        '```java',
        'var ok = true;',
        '```',
      ].join('\n'),
    );

    expect(html).toContain('<table>');
    expect(html).toContain('<td>4.2.1</td>');
    expect(html).toContain('hljs');
    expect(html).toContain('language-java');
  });
});
