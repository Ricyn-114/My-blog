package cn.ricyn.blog.service;

import cn.ricyn.blog.dto.PostDetail;
import cn.ricyn.blog.dto.PostSummary;
import cn.ricyn.blog.entity.Post;
import cn.ricyn.blog.entity.SiteProfile;
import cn.ricyn.blog.entity.Work;
import cn.ricyn.blog.repository.BlogRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class BlogService {
    private final BlogRepository repository;

    public BlogService(BlogRepository repository) {
        this.repository = repository;
    }

    @Cacheable(value = "posts", key = "'all'")
    public List<PostSummary> posts() {
        return repository.publishedPosts();
    }

    @Cacheable("post")
    public PostDetail post(String slug) {
        Post post = repository.publishedPost(slug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return new PostDetail(post.slug(), post.title(), post.excerpt(), post.category(),
                post.publishedAt(), post.contentMd(), repository.previous(post), repository.next(post));
    }

    @Cacheable(value = "works", key = "'all'")
    public List<Work> works() {
        return repository.works();
    }

    @Cacheable(value = "profile", key = "'site'")
    public SiteProfile profile() {
        return repository.profile()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
