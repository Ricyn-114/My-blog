package cn.ricyn.blog.entity;

import com.fasterxml.jackson.databind.JsonNode;

public record Work(long id, String slug, String name, String statusLabel, String summary,
                   String detailMd, JsonNode highlights, int sortOrder) {}
