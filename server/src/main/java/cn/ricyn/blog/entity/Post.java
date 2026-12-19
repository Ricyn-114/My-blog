package cn.ricyn.blog.entity;

import java.time.LocalDateTime;

public record Post(long id, String slug, String title, String excerpt, String contentMd,
                   String category, LocalDateTime publishedAt) {}
