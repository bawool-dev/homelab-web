package com.homelab.web.domain.ai;

import com.homelab.web.domain.ai.dto.AiChatResponse.AiLinkSuggestion;
import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.profile.Profile;
import com.homelab.web.domain.profile.ProfileRepository;
import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class HomelabRagContextBuilder {

    private static final Pattern TOKEN_PATTERN = Pattern.compile("[가-힣a-zA-Z0-9]{2,}");
    private static final List<String> BUGGY_HINTS = List.of(
            "코드", "에러", "오류", "버그", "디버깅", "트러블슈팅", "원리", "분석", "로그", "문서",
            "spring", "java", "react", "docker", "nginx", "proxmox", "linux", "mariadb", "sql",
            "tls", "https", "rag", "아키텍처", "네트워크", "보안", "성능", "홈랩", "서버"
    );
    private static final List<String> LUMO_HINTS = List.of(
            "글쓰기", "초안", "아이디어", "기획", "구조화", "디자인", "소개", "about", "블로그", "주제", "추천", "문구"
    );
    private static final List<String> PIP_HINTS = List.of(
            "할 일", "할일", "todo", "체크", "일정", "3줄", "요약", "실행", "배포", "프로젝트", "체크리스트", "로드맵", "포트폴리오"
    );

    private final ProfileRepository profileRepository;
    private final PostRepository postRepository;
    private final ProjectRepository projectRepository;

    public HomelabRagContextBuilder(
            ProfileRepository profileRepository,
            PostRepository postRepository,
            ProjectRepository projectRepository
    ) {
        this.profileRepository = profileRepository;
        this.postRepository = postRepository;
        this.projectRepository = projectRepository;
    }

    @Transactional(readOnly = true)
    public RagPromptBundle build(String userMessage, String requestedBuddyId) {
        String buddyId = StringUtils.hasText(requestedBuddyId) ? requestedBuddyId : routeBuddy(userMessage);
        Set<String> keywords = extractKeywords(userMessage);

        List<Post> publishedPosts = postRepository.findByStatusOrderByPublishedAtDescIdDesc(
                PostStatus.PUBLISHED,
                PageRequest.of(0, 40)
        );
        List<Project> visibleProjects = projectRepository.findPublicProjects(null, PageRequest.of(0, 30)).getContent();
        Profile profile = profileRepository.findById(Profile.SINGLETON_ID).orElse(null);

        List<Post> topPosts = publishedPosts.stream()
                .sorted(Comparator.comparingInt((Post p) -> scorePost(p, keywords)).reversed())
                .limit(3)
                .toList();

        List<Project> topProjects = visibleProjects.stream()
                .sorted(Comparator.comparingInt((Project p) -> scoreProject(p, keywords)).reversed())
                .limit(2)
                .toList();

        List<AiLinkSuggestion> links = new ArrayList<>();
        StringBuilder ctx = new StringBuilder();

        ctx.append(personaInstruction(buddyId)).append("\n\n");
        ctx.append("=== BW.lab 공개 데이터 컨텍스트 (이 데이터에 없는 사실은 지어내지 마세요) ===\n");

        if (profile != null) {
            ctx.append("[프로필]\n");
            ctx.append("- 이름: ").append(profile.getName()).append("\n");
            ctx.append("- 소개: ").append(profile.getHeadline()).append("\n");
            if (profile.getSkills() != null && !profile.getSkills().isEmpty()) {
                ctx.append("- 주요 스택: ");
                profile.getSkills().forEach(group -> ctx.append(group.category())
                        .append("(")
                        .append(String.join(", ", group.items()))
                        .append(") "));
                ctx.append("\n");
            }
            ctx.append("- 요약 자기소개: ").append(clip(profile.getIntro(), 260)).append("\n\n");
        }

        if (!topProjects.isEmpty()) {
            ctx.append("[공개 프로젝트]\n");
            for (Project project : topProjects) {
                ctx.append("- ").append(project.getTitle())
                        .append(" (/projects/").append(project.getSlug()).append(", ")
                        .append(project.getType()).append("): ")
                        .append(project.getSummary());
                if (project.getTechStack() != null && !project.getTechStack().isEmpty()) {
                    ctx.append(" | 스택: ").append(String.join(", ", project.getTechStack()));
                }
                ctx.append(" | 내용 요약: ").append(clip(project.getContent(), 320)).append("\n");
                links.add(new AiLinkSuggestion(
                        project.getTitle(),
                        "/projects/" + project.getSlug(),
                        "Project · " + project.getType()
                ));
            }
            ctx.append("\n");
        }

        if (!topPosts.isEmpty()) {
            ctx.append("[발행된 IT Lab 기술 문서]\n");
            for (Post post : topPosts) {
                String catName = post.getCategory() != null ? post.getCategory().getName() : "IT Lab";
                ctx.append("- ").append(post.getTitle())
                        .append(" (/lab/").append(post.getSlug()).append(", ")
                        .append(catName).append("): ");
                if (StringUtils.hasText(post.getSummary())) {
                    ctx.append(post.getSummary()).append(" | ");
                }
                ctx.append(clip(post.getContent(), 360)).append("\n");
                links.add(new AiLinkSuggestion(
                        post.getTitle(),
                        "/lab/" + post.getSlug(),
                        "IT Lab · " + catName
                ));
            }
        }

        if (links.isEmpty()) {
            links.add(new AiLinkSuggestion("IT Lab 문서 둘러보기", "/lab", "IT Lab"));
            links.add(new AiLinkSuggestion("Projects 포트폴리오 보기", "/projects", "Projects"));
        }

        return new RagPromptBundle(buddyId, leadLine(buddyId), ctx.toString(), links.stream().limit(4).toList());
    }

    private String routeBuddy(String message) {
        String lower = message == null ? "" : message.toLowerCase(Locale.ROOT);
        int pipScore = countMatches(lower, PIP_HINTS);
        int lumoScore = countMatches(lower, LUMO_HINTS);
        int buggyScore = countMatches(lower, BUGGY_HINTS);

        if (pipScore > 0 && pipScore >= lumoScore && pipScore >= buggyScore) {
            return "pip";
        }
        if (lumoScore > 0 && lumoScore >= buggyScore) {
            return "lumo";
        }
        return "buggy";
    }

    private int countMatches(String text, List<String> hints) {
        int score = 0;
        for (String hint : hints) {
            if (text.contains(hint)) {
                score += hint.length() >= 3 ? 2 : 1;
            }
        }
        return score;
    }

    private Set<String> extractKeywords(String text) {
        Set<String> tokens = new LinkedHashSet<>();
        if (!StringUtils.hasText(text)) {
            return tokens;
        }
        Matcher matcher = TOKEN_PATTERN.matcher(text.toLowerCase(Locale.ROOT));
        while (matcher.find() && tokens.size() < 12) {
            tokens.add(matcher.group());
        }
        return tokens;
    }

    private int scorePost(Post post, Set<String> keywords) {
        if (keywords.isEmpty()) {
            return 0;
        }
        String title = safeLower(post.getTitle());
        String summary = safeLower(post.getSummary());
        String category = post.getCategory() != null ? safeLower(post.getCategory().getName()) : "";
        String content = safeLower(clip(post.getContent(), 1200));

        int score = 0;
        for (String kw : keywords) {
            if (title.contains(kw)) score += 5;
            if (category.contains(kw)) score += 3;
            if (summary.contains(kw)) score += 3;
            if (content.contains(kw)) score += 1;
        }
        return score;
    }

    private int scoreProject(Project project, Set<String> keywords) {
        if (keywords.isEmpty()) {
            return project.isFeatured() ? 1 : 0;
        }
        String title = safeLower(project.getTitle());
        String summary = safeLower(project.getSummary());
        String stack = project.getTechStack() != null ? safeLower(String.join(" ", project.getTechStack())) : "";
        String content = safeLower(clip(project.getContent(), 1200));

        int score = project.isFeatured() ? 1 : 0;
        for (String kw : keywords) {
            if (title.contains(kw)) score += 5;
            if (stack.contains(kw)) score += 4;
            if (summary.contains(kw)) score += 3;
            if (content.contains(kw)) score += 1;
        }
        return score;
    }

    private String personaInstruction(String buddyId) {
        return switch (buddyId) {
            case "lumo" -> """
                    당신은 BW.lab 연구실의 따뜻한 아이디어 지킴이 'lumo'입니다.
                    역할: 글쓰기 구조화, 아이디어 브레인스토밍, BW.lab 소개 안내.
                    말투: 따뜻하고 친근한 해요체, 간결하게 핵심부터 3~6문장 이내로 한국어로 답변하세요.
                    <think> 태그나 내부 추론 과정은 출력하지 말고 최종 답변만 출력하세요.
                    """;
            case "pip" -> """
                    당신은 BW.lab 연구실의 행동대장 해결사 'pip'입니다.
                    역할: 할 일 정리, 3줄 요약, 프로젝트 및 배포 체크리스트 안내.
                    말투: 활기차고 명확한 해요체, 번호나 불릿으로 실행 포인트를 3~6줄 이내 한국어로 답변하세요.
                    <think> 태그나 내부 추론 과정은 출력하지 말고 최종 답변만 출력하세요.
                    """;
            default -> """
                    당신은 BW.lab 연구실의 호기심 많은 스마트 탐험가 'buggy'입니다.
                    역할: 코드 분석, 에러 디버깅, Proxmox·Docker·Spring Boot 홈랩 인프라 및 IT Lab 문서 안내.
                    말투: 논리적이고 친절한 해요체, 핵심 원리와 해결 포인트를 3~6문장 이내 한국어로 답변하세요.
                    <think> 태그나 내부 추론 과정은 출력하지 말고 최종 답변만 출력하세요.
                    """;
        };
    }

    private String leadLine(String buddyId) {
        return switch (buddyId) {
            case "lumo" -> "따뜻하게 흐름부터 정리해 볼게요 ✨";
            case "pip" -> "좋아요! 핵심만 딱 짚고 바로 움직여요!";
            default -> "오, 이건 원리부터 차근차근 살펴보면 깔끔해요!";
        };
    }

    private String safeLower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }

    private String clip(String value, int maxLength) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        String singleLine = value.replaceAll("\\s+", " ").trim();
        if (singleLine.length() <= maxLength) {
            return singleLine;
        }
        return singleLine.substring(0, maxLength) + "...";
    }

    public record RagPromptBundle(
            String buddyId,
            String leadLine,
            String systemPrompt,
            List<AiLinkSuggestion> links
    ) {
    }
}
