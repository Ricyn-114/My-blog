package cn.ricyn.blog.controller;

import cn.ricyn.blog.entity.*;
import cn.ricyn.blog.repository.BlogRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final JdbcClient db;
    private final BlogRepository repository;

    public AdminController(JdbcClient db, BlogRepository repository) {
        this.db = db;
        this.repository = repository;
    }

    record Article(long id, String slug, String title, String excerpt, String contentMd,
                   String category, String status, LocalDateTime publishedAt) {}

    private static void require(boolean valid) {
        if (!valid) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    private static void validate(String slug, String name) {
        require(slug != null && slug.matches("[a-zA-Z0-9_-]{1,160}") && name != null && !name.isBlank());
    }

    private static void changed(int rows) {
        if (rows == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    void conflict() {}

    private Map<String,Long> insert(JdbcClient.StatementSpec statement) {
        var keys = new GeneratedKeyHolder();
        statement.update(keys, "id");
        return Map.of("id", keys.getKey().longValue());
    }

    @GetMapping("/posts")
    List<Article> posts() {
        return db.sql("SELECT id,slug,title,excerpt,content_md,category,status,published_at FROM posts ORDER BY id DESC")
                .query(Article.class).list();
    }

    @PostMapping("/posts")
    @CacheEvict(value={"posts","post"}, allEntries=true)
    public Map<String,Long> create(@RequestBody Article a) {
        validateArticle(a);
        return insert(db.sql("""
                INSERT INTO posts(slug,title,excerpt,content_md,category,status,published_at)
                VALUES(?,?,?,?,?,?,CASE WHEN ?='PUBLISHED' THEN CURRENT_TIMESTAMP ELSE NULL END)
                """).params(a.slug(),a.title(),a.excerpt(),a.contentMd(),a.category(),a.status(),a.status()));
    }

    private void validateArticle(Article a) {
        validate(a.slug(),a.title());
        require("DRAFT".equals(a.status()) || "PUBLISHED".equals(a.status()));
        require(a.contentMd()!=null && a.category()!=null && a.excerpt()!=null);
    }

    @PutMapping("/posts/{id}")
    @CacheEvict(value={"posts","post"}, allEntries=true)
    public void update(@PathVariable long id, @RequestBody Article a) {
        validateArticle(a);
        changed(db.sql("""
                UPDATE posts SET slug=?,title=?,excerpt=?,content_md=?,category=?,status=?,
                published_at=CASE WHEN ?='PUBLISHED' THEN COALESCE(published_at,CURRENT_TIMESTAMP) ELSE NULL END
                WHERE id=?
                """).params(a.slug(),a.title(),a.excerpt(),a.contentMd(),a.category(),a.status(),a.status(),id).update());
    }

    @DeleteMapping("/posts/{id}")
    @CacheEvict(value={"posts","post"}, allEntries=true)
    public void deletePost(@PathVariable long id) {
        changed(db.sql("DELETE FROM posts WHERE id=?").param(id).update());
    }

    @GetMapping("/works")
    List<Work> works() { return repository.works(); }

    private void validateWork(Work w) {
        validate(w.slug(), w.name());
        require(w.highlights()!=null && w.highlights().isArray());
        for (var item : w.highlights())
            require(item.path("title").isTextual() && item.path("description").isTextual());
    }

    @PostMapping("/works")
    @CacheEvict(value="works", allEntries=true)
    public Map<String,Long> createWork(@RequestBody Work w) {
        validateWork(w);
        return insert(db.sql("""
                INSERT INTO works(slug,name,status_label,summary,detail_md,highlights_json,sort_order)
                VALUES(?,?,?,?,?,?,?)
                """).params(w.slug(),w.name(),w.statusLabel(),w.summary(),w.detailMd(),w.highlights().toString(),w.sortOrder()));
    }

    @PutMapping("/works/{id}")
    @CacheEvict(value="works", allEntries=true)
    public void updateWork(@PathVariable long id, @RequestBody Work w) {
        validateWork(w);
        changed(db.sql("""
                UPDATE works SET slug=?,name=?,status_label=?,summary=?,detail_md=?,highlights_json=?,sort_order=? WHERE id=?
                """).params(w.slug(),w.name(),w.statusLabel(),w.summary(),w.detailMd(),w.highlights().toString(),w.sortOrder(),id).update());
    }

    @DeleteMapping("/works/{id}")
    @CacheEvict(value="works", allEntries=true)
    public void deleteWork(@PathVariable long id) {
        changed(db.sql("DELETE FROM works WHERE id=?").param(id).update());
    }

    @GetMapping("/profile")
    SiteProfile profile() { return repository.profile().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)); }

    @PutMapping("/profile")
    @CacheEvict(value="profile", allEntries=true)
    public void updateProfile(@RequestBody SiteProfile p) {
        changed(db.sql("UPDATE site_profile SET author_name=?,greeting=?,now_status=?,about_md=?,contact_note=? WHERE id=1")
                .params(p.authorName(),p.greeting(),p.nowStatus(),p.aboutMd(),p.contactNote()).update());
    }
}
