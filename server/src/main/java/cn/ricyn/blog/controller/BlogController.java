package cn.ricyn.blog.controller;

import cn.ricyn.blog.dto.PostDetail;
import cn.ricyn.blog.dto.PostSummary;
import cn.ricyn.blog.entity.SiteProfile;
import cn.ricyn.blog.entity.Work;
import cn.ricyn.blog.service.BlogService;
import org.springframework.core.env.Environment;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class BlogController {
    private final BlogService blog;
    private final Environment environment;

    public BlogController(BlogService blog, Environment environment) {
        this.blog = blog;
        this.environment = environment;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        String[] profiles = environment.getActiveProfiles();
        if (profiles.length == 0) {
            profiles = environment.getDefaultProfiles();
        }
        return Map.of("status", "UP", "profile", String.join(",", profiles));
    }

    @GetMapping("/posts")
    public List<PostSummary> posts() {
        return blog.posts();
    }

    @GetMapping("/posts/{slug}")
    public PostDetail post(@PathVariable String slug) {
        return blog.post(slug);
    }

    @GetMapping("/works")
    public List<Work> works() {
        return blog.works();
    }

    @GetMapping("/profile")
    public SiteProfile profile() {
        return blog.profile();
    }
}
