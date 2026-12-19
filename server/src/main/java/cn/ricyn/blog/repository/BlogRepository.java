package cn.ricyn.blog.repository;

import cn.ricyn.blog.dto.PostSummary;
import cn.ricyn.blog.entity.Post;
import cn.ricyn.blog.entity.SiteProfile;
import cn.ricyn.blog.entity.Work;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class BlogRepository {
    private final JdbcClient db;
    private final ObjectMapper json;

    public BlogRepository(JdbcClient db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    public List<PostSummary> publishedPosts() {
        return db.sql("""
                SELECT slug, title, excerpt, category, published_at
                FROM posts WHERE status = 'PUBLISHED'
                ORDER BY published_at DESC, id DESC
                """).query(PostSummary.class).list();
    }

    public Optional<Post> publishedPost(String slug) {
        return db.sql("""
                SELECT id, slug, title, excerpt, content_md, category, published_at
                FROM posts WHERE status = 'PUBLISHED' AND slug = ?
                """).param(slug).query(Post.class).optional();
    }

    // 按列表顺序，上一篇更新，下一篇更早。同一秒发布时用 id 区分。
    public PostSummary previous(Post post) {
        return db.sql("""
                SELECT slug, title, excerpt, category, published_at FROM posts
                WHERE status = 'PUBLISHED' AND (published_at, id) > (?, ?)
                ORDER BY published_at ASC, id ASC LIMIT 1
                """).params(post.publishedAt(), post.id()).query(PostSummary.class).optional().orElse(null);
    }

    public PostSummary next(Post post) {
        return db.sql("""
                SELECT slug, title, excerpt, category, published_at FROM posts
                WHERE status = 'PUBLISHED' AND (published_at, id) < (?, ?)
                ORDER BY published_at DESC, id DESC LIMIT 1
                """).params(post.publishedAt(), post.id()).query(PostSummary.class).optional().orElse(null);
    }

    public List<Work> works() {
        return db.sql("""
                SELECT id, slug, name, status_label, summary, detail_md, highlights_json, sort_order
                FROM works ORDER BY sort_order, id
                """).query((row, index) -> {
            try {
                return new Work(row.getLong("id"), row.getString("slug"), row.getString("name"), row.getString("status_label"),
                        row.getString("summary"), row.getString("detail_md"),
                        json.readTree(row.getString("highlights_json")), row.getInt("sort_order"));
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("作品亮点 JSON 格式有误", e);
            }
        }).list();
    }

    public Optional<SiteProfile> profile() {
        return db.sql("""
                SELECT author_name, greeting, now_status, about_md, contact_note
                FROM site_profile WHERE id = 1
                """).query(SiteProfile.class).optional();
    }
}
