package com.homelab.web.domain.ai;

import com.homelab.web.domain.ai.dto.AiChatRequest.AiHistoryTurn;
import com.homelab.web.domain.ai.dto.AiChatResponse.AiCitation;
import com.homelab.web.domain.ai.dto.AiChatResponse.AiLinkSuggestion;
import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.profile.Profile;
import com.homelab.web.domain.profile.ProfileRepository;
import com.homelab.web.domain.profile.dto.CoreCompetencyDto;
import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class HomelabRagContextBuilder {

    private static final Pattern TOKEN_PATTERN = Pattern.compile("[가-힣a-zA-Z0-9]{2,}");
    private static final Pattern HEADING_PATTERN = Pattern.compile("^#{1,3}\\s+(.+)$");
    private static final Pattern KOREAN_PARTICLE_SUFFIX = Pattern.compile(
            "(에서|으로|까지|부터|이나|처럼|보다|라고|하고|은|는|이|가|을|를|의|에|로|과|와|도|만|나)$"
    );

    private static final Set<String> STOPWORDS = Set.of(
            "어떻게", "무엇", "무슨", "있나요", "없나요", "알려줘", "알려주세요", "설명해", "설명해줘",
            "궁금해", "궁금해요", "대해서", "대한", "여기서", "이거", "이것", "내용", "관련", "가장",
            "정말", "혹시", "좀", "해줘", "해주세요", "인가요", "할까요", "될까요", "뭐야", "뭔가요",
            "하나만", "소개해", "정리해", "요약해"
    );

    private static final List<String> PORTFOLIO_OVERVIEW_TRIGGERS = List.of(
            "대표 프로젝트", "프로젝트 소개", "포트폴리오", "대표작", "만든 프로젝트", "작업물"
    );

    private static final List<String> FOLLOW_UP_CUES = List.of(
            "자세히", "더 알려", "더 설명", "그거", "그건", "그걸", "그게", "이거", "이건",
            "방금", "아까", "이어서", "계속", "예시", "예를", "구체적", "다시", "요약", "핵심",
            "정리", "다음", "왜"
    );

    private static final List<String> PROFILE_DETAIL_CUES = List.of(
            "개발자", "소개", "자기소개", "경력", "이력", "강점", "장점", "역량",
            "실무", "경험", "회사", "채용", "어필", "연차", "커리어", "직무", "전공",
            "프로필", "누구", "면접", "이직", "협업", "이메일", "연락", "계기",
            "만든 이유", "운영 이유", "구축 이유", "시작한 이유", "직접 운영",
            "철학", "목표", "about", "bw", "성장"
    );

    private static final int MAX_FOCUSED_CONTENT_CHARS = 1800;
    private static final int MAX_SECTION_CHARS = 520;

    private static final List<String> BUGGY_HINTS = List.of(
            // 개발 · 에러 · 디버깅 · 백엔드/프론트
            "코드", "에러", "오류", "버그", "디버깅", "트러블슈팅", "트러블", "예외", "exception", "컴파일", "빌드",
            "테스트", "리팩토링", "api", "rest", "jpa", "sql", "쿼리", "db", "데이터베이스", "인덱스", "트랜잭션",
            "spring", "스프링", "java", "자바", "react", "리액트", "typescript", "gradle", "npm", "vite", "번들",
            "프론트", "프론트엔드", "백엔드", "인프라", "스택", "기술", "기술 스택", "기술스택",
            "개발 기술", "개발기술", "대표 기술", "대표기술", "주력 기술", "주력기술", "프로그래밍", "프레임워크", "라이브러리",
            "git", "깃", "github", "깃허브",
            "sse", "스트리밍", "캐시", "캐싱", "동시성",
            // 홈랩 · 인프라 · 네트워크 · 보안 · 운영/배포
            "홈랩", "서버", "미니pc", "proxmox", "프록스목스", "docker", "도커", "컨테이너", "compose",
            "nginx", "엔진엑스", "linux", "리눅스", "ubuntu", "우분투", "mariadb", "마리아", "sqlite",
            "네트워크", "공유기", "포트", "포트포워딩", "방화벽", "ufw", "cloudflare", "클라우드플레어",
            "도메인", "dns", "ssl", "tls", "https", "인증서", "보안", "csrf", "쿠키", "세션", "백업",
            "복구", "cron", "로그", "모니터링", "배포", "운영", "운영되", "어떻게 운영", "운영 방식", "운영방식",
            "운영 구조", "운영 환경", "사이트 구조", "웹사이트 구조", "서비스 구조", "어떻게 돌아",
            "점검", "자동화", "systemd", "lxc",
            "쿠버네티스", "k8s", "aws", "eks", "클러스터", "클라우드", "장애", "로그인", "트래픽",
            // AI · 로컬 LLM · 원리/분석
            "ai", "llm", "rag", "벡터", "임베딩", "ollama", "올라마", "magnitude", "gemma", "젬마",
            "qwen", "큐웬", "모델", "프롬프트", "라우팅", "라우터", "2-pass", "어떻게 나눠",
            "아키텍처", "구조", "원리", "개념", "비교", "차이",
            "분석", "성능", "최적화", "부하", "메모리", "ram", "cpu", "문서", "가이드", "원인", "해결",
            "돌아가", "방법"
    );

    private static final List<String> LUMO_HINTS = List.of(
            // 글쓰기 · 기획 · 디자인 · 브랜딩 · 캐릭터
            "글쓰기", "초안", "브레인스토밍", "아이디어", "기획", "구조화", "정리", "방향",
            "컨셉", "콘셉트", "디자인", "ui", "ux", "색상", "컬러", "폰트", "레이아웃", "시안",
            "스토리", "주제", "제목", "문구", "슬로건", "카피", "블로그", "포스팅", "회고", "에세이", "메모",
            "캐릭터", "버디",
            // 소개 · 경력 · 계기 · 협업 · 고민 · 일상 대화 · 커리어/어필
            "소개", "자기소개", "개발자", "about", "프로필", "이력", "경력", "누구", "이름", "별명",
            "계기", "동기", "성장", "이직", "협업", "성격", "가치관", "철학", "목표", "왜 직접", "직접 운영",
            "만든 이유", "구축 이유", "운영 이유", "시작한 이유", "만든 계기", "개발 계기",
            "고민", "생각", "영감", "느낌", "분위기", "어때", "추천", "조언", "진로", "커리어", "공부", "취미",
            "커피", "기억", "기분", "면접", "어필", "강조", "확장", "개선", "브랜딩", "포인트", "장점", "강점", "특징",
            "인사", "안녕", "반가워", "뭐해", "심심", "피곤", "힘들", "힘든", "우울", "위로", "이메일", "email", "연락"
    );

    // 출력 형식·실행 액션 의도가 뚜렷한 키워드(요약·체크리스트·할일·일정·응원)는 주제가 기술이어도 pip이 압축·정리하도록 가중치(+3) 부여
    private static final Set<String> PIP_STRONG_HINTS = Set.of(
            "3줄", "요약", "한눈에", "핵심만", "한줄", "한 줄", "tldr",
            "할 일", "할일", "todo", "투두", "체크리스트", "일정", "스케줄", "우선순위",
            "응원", "화이팅", "파이팅"
    );

    private static final List<String> PIP_HINTS = List.of(
            // 실행 · 할 일 · 일정 · 빠른 요약 · 체크리스트 · 응원 (일반 회화 단어 제외)
            "할 일", "할일", "todo", "투두", "체크", "체크리스트", "일정", "스케줄", "계획", "플랜",
            "3줄", "요약", "한눈에", "핵심만", "한줄", "한 줄", "tldr",
            "우선순위", "액션", "실행", "마감", "로드맵",
            "응원", "화이팅", "파이팅", "힘내", "가즈아", "해치우자"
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
        return build(userMessage, requestedBuddyId, null, null);
    }

    @Transactional(readOnly = true)
    public RagPromptBundle build(
            String userMessage,
            String requestedBuddyId,
            String contextType,
            String contextSlug
    ) {
        return build(userMessage, requestedBuddyId, contextType, contextSlug, null, null);
    }

    @Transactional(readOnly = true)
    public RagPromptBundle build(
            String userMessage,
            String requestedBuddyId,
            String contextType,
            String contextSlug,
            String lastBuddyId,
            List<AiHistoryTurn> history
    ) {
        String validLastBuddy = normalizeBuddyId(lastBuddyId);
        RouteDecision decision = decideBuddy(userMessage, requestedBuddyId, validLastBuddy);
        Set<String> keywords = extractKeywords(userMessage);

        List<Post> publishedPosts = postRepository.findByStatusOrderByPublishedAtDescIdDesc(
                PostStatus.PUBLISHED,
                PageRequest.of(0, 40)
        );
        List<Project> visibleProjects = projectRepository.findPublicProjects(null, PageRequest.of(0, 30)).getContent();
        Profile profile = profileRepository.findById(Profile.SINGLETON_ID).orElse(null);

        // #6 현재 보고 있는 공개 문서 컨텍스트 (DRAFT 게시글 / 비공개 프로젝트는 절대 로드하지 않음)
        Post focusedPost = null;
        Project focusedProject = null;
        if ("POST".equals(contextType) && StringUtils.hasText(contextSlug)) {
            focusedPost = postRepository.findBySlugAndStatus(contextSlug.trim(), PostStatus.PUBLISHED).orElse(null);
        } else if ("PROJECT".equals(contextType) && StringUtils.hasText(contextSlug)) {
            focusedProject = projectRepository.findBySlugAndVisibleTrue(contextSlug.trim()).orElse(null);
        }

        // #5 소제목 단위 섹션 청킹 및 매칭 스코어 계산 (0점 무관 문서는 컨텍스트·링크에서 제외)
        String focusedPostSlug = focusedPost != null ? focusedPost.getSlug() : null;
        String focusedProjectSlug = focusedProject != null ? focusedProject.getSlug() : null;

        List<ScoredPost> matchedPosts = publishedPosts.stream()
                .filter(p -> !p.getSlug().equals(focusedPostSlug))
                .map(p -> scorePost(p, keywords))
                .filter(sp -> sp.score() > 0)
                .sorted(Comparator.comparingInt(ScoredPost::score).reversed())
                .limit(focusedPost != null ? 1 : 2)
                .toList();

        boolean portfolioOverview = isPortfolioOverviewQuery(userMessage);
        int projectLimit = (focusedProject == null && (portfolioOverview || matchedPosts.isEmpty())) ? 2 : 1;
        List<ScoredProject> matchedProjects = visibleProjects.stream()
                .filter(pr -> !pr.getSlug().equals(focusedProjectSlug))
                .map(pr -> scoreProject(pr, keywords))
                .filter(sp -> sp.score() > 0)
                .sorted(Comparator.comparingInt(ScoredProject::score).reversed()
                        .thenComparing(sp -> sp.project().isFeatured(), Comparator.reverseOrder()))
                .limit(projectLimit)
                .toList();

        // "조금 더 자세히 설명해 줘" 같은 짧은 꼬리 질문으로 현재 문장 매칭이 0건일 때만 직전 사용자 질문의 키워드로 RAG 보조 검색
        // (무관한 새 질문에 이전 턴 문서·인용 배지가 딸려 나오는 현상 방지)
        String lastUserMessage = findLastUserMessage(history);
        boolean likelyFollowUp = isLikelyFollowUpQuery(userMessage, keywords);
        boolean followUpPortfolioOverview = likelyFollowUp
                && matchedPosts.isEmpty()
                && StringUtils.hasText(lastUserMessage)
                && isPortfolioOverviewQuery(lastUserMessage);
        if (matchedPosts.isEmpty() && matchedProjects.isEmpty()
                && focusedPost == null && focusedProject == null
                && likelyFollowUp
                && StringUtils.hasText(lastUserMessage)) {
            Set<String> followUpKeywords = new LinkedHashSet<>(keywords);
            followUpKeywords.addAll(extractKeywords(lastUserMessage));
            if (!followUpKeywords.isEmpty()) {
                matchedPosts = publishedPosts.stream()
                        .map(p -> scorePost(p, followUpKeywords))
                        .filter(sp -> sp.score() > 0)
                        .sorted(Comparator.comparingInt(ScoredPost::score).reversed())
                        .limit(2)
                        .toList();
                int followUpProjectLimit = (followUpPortfolioOverview || matchedPosts.isEmpty()) ? 2 : 1;
                matchedProjects = visibleProjects.stream()
                        .map(pr -> scoreProject(pr, followUpKeywords))
                        .filter(sp -> sp.score() > 0)
                        .sorted(Comparator.comparingInt(ScoredProject::score).reversed()
                                .thenComparing(sp -> sp.project().isFeatured(), Comparator.reverseOrder()))
                        .limit(followUpProjectLimit)
                        .toList();
            }
        }

        // "대표 프로젝트 소개/요약" 등 포트폴리오 총괄 질문에서는 직매칭이 0~1건뿐이어도 featured 프로젝트를 최대 2건까지 보충 제공
        if (focusedProject == null && matchedProjects.size() < 2 && (portfolioOverview || followUpPortfolioOverview)) {
            Set<String> existingSlugs = new LinkedHashSet<>();
            List<ScoredProject> merged = new ArrayList<>(matchedProjects);
            for (ScoredProject sp : matchedProjects) {
                existingSlugs.add(sp.project().getSlug());
            }
            for (Project pr : visibleProjects) {
                if (merged.size() >= 2) break;
                if (!pr.isFeatured() || existingSlugs.contains(pr.getSlug())) continue;
                merged.add(new ScoredProject(
                        pr,
                        1,
                        selectTopSections(splitMarkdownSections(pr.getContent()), keywords, 1)
                ));
                existingSlugs.add(pr.getSlug());
            }
            matchedProjects = merged;
        }

        Map<String, AiLinkSuggestion> linkMap = new LinkedHashMap<>();
        Map<String, AiCitation> citationMap = new LinkedHashMap<>();
        List<String> referencedSlugs = new ArrayList<>();
        StringBuilder ctx = new StringBuilder();

        ctx.append("=== BW.lab 공개 데이터 컨텍스트 (이 데이터에 없는 사실은 지어내지 마세요) ===\n");
        ctx.append("[BW.lab 사이트 메뉴 안내]\n");
        ctx.append("- About (/about): 개발자 소개, 핵심 역량, 경력 및 기술 스택\n");
        ctx.append("- Projects (/projects): 대표 프로젝트 상세 아키텍처 및 성과\n");
        ctx.append("- IT Lab (/lab): Proxmox·Docker·보안·트러블슈팅 실전 기술 문서\n\n");

        // 1) 현재 보고 있는 문서가 있으면 최우선 근거로 상세 섹션 주입 (#6)
        if (focusedPost != null) {
            String catName = focusedPost.getCategory() != null ? focusedPost.getCategory().getName() : "IT Lab";
            String path = "/lab/" + focusedPost.getSlug();
            List<MarkdownSection> focusedSections = selectFocusedSections(focusedPost.getContent(), keywords);
            ctx.append("[현재 방문자가 보고 있는 IT Lab 글 — 최우선 근거]\n");
            ctx.append("- 제목: ").append(focusedPost.getTitle()).append(" (").append(path).append(", ").append(catName).append(")\n");
            if (StringUtils.hasText(focusedPost.getSummary())) {
                ctx.append("- 요약: ").append(focusedPost.getSummary()).append("\n");
            }
            ctx.append("- 본문 관련 섹션:\n");
            ctx.append(formatFocusedSections(focusedPost.getContent(), focusedSections)).append("\n\n");
            linkMap.put(path, new AiLinkSuggestion(focusedPost.getTitle(), path, "현재 글 · " + catName));
            addCitations(citationMap, focusedPost.getTitle(), path, "POST", focusedSections, 2);
            referencedSlugs.add(path);
        } else if (focusedProject != null) {
            String path = "/projects/" + focusedProject.getSlug();
            List<MarkdownSection> focusedSections = selectFocusedSections(focusedProject.getContent(), keywords);
            ctx.append("[현재 방문자가 보고 있는 프로젝트 — 최우선 근거]\n");
            ctx.append("- 제목: ").append(focusedProject.getTitle()).append(" (").append(path).append(", ").append(focusedProject.getType()).append(")\n");
            ctx.append("- 요약: ").append(focusedProject.getSummary()).append("\n");
            if (StringUtils.hasText(focusedProject.getRole())) {
                ctx.append("- 역할: ").append(focusedProject.getRole()).append("\n");
            }
            if (focusedProject.getTechStack() != null && !focusedProject.getTechStack().isEmpty()) {
                ctx.append("- 기술 스택: ").append(String.join(", ", focusedProject.getTechStack())).append("\n");
            }
            ctx.append("- 본문 관련 섹션:\n");
            ctx.append(formatFocusedSections(focusedProject.getContent(), focusedSections)).append("\n\n");
            linkMap.put(path, new AiLinkSuggestion(focusedProject.getTitle(), path, "현재 프로젝트 · " + focusedProject.getType()));
            addCitations(citationMap, focusedProject.getTitle(), path, "PROJECT", focusedSections, 2);
            referencedSlugs.add(path);
        }

        // 2) 프로필 — 이름·한줄소개·주요스택은 항상 포함하고, 경력·자기소개 전문은 개발자/소개 질문 또는 매칭 문서가 없을 때만 주입 (CPU prefill 토큰 절감)
        boolean includeDetailedProfile = shouldIncludeDetailedProfile(
                userMessage,
                lastUserMessage,
                likelyFollowUp,
                decision.buddyId(),
                focusedPost != null || focusedProject != null,
                matchedPosts.isEmpty() && matchedProjects.isEmpty()
        );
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
            if (includeDetailedProfile) {
                if (profile.getCoreCompetencies() != null && !profile.getCoreCompetencies().isEmpty()) {
                    ctx.append("- 핵심 역량: ");
                    for (int i = 0; i < profile.getCoreCompetencies().size(); i++) {
                        CoreCompetencyDto comp = profile.getCoreCompetencies().get(i);
                        if (i > 0) ctx.append(" / ");
                        ctx.append(comp.title()).append("(").append(clip(comp.description(), 80)).append(")");
                    }
                    ctx.append("\n");
                }
                if (StringUtils.hasText(profile.getIntro())) {
                    ctx.append("- 자기소개: ").append(clip(profile.getIntro(), 320)).append("\n");
                }
                if (StringUtils.hasText(profile.getCareer())) {
                    ctx.append("- 경력 및 이력: ").append(clipPreserveLines(profile.getCareer(), 600)).append("\n");
                }
            }
            ctx.append("\n");
        }

        // 3) 매칭된 공개 프로젝트 (관련 섹션 중심; 포스트 동시 매칭 또는 2건 나란히 주입 시 각 1섹션으로 압축)
        if (!matchedProjects.isEmpty()) {
            ctx.append("[관련 공개 프로젝트]\n");
            int projectSectionCap = (matchedPosts.isEmpty() && matchedProjects.size() == 1) ? 2 : 1;
            for (ScoredProject sp : matchedProjects) {
                Project project = sp.project();
                String path = "/projects/" + project.getSlug();
                List<MarkdownSection> trimmedSections = sp.sections().stream().limit(projectSectionCap).toList();
                ctx.append("- ").append(project.getTitle())
                        .append(" (").append(path).append(", ")
                        .append(project.getType()).append("): ")
                        .append(project.getSummary());
                if (project.getTechStack() != null && !project.getTechStack().isEmpty()) {
                    ctx.append(" | 스택: ").append(String.join(", ", project.getTechStack()));
                }
                ctx.append("\n");
                appendSections(ctx, trimmedSections);
                linkMap.putIfAbsent(path, new AiLinkSuggestion(
                        project.getTitle(),
                        path,
                        "Project · " + project.getType()
                ));
                addCitations(citationMap, project.getTitle(), path, "PROJECT", trimmedSections, 1);
                if (!referencedSlugs.contains(path)) {
                    referencedSlugs.add(path);
                }
            }
            ctx.append("\n");
        }

        // 4) 매칭된 발행 IT Lab 글 (1위 글 최대 2섹션, 2위 글 핵심 1섹션으로 정예화)
        if (!matchedPosts.isEmpty()) {
            ctx.append("[관련 IT Lab 기술 문서]\n");
            for (int i = 0; i < matchedPosts.size(); i++) {
                ScoredPost sp = matchedPosts.get(i);
                Post post = sp.post();
                String catName = post.getCategory() != null ? post.getCategory().getName() : "IT Lab";
                String path = "/lab/" + post.getSlug();
                List<MarkdownSection> trimmedSections = sp.sections().stream().limit(i == 0 ? 2 : 1).toList();
                ctx.append("- ").append(post.getTitle())
                        .append(" (").append(path).append(", ")
                        .append(catName).append(")");
                if (StringUtils.hasText(post.getSummary())) {
                    ctx.append(": ").append(post.getSummary());
                }
                ctx.append("\n");
                appendSections(ctx, trimmedSections);
                linkMap.putIfAbsent(path, new AiLinkSuggestion(
                        post.getTitle(),
                        path,
                        "IT Lab · " + catName
                ));
                addCitations(citationMap, post.getTitle(), path, "POST", trimmedSections, 1);
                if (!referencedSlugs.contains(path)) {
                    referencedSlugs.add(path);
                }
            }
        }

        List<AiLinkSuggestion> links = linkMap.values().stream().limit(4).toList();
        List<AiCitation> citations = citationMap.values().stream().limit(4).toList();
        return new RagPromptBundle(
                decision.buddyId(),
                decision.autoRouteByLlm(),
                validLastBuddy,
                lastUserMessage,
                leadLine(decision.buddyId()),
                ctx.toString(),
                links,
                citations,
                referencedSlugs.stream().limit(6).toList()
        );
    }

    public String leadLine(String buddyId) {
        return BuddyPersona.fromId(buddyId).leadLine();
    }

    private RouteDecision decideBuddy(String message, String requestedBuddyId, String lastBuddyId) {
        if (StringUtils.hasText(requestedBuddyId)) {
            return new RouteDecision(requestedBuddyId, false);
        }

        String normalized = message == null ? "" : message.trim().toLowerCase(Locale.ROOT);
        int pipScore = countMatches(normalized, PIP_HINTS);
        int lumoScore = countMatches(normalized, LUMO_HINTS);
        int buggyScore = countMatches(normalized, BUGGY_HINTS);

        int maxScore = Math.max(pipScore, Math.max(lumoScore, buggyScore));
        if (maxScore == 0) {
            // 주어 없는 짧은 후속 질문("더 자세히", "왜?" 등)은 직전 버디를 기본값으로 유지
            String fallback = lastBuddyId != null ? lastBuddyId : heuristicFallbackBuddy(normalized);
            return new RouteDecision(fallback, true);
        }

        // 상위 2명 이상이 동점이거나, 약한 키워드 1~2개만 걸려 확신이 낮은 질문(maxScore < 3 또는 1·2위 차 < 2)은
        // 로컬 LLM(Gemma 4)이 '이번 질문의 실제 의도'를 보고 [BUDDY:...]로 직접 선택하도록 위임합니다.
        int[] sorted = new int[]{buggyScore, lumoScore, pipScore};
        java.util.Arrays.sort(sorted);
        int secondMaxScore = sorted[1];

        String fallback;
        if (buggyScore == maxScore) {
            fallback = "buggy";
        } else if (lumoScore == maxScore) {
            fallback = "lumo";
        } else {
            fallback = "pip";
        }

        boolean clearWinner = maxScore >= 3 && (maxScore - secondMaxScore) >= 2;
        return new RouteDecision(fallback, !clearWinner);
    }

    private String normalizeBuddyId(String buddyId) {
        if (!StringUtils.hasText(buddyId)) {
            return null;
        }
        String normalized = buddyId.trim().toLowerCase(Locale.ROOT);
        return ("buggy".equals(normalized) || "lumo".equals(normalized) || "pip".equals(normalized))
                ? normalized
                : null;
    }

    private boolean isLikelyFollowUpQuery(String userMessage, Set<String> keywords) {
        if (!StringUtils.hasText(userMessage)) {
            return false;
        }
        String normalized = userMessage.trim().toLowerCase(Locale.ROOT);
        for (String cue : FOLLOW_UP_CUES) {
            if (normalized.contains(cue)) {
                return true;
            }
        }
        return normalized.length() <= 16 && keywords.size() <= 2;
    }

    private String findLastUserMessage(List<AiHistoryTurn> history) {
        if (history == null || history.isEmpty()) {
            return null;
        }
        for (int i = history.size() - 1; i >= 0; i--) {
            AiHistoryTurn turn = history.get(i);
            if (turn != null && "user".equalsIgnoreCase(turn.role()) && StringUtils.hasText(turn.content())) {
                return turn.content().trim();
            }
        }
        return null;
    }

    private String heuristicFallbackBuddy(String normalized) {
        if (normalized.contains("?") || normalized.contains("왜") || normalized.contains("뭐")) {
            return "buggy";
        }
        if (normalized.contains("!") || normalized.length() <= 12) {
            return "pip";
        }
        return "lumo";
    }

    private int countMatches(String text, List<String> hints) {
        int score = 0;
        for (String hint : hints) {
            if (containsHint(text, hint)) {
                if (PIP_STRONG_HINTS.contains(hint)) {
                    score += 5;
                } else {
                    score += hint.length() >= 3 ? 2 : 1;
                }
            }
        }
        return score;
    }

    private boolean containsHint(String text, String hint) {
        if (!isAsciiAlphanumeric(hint)) {
            return text.contains(hint);
        }
        // 영문/숫자 키워드는 단어 경계를 확인해 "email"->"ai", "build"->"ui" 같은 오매칭 방지
        int len = hint.length();
        int idx = text.indexOf(hint);
        while (idx >= 0) {
            boolean leftOk = idx == 0 || !isAsciiAlnumChar(text.charAt(idx - 1));
            boolean rightOk = idx + len == text.length() || !isAsciiAlnumChar(text.charAt(idx + len));
            if (leftOk && rightOk) {
                return true;
            }
            idx = text.indexOf(hint, idx + 1);
        }
        return false;
    }

    private boolean isAsciiAlphanumeric(String value) {
        for (int i = 0; i < value.length(); i++) {
            if (!isAsciiAlnumChar(value.charAt(i))) {
                return false;
            }
        }
        return !value.isEmpty();
    }

    private boolean isAsciiAlnumChar(char c) {
        return (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9');
    }

    private boolean isPortfolioOverviewQuery(String userMessage) {
        String normalized = safeLower(userMessage);
        for (String trigger : PORTFOLIO_OVERVIEW_TRIGGERS) {
            if (normalized.contains(trigger)) {
                return true;
            }
        }
        return false;
    }

    private boolean shouldIncludeDetailedProfile(
            String userMessage,
            String lastUserMessage,
            boolean likelyFollowUp,
            String buddyId,
            boolean hasFocusedDocument,
            boolean noMatchedDocuments
    ) {
        if ("lumo".equals(buddyId)) {
            return true;
        }
        if (!hasFocusedDocument && noMatchedDocuments) {
            return true;
        }
        if (containsProfileDetailCue(userMessage)) {
            return true;
        }
        return likelyFollowUp && StringUtils.hasText(lastUserMessage) && containsProfileDetailCue(lastUserMessage);
    }

    private boolean containsProfileDetailCue(String text) {
        if (!StringUtils.hasText(text)) {
            return false;
        }
        String normalized = text.trim().toLowerCase(Locale.ROOT);
        for (String cue : PROFILE_DETAIL_CUES) {
            if (containsHint(normalized, cue)) {
                return true;
            }
        }
        return false;
    }

    Set<String> extractKeywords(String text) {
        Set<String> tokens = new LinkedHashSet<>();
        if (!StringUtils.hasText(text)) {
            return tokens;
        }
        Matcher matcher = TOKEN_PATTERN.matcher(text.toLowerCase(Locale.ROOT));
        while (matcher.find() && tokens.size() < 20) {
            String raw = matcher.group();
            if (!STOPWORDS.contains(raw)) {
                tokens.add(raw);
            }
            // 한국어 조사 제거 어간도 함께 추출 ("장애를" -> "장애", "원인은" -> "원인")
            String stemmed = KOREAN_PARTICLE_SUFFIX.matcher(raw).replaceFirst("");
            if (stemmed.length() >= 2 && !stemmed.equals(raw) && !STOPWORDS.contains(stemmed)) {
                tokens.add(stemmed);
            }
        }
        return tokens;
    }

    List<MarkdownSection> splitMarkdownSections(String content) {
        List<MarkdownSection> sections = new ArrayList<>();
        if (!StringUtils.hasText(content)) {
            return sections;
        }
        String[] lines = content.split("\\r?\\n");
        String currentHeading = "개요";
        StringBuilder currentBody = new StringBuilder();
        boolean inCodeFence = false;

        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.startsWith("```")) {
                inCodeFence = !inCodeFence;
                currentBody.append(line).append("\n");
                continue;
            }
            if (!inCodeFence) {
                Matcher headingMatcher = HEADING_PATTERN.matcher(trimmed);
                if (headingMatcher.matches()) {
                    String bodyStr = currentBody.toString().trim();
                    if (!bodyStr.isEmpty()) {
                        addSplitSections(sections, currentHeading, bodyStr);
                    }
                    currentHeading = headingMatcher.group(1).trim();
                    currentBody.setLength(0);
                    continue;
                }
            }
            currentBody.append(line).append("\n");
        }

        String tail = currentBody.toString().trim();
        if (!tail.isEmpty()) {
            addSplitSections(sections, currentHeading, tail);
        }
        return sections;
    }

    private void addSplitSections(List<MarkdownSection> out, String heading, String body) {
        String normalized = body.replaceAll("\\r\\n?", "\n").trim();
        if (normalized.length() <= MAX_SECTION_CHARS) {
            out.add(new MarkdownSection(heading, normalized));
            return;
        }

        List<String> chunks = new ArrayList<>();
        int start = 0;
        int len = normalized.length();
        while (start < len) {
            int remaining = len - start;
            if (remaining <= MAX_SECTION_CHARS) {
                chunks.add(normalized.substring(start).trim());
                break;
            }
            int limit = start + MAX_SECTION_CHARS;
            int splitAt = normalized.lastIndexOf("\n\n", limit);
            if (splitAt <= start + 180) {
                splitAt = normalized.lastIndexOf('\n', limit);
            }
            if (splitAt <= start + 180) {
                splitAt = normalized.lastIndexOf(' ', limit);
            }
            if (splitAt <= start + 180) {
                splitAt = limit;
            }
            String piece = normalized.substring(start, splitAt).trim();
            if (!piece.isEmpty()) {
                chunks.add(piece);
            }
            start = splitAt;
            while (start < len && Character.isWhitespace(normalized.charAt(start))) {
                start++;
            }
        }

        if (chunks.size() <= 1) {
            out.add(new MarkdownSection(heading, normalized));
            return;
        }
        for (int i = 0; i < chunks.size(); i++) {
            out.add(new MarkdownSection(heading + " (" + (i + 1) + "/" + chunks.size() + ")", chunks.get(i)));
        }
    }

    private ScoredPost scorePost(Post post, Set<String> keywords) {
        if (keywords.isEmpty()) {
            return new ScoredPost(post, 0, List.of());
        }
        String title = safeLower(post.getTitle());
        String summary = safeLower(post.getSummary());
        String category = post.getCategory() != null ? safeLower(post.getCategory().getName()) : "";

        int metaScore = 0;
        for (String kw : keywords) {
            if (title.contains(kw)) metaScore += 6;
            if (category.contains(kw)) metaScore += 3;
            if (summary.contains(kw)) metaScore += 3;
        }

        List<MarkdownSection> allSections = splitMarkdownSections(post.getContent());
        List<ScoredSection> scoredSections = scoreSections(allSections, keywords);
        int sectionScore = scoredSections.stream()
                .filter(s -> s.score() > 0)
                .limit(2)
                .mapToInt(ScoredSection::score)
                .sum();

        int totalScore = metaScore + sectionScore;
        if (totalScore <= 0) {
            return new ScoredPost(post, 0, List.of());
        }

        List<MarkdownSection> chosen = selectFromScored(allSections, scoredSections, 2);
        return new ScoredPost(post, totalScore, chosen);
    }

    private ScoredProject scoreProject(Project project, Set<String> keywords) {
        if (keywords.isEmpty()) {
            return new ScoredProject(project, 0, List.of());
        }
        String title = safeLower(project.getTitle());
        String summary = safeLower(project.getSummary());
        String stack = project.getTechStack() != null ? safeLower(String.join(" ", project.getTechStack())) : "";

        int metaScore = 0;
        for (String kw : keywords) {
            if (title.contains(kw)) metaScore += 6;
            if (stack.contains(kw)) metaScore += 4;
            if (summary.contains(kw)) metaScore += 3;
        }

        List<MarkdownSection> allSections = splitMarkdownSections(project.getContent());
        List<ScoredSection> scoredSections = scoreSections(allSections, keywords);
        int sectionScore = scoredSections.stream()
                .filter(s -> s.score() > 0)
                .limit(2)
                .mapToInt(ScoredSection::score)
                .sum();

        int totalScore = metaScore + sectionScore;
        if (totalScore <= 0) {
            return new ScoredProject(project, 0, List.of());
        }

        List<MarkdownSection> chosen = selectFromScored(allSections, scoredSections, 2);
        return new ScoredProject(project, totalScore, chosen);
    }

    private List<ScoredSection> scoreSections(List<MarkdownSection> sections, Set<String> keywords) {
        if (sections.isEmpty() || keywords.isEmpty()) {
            return List.of();
        }
        List<ScoredSection> result = new ArrayList<>(sections.size());
        for (int i = 0; i < sections.size(); i++) {
            MarkdownSection sec = sections.get(i);
            String headingLower = safeLower(sec.heading());
            String bodyLower = safeLower(sec.body());
            int score = 0;
            for (String kw : keywords) {
                if (headingLower.contains(kw)) score += 4;
                if (bodyLower.contains(kw)) score += 2;
            }
            result.add(new ScoredSection(i, sec, score));
        }
        result.sort(Comparator.comparingInt(ScoredSection::score).reversed().thenComparingInt(ScoredSection::index));
        return result;
    }

    private List<MarkdownSection> selectTopSections(List<MarkdownSection> allSections, Set<String> keywords, int maxCount) {
        if (allSections.isEmpty()) {
            return List.of();
        }
        List<ScoredSection> scored = scoreSections(allSections, keywords);
        return selectFromScored(allSections, scored, maxCount);
    }

    private List<MarkdownSection> selectFromScored(
            List<MarkdownSection> allSections,
            List<ScoredSection> scored,
            int maxCount
    ) {
        List<MarkdownSection> positive = scored.stream()
                .filter(s -> s.score() > 0)
                .limit(maxCount)
                .sorted(Comparator.comparingInt(ScoredSection::index))
                .map(ScoredSection::section)
                .toList();
        if (!positive.isEmpty()) {
            return positive;
        }
        return allSections.stream().limit(Math.min(maxCount, allSections.size())).toList();
    }

    private List<MarkdownSection> selectFocusedSections(String content, Set<String> keywords) {
        List<MarkdownSection> sections = splitMarkdownSections(content);
        if (sections.isEmpty()) {
            return List.of();
        }

        // 키워드에 매칭된 섹션을 우선 포함하고, 남은 예산에 앞 섹션부터 순서대로 채움
        List<ScoredSection> scored = scoreSections(sections, keywords);
        LinkedHashSet<Integer> chosenIndices = new LinkedHashSet<>();
        int budget = MAX_FOCUSED_CONTENT_CHARS;

        for (ScoredSection ss : scored) {
            if (ss.score() <= 0) break;
            int cost = Math.min(ss.section().body().length(), MAX_SECTION_CHARS) + ss.section().heading().length() + 16;
            if (cost <= budget || chosenIndices.isEmpty()) {
                chosenIndices.add(ss.index());
                budget -= cost;
            }
        }
        for (int i = 0; i < sections.size() && budget > 160; i++) {
            if (chosenIndices.contains(i)) continue;
            MarkdownSection sec = sections.get(i);
            int cost = Math.min(sec.body().length(), MAX_SECTION_CHARS) + sec.heading().length() + 16;
            if (cost <= budget || chosenIndices.isEmpty()) {
                chosenIndices.add(i);
                budget -= cost;
            }
        }

        return chosenIndices.stream().sorted().map(sections::get).toList();
    }

    private String formatFocusedSections(String rawContent, List<MarkdownSection> sections) {
        if (sections.isEmpty()) {
            return clipPreserveLines(rawContent, MAX_FOCUSED_CONTENT_CHARS);
        }
        StringBuilder sb = new StringBuilder();
        for (MarkdownSection sec : sections) {
            sb.append("  ### ").append(sec.heading()).append("\n");
            sb.append("  ").append(clip(sec.body(), MAX_SECTION_CHARS)).append("\n");
        }
        return sb.toString().stripTrailing();
    }

    private void addCitations(
            Map<String, AiCitation> citationMap,
            String title,
            String path,
            String type,
            List<MarkdownSection> sections,
            int maxPerDoc
    ) {
        if (sections == null || sections.isEmpty()) {
            return;
        }
        int added = 0;
        for (MarkdownSection sec : sections) {
            if (added >= maxPerDoc) break;
            String heading = sec.heading() != null ? sec.heading().trim() : "";
            if (heading.isEmpty()) continue;
            // 분할 번호 접미사 " (1/3)"은 표시 시 깔끔하게 정리
            String cleanHeading = heading.replaceAll("\\s*\\(\\d+/\\d+\\)$", "");
            String key = path + "|" + cleanHeading;
            if (!citationMap.containsKey(key)) {
                citationMap.put(key, new AiCitation(title, cleanHeading, path, type));
                added++;
            }
        }
    }

    private void appendSections(StringBuilder ctx, List<MarkdownSection> sections) {
        for (MarkdownSection sec : sections) {
            ctx.append("  [").append(sec.heading()).append("] ")
                    .append(clip(sec.body(), MAX_SECTION_CHARS))
                    .append("\n");
        }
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

    private String clipPreserveLines(String value, int maxLength) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        String normalized = value.replaceAll("\\r\\n?", "\n").replaceAll("\\n{3,}", "\n\n").trim();
        if (normalized.length() <= maxLength) {
            return normalized;
        }
        return normalized.substring(0, maxLength) + "...";
    }

    private record RouteDecision(String buddyId, boolean autoRouteByLlm) {
    }

    record MarkdownSection(String heading, String body) {
    }

    private record ScoredSection(int index, MarkdownSection section, int score) {
    }

    private record ScoredPost(Post post, int score, List<MarkdownSection> sections) {
    }

    private record ScoredProject(Project project, int score, List<MarkdownSection> sections) {
    }

    public record RagPromptBundle(
            String buddyId,
            boolean autoRouteByLlm,
            String lastBuddyId,
            String lastUserMessage,
            String leadLine,
            String ragContext,
            List<AiLinkSuggestion> links,
            List<AiCitation> citations,
            List<String> referencedSlugs
    ) {
        public String systemPrompt() {
            return systemPromptFor(buddyId);
        }

        public String systemPromptFor(String resolvedBuddyId) {
            return BuddyPersona.fromId(resolvedBuddyId).dedicatedSystemPrompt() + "\n\n" + ragContext;
        }

        public String classifierInput(String currentUserMessage) {
            String safeCurrent = currentUserMessage == null ? "" : currentUserMessage.trim();
            if (!StringUtils.hasText(lastUserMessage)) {
                return "최신 질문: " + safeCurrent;
            }
            return "직전 사용자 질문: " + lastUserMessage.trim() + "\n최신 질문: " + safeCurrent;
        }
    }
}
