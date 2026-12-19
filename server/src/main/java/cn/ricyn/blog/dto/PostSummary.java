package cn.ricyn.blog.dto;

import java.time.LocalDateTime;

public record PostSummary(String slug, String title, String excerpt, String category,
                          LocalDateTime publishedAt) {}
