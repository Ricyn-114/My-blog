package cn.ricyn.blog.config;

import jakarta.servlet.http.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.web.util.WebUtils;
import java.nio.file.Path;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final CacheManager caches;
    private final String web;

    public WebConfig(CacheManager caches, @Value("${blog.web-dir}") String dir) {
        this.caches = caches;
        web = Path.of(dir).toAbsolutePath().normalize().toUri().toString();
    }

    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**").addResourceLocations(web);
    }

    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/").setViewName("forward:/index.html");
        registry.addViewController("/admin/").setViewName("forward:/admin/index.html");
        registry.addRedirectViewController("/admin", "/admin/");
    }

    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                response.setHeader("Cache-Control", "no-store");
                Cookie token = WebUtils.getCookie(request, "blog_session");
                if (token != null && caches.getCache("sessions").get(token.getValue()) != null) return true;
                response.setStatus(401);
                return false;
            }
        }).addPathPatterns("/api/admin/**").excludePathPatterns("/api/admin/login");
    }
}
