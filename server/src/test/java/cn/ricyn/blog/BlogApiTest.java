package cn.ricyn.blog;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class BlogApiTest {
    @Autowired MockMvc api;
    @Autowired CacheManager cache;

    @Test
    void defaultsToDevAndMemoryCache() throws Exception {
        api.perform(get("/api/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.profile").value("dev"));
        assertThat(cache).isInstanceOf(CaffeineCacheManager.class);
    }

    @Test
    void listsOnlyPublishedPostsNewestFirst() throws Exception {
        api.perform(get("/api/posts")).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].slug").value("desktop"))
                .andExpect(jsonPath("$[1].slug").value("window"))
                .andExpect(jsonPath("$[0].excerpt").isNotEmpty())
                .andExpect(jsonPath("$[0].contentMd").doesNotExist());
        assertThat(cache.getCache("posts").get("all")).isNotNull();
    }

    @Test
    void navigatesBothWaysWithinPublishedPosts() throws Exception {
        api.perform(get("/api/posts/desktop")).andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("给桌面留一块空地"))
                .andExpect(jsonPath("$.contentMd").value(org.hamcrest.Matchers.containsString("## 给明天留一张")))
                .andExpect(jsonPath("$.prev").doesNotExist())
                .andExpect(jsonPath("$.next.slug").value("window"))
                .andExpect(jsonPath("$.next.contentMd").doesNotExist());
        api.perform(get("/api/posts/window")).andExpect(status().isOk())
                .andExpect(jsonPath("$.prev.slug").value("desktop"))
                .andExpect(jsonPath("$.next").doesNotExist());
    }

    @Test
    void hidesDraftAndUnknownSlug() throws Exception {
        api.perform(get("/api/posts/draft")).andExpect(status().isNotFound());
        api.perform(get("/api/posts/missing")).andExpect(status().isNotFound());
        assertThat(cache.getCache("post").get("draft")).isNull();
    }

    @Test
    @Transactional
    @Sql(statements = """
            INSERT INTO works (slug, name, status_label, summary, detail_md, highlights_json, sort_order)
            VALUES ('first','First','test','','','[]',0);
            """)
    void sortsWorksByDisplayOrder() throws Exception {
        cache.getCache("works").clear();
        try {
            api.perform(get("/api/works")).andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].slug").value("first"))
                    .andExpect(jsonPath("$[1].slug").value("deskhub"));
        } finally {
            cache.getCache("works").clear();
        }
    }

    @Test
    void returnsStructuredWorkHighlights() throws Exception {
        api.perform(get("/api/works")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("DeskHub"))
                .andExpect(jsonPath("$[0].highlights[2].title").value("天气"));
    }

    @Test
    void returnsProfile() throws Exception {
        api.perform(get("/api/profile")).andExpect(status().isOk())
                .andExpect(jsonPath("$.authorName").value("Ricyn"))
                .andExpect(jsonPath("$.aboutMd").isNotEmpty());
    }

    @Test
    void publicPostsAreReadOnly() throws Exception {
        api.perform(post("/api/posts")).andExpect(status().isMethodNotAllowed());
    }
    @Test
    @Transactional
    void adminLifecycle() throws Exception {
        for (String path : java.util.List.of("me","posts","works","profile"))
            api.perform(get("/api/admin/"+path)).andExpect(status().isUnauthorized());
        var login = api.perform(post("/api/admin/login").contentType("application/json").content("""
                {"username":"admin","password":"ricyn-dev"}
                """)).andExpect(status().isNoContent()).andExpect(cookie().httpOnly("blog_session",true))
                .andReturn().getResponse().getCookie("blog_session");
        api.perform(get("/api/admin/me").cookie(login)).andExpect(status().isOk());
        var json = new com.fasterxml.jackson.databind.ObjectMapper();
        for (String kind : java.util.List.of("posts","works","profile")) {
            String url = "/api/"+kind, admin = "/api/admin/"+kind;
            boolean profile = kind.equals("profile"), article = kind.equals("posts");
            String field = profile ? "authorName" : article ? "title" : "name";
            String path = profile ? "$.authorName" : "$[0]."+field;
            var items = json.readTree(api.perform(get(admin).cookie(login)).andExpect(status().isOk())
                    .andReturn().getResponse().getContentAsByteArray());
            var item = (com.fasterxml.jackson.databind.node.ObjectNode)(profile ? items : items.get(0));
            api.perform(get(url)).andExpect(status().isOk());
            if (!profile) {
                item.put("slug","testing").put("sortOrder",-1).put("status",article ? "DRAFT" : "");
                var response = api.perform(post(admin).cookie(login).contentType("application/json").content(item.toString()))
                        .andExpect(status().isOk()).andReturn().getResponse();
                admin += "/" + json.readTree(response.getContentAsByteArray()).get("id").asLong();
                if (article) {
                    api.perform(get(url+"/testing")).andExpect(status().isNotFound());
                    item.put("status","PUBLISHED");
                } else api.perform(get(url)).andExpect(jsonPath("$[0].slug").value("testing"));
            }
            item.put(field,"updated");
            api.perform(put(admin).cookie(login).contentType("application/json").content(item.toString()))
                    .andExpect(status().isOk());
            api.perform(get(url)).andExpect(jsonPath(path).value("updated"));
            if (article) api.perform(get(url+"/testing")).andExpect(status().isOk());
            if (!profile) {
                api.perform(delete(admin).cookie(login)).andExpect(status().isOk());
                api.perform(get(url)).andExpect(jsonPath("$[0].slug").value(article ? "desktop" : "deskhub"));
                if (article) api.perform(get(url+"/testing")).andExpect(status().isNotFound());
            }
        }
        api.perform(post("/api/admin/logout").cookie(login)).andExpect(status().isNoContent());
        api.perform(get("/api/admin/me").cookie(login)).andExpect(status().isUnauthorized());
        cache.getCacheNames().forEach(name -> cache.getCache(name).clear());
    }
}
