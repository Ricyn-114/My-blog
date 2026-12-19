package cn.ricyn.blog.dto;

import java.time.LocalDateTime;

public record PostDetail(String slug, String title, String excerpt, String category,
                         LocalDateTime publishedAt, String contentMd,
                         PostSummary prev, PostSummary next) {}
