package com.homelab.web;

import com.homelab.web.domain.category.Category;
import com.homelab.web.domain.category.CategoryRepository;
import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.domain.project.ProjectType;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.TimeZone;

/**
 * 로컬 UI 프리뷰 전용 실행기 (src/test 위치 -> 운영 bootJar에는 포함되지 않음).
 */
public class LocalPreviewLauncher {

    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Seoul"));
        SpringApplication.run(new Class<?>[]{HomelabWebApplication.class, LocalPreviewSeederConfig.class}, args);
    }

    @Configuration
    @Profile("local-h2")
    static class LocalPreviewSeederConfig {

        @Bean
        ApplicationRunner previewSeedRunner(
                CategoryRepository categoryRepository,
                PostRepository postRepository,
                ProjectRepository projectRepository
        ) {
            return args -> {
                if (postRepository.count() == 0) {
                    List<Category> cats = categoryRepository.findAllByOrderBySortOrderAscIdAsc();
                    Category homelab = cats.get(0);
                    Category docs = cats.get(1);
                    Category trouble = cats.get(2);
                    LocalDateTime now = LocalDateTime.of(2026, 12, 7, 10, 0);

                    postRepository.save(new Post(
                            homelab, null,
                            "Proxmox VE Ubuntu Server VM 초기 세팅 가이드",
                            "proxmox-ubuntu-vm-init",
                            "고정 IP, SSH 키 인증, UFW 방화벽 및 Docker Compose 설치까지 한 번에 정리합니다.",
                            """
                            ## 1. 네트워크 및 방화벽 기본 정책

                            외부에는 `80/443` 포트만 열고, Proxmox(`8006`)·MariaDB(`3306`)·SSH는 내부망 전용으로 제한합니다.

                            ```bash
                            sudo ufw default deny incoming
                            sudo ufw allow 80/tcp
                            sudo ufw allow 443/tcp
                            sudo ufw enable
                            ```

                            ## 2. Docker Compose 구성

                            Nginx 리버스 프록시 + Spring Boot + MariaDB 11.4 컨테이너를 내부 브리지 네트워크로 분리했습니다.
                            """,
                            PostStatus.PUBLISHED, now
                    ));

                    postRepository.save(new Post(
                            docs, null,
                            "Spring Security 6 SPA 세션 쿠키 및 CSRF 보호 구조",
                            "spring-security-spa-csrf",
                            "React SPA 환경에서 HttpOnly 세션 쿠키와 XSRF-TOKEN 헤더를 안전하게 연동하는 방법입니다.",
                            """
                            ## 왜 CookieCsrfTokenRepository인가?

                            세션 쿠키는 `HttpOnly; SameSite=Lax; Secure`로 보호하고, CSRF 토큰 쿠키(`XSRF-TOKEN`)는 Axios가 읽어 `X-XSRF-TOKEN` 헤더로 전송합니다.

                            ```java
                            CookieCsrfTokenRepository repo = CookieCsrfTokenRepository.withHttpOnlyFalse();
                            repo.setCookieCustomizer(c -> c.sameSite("Lax"));
                            ```
                            """,
                            PostStatus.PUBLISHED, now.minusDays(2)
                    ));

                    postRepository.save(new Post(
                            trouble, null,
                            "Hibernate 6 ddl-auto: validate와 MariaDB JSON/BOOLEAN 정합성 해결",
                            "hibernate6-mariadb-validate-fix",
                            "Flyway 마이그레이션과 H2 테스트·MariaDB 11.4 운영 환경의 컬럼 타입 차이를 정리했습니다.",
                            """
                            ## 트러블슈팅 요약

                            1. `TINYINT(1)` 대신 `BOOLEAN NOT NULL DEFAULT FALSE` 사용으로 MariaDB·H2 동시 호환
                            2. JSON 컬럼은 `LONGTEXT` + Jackson `AttributeConverter`로 이중 인코딩 및 방언 차이 제거
                            3. `DATETIME` 초 단위 정밀도에 맞춰 `truncatedTo(ChronoUnit.SECONDS)` 적용
                            """,
                            PostStatus.PUBLISHED, now.minusDays(4)
                    ));
                }

                if (projectRepository.count() == 0) {
                    projectRepository.save(new Project(
                            null,
                            "개인 홈랩 웹사이트",
                            "homelab-web",
                            ProjectType.DEV,
                            "Spring Boot 3 + MariaDB 11.4 + React 기반 개인 포트폴리오 및 홈랩 기술 문서 플랫폼",
                            """
                            ## 프로젝트 개요

                            개인 PR, IT 포트폴리오, 홈랩 구축기 관리를 하나의 플랫폼으로 통합했습니다.

                            - **Backend:** Java 21, Spring Boot 3.4, Spring Data JPA, Spring Security, Flyway
                            - **Frontend:** React 19, Vite, TypeScript, Tailwind CSS
                            - **Infra:** Proxmox VE, Ubuntu Server, Docker Compose, Nginx, Let's Encrypt
                            """,
                            List.of("Java 21", "Spring Boot 3", "MariaDB 11.4", "React", "Docker"),
                            "기획 · 백엔드 · 프론트엔드 · 인프라 단독 구축",
                            LocalDate.of(2026, 12, 1), null,
                            "https://github.com/bawool-dev/homelab-web", null,
                            true, true, 10
                    ));

                    projectRepository.save(new Project(
                            null,
                            "Proxmox VE 홈랩 인프라 구축",
                            "proxmox-homelab-infra",
                            ProjectType.INFRA,
                            "가정용 네트워크와 분리된 Proxmox VE 단일 노드 가상화 및 자동 백업 환경 구성",
                            """
                            ## 인프라 아키텍처

                            - `pve01` 호스트 위 Ubuntu Server VM 운영
                            - `mariadb-dump` 일일 백업(7일 보관) 및 `vzdump` 주간 VM 백업
                            - Nginx HTTPS(TLS 1.2+) 및 관리자 경로 Rate Limit 적용
                            """,
                            List.of("Proxmox VE", "Ubuntu Server", "Nginx", "Let's Encrypt"),
                            "인프라 설계 및 운영",
                            LocalDate.of(2026, 10, 1), null,
                            null, null,
                            true, true, 20
                    ));
                }
            };
        }
    }
}
