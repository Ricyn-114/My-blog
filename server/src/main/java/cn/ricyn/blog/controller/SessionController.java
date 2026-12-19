package cn.ricyn.blog.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.*;
import org.springframework.core.env.Environment;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class SessionController {
    private final Cache sessions;
    private final String user, password;
    private final boolean secure;

    SessionController(CacheManager manager, Environment env, @Value("${blog.admin-user}") String user,
                      @Value("${blog.admin-password}") String password) {
        if (user.isBlank() || password.isBlank()) throw new IllegalStateException("Missing admin credentials");
        sessions = manager.getCache("sessions");
        secure = env.matchesProfiles("prod");
        this.user = user;
        this.password = password;
    }

    record Login(String username, String password) {}

    private ResponseEntity<Void> cookie(String value, long seconds) {
        var cookie = ResponseCookie.from("blog_session", value).httpOnly(true).secure(secure)
                .sameSite("Lax").path("/api/admin").maxAge(seconds).build();
        return ResponseEntity.noContent().header("Set-Cookie", cookie.toString()).build();
    }

    @PostMapping("/login")
    ResponseEntity<Void> login(@RequestBody Login input) {
        if (!user.equals(input.username()) || !password.equals(input.password()))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        String token = UUID.randomUUID().toString();
        sessions.put(token, user);
        return cookie(token, 28800);
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@CookieValue("blog_session") String token) {
        sessions.evict(token);
        return cookie("", 0);
    }

    @GetMapping("/me")
    Map<String,String> me() { return Map.of("username", user); }
}
