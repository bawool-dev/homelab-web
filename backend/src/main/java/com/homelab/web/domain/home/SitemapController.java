package com.homelab.web.domain.home;

import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.TimeUnit;

@RestController
public class SitemapController {

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE;
    private static final int MAX_SITEMAP_ITEMS = 1000;

    private final PostRepository postRepository;
    private final ProjectRepository projectRepository;
    private final String configuredSiteUrl;

    public SitemapController(
            PostRepository postRepository,
            ProjectRepository projectRepository,
            @Value("${app.site-url:}") String configuredSiteUrl
    ) {
        this.postRepository = postRepository;
        this.projectRepository = projectRepository;
        this.configuredSiteUrl = configuredSiteUrl == null ? "" : configuredSiteUrl.trim().replaceAll("/+$", "");
    }

    @GetMapping(value = "/sitemap.xml", produces = MediaType.APPLICATION_XML_VALUE)
    @Transactional(readOnly = true)
    public ResponseEntity<String> sitemap() {
        String baseUrl = resolveBaseUrl();
        List<Post> publishedPosts = postRepository.findByStatusOrderByPublishedAtDescIdDesc(
                PostStatus.PUBLISHED,
                PageRequest.of(0, MAX_SITEMAP_ITEMS)
        );
        List<Project> visibleProjects = projectRepository.findPublicProjects(
                null,
                PageRequest.of(0, MAX_SITEMAP_ITEMS)
        ).getContent();

        StringBuilder xml = new StringBuilder(2048);
        xml.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        xml.append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");

        appendUrl(xml, baseUrl + "/", null, "weekly", "1.0");
        appendUrl(xml, baseUrl + "/about", null, "monthly", "0.8");
        appendUrl(xml, baseUrl + "/lab", null, "weekly", "0.9");
        appendUrl(xml, baseUrl + "/projects", null, "weekly", "0.9");

        for (Post post : publishedPosts) {
            LocalDateTime lastMod = post.getUpdatedAt() != null ? post.getUpdatedAt() : post.getPublishedAt();
            appendUrl(xml, baseUrl + "/lab/" + post.getSlug(), lastMod, "monthly", "0.8");
        }

        for (Project project : visibleProjects) {
            appendUrl(xml, baseUrl + "/projects/" + project.getSlug(), project.getUpdatedAt(), "monthly", "0.8");
        }

        xml.append("</urlset>\n");

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/xml; charset=UTF-8"))
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePublic())
                .body(xml.toString());
    }

    private String resolveBaseUrl() {
        if (StringUtils.hasText(configuredSiteUrl)) {
            return configuredSiteUrl;
        }
        return ServletUriComponentsBuilder.fromCurrentContextPath()
                .build()
                .toUriString()
                .replaceAll("/+$", "");
    }

    private void appendUrl(
            StringBuilder xml,
            String loc,
            LocalDateTime lastMod,
            String changeFreq,
            String priority
    ) {
        xml.append("  <url>\n");
        xml.append("    <loc>").append(escapeXml(loc)).append("</loc>\n");
        if (lastMod != null) {
            xml.append("    <lastmod>").append(DATE_FORMATTER.format(lastMod.toLocalDate())).append("</lastmod>\n");
        }
        xml.append("    <changefreq>").append(changeFreq).append("</changefreq>\n");
        xml.append("    <priority>").append(priority).append("</priority>\n");
        xml.append("  </url>\n");
    }

    private String escapeXml(String value) {
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }
}
