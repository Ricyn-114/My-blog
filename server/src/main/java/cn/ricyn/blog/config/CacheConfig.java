package cn.ricyn.blog.config;

import cn.ricyn.blog.dto.PostDetail;
import cn.ricyn.blog.dto.PostSummary;
import cn.ricyn.blog.entity.SiteProfile;
import cn.ricyn.blog.entity.Work;
import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@Configuration
@EnableCaching
public class CacheConfig {
    private static final Duration TTL = Duration.ofMinutes(2);

    // 没有开启 Redis 时，不创建连接工厂，也不要求提供主机信息。
    @Configuration(proxyBeanMethods = false)
    @ConditionalOnProperty(name = "blog.redis-enabled", havingValue = "true")
    @Import(RedisAutoConfiguration.class)
    static class RedisConnectionConfig {}

    @Bean
    @ConditionalOnProperty(name = "blog.redis-enabled", havingValue = "false", matchIfMissing = true)
    CacheManager memoryCache() {
        var manager = new CaffeineCacheManager();
        manager.setCaffeine(Caffeine.newBuilder().maximumSize(128).expireAfterWrite(TTL));
        manager.registerCustomCache("sessions", Caffeine.newBuilder().maximumSize(64)
                .expireAfterWrite(Duration.ofHours(8)).build());
        return manager;
    }

    @Bean
    @ConditionalOnProperty(name = "blog.redis-enabled", havingValue = "true")
    CacheManager redisCache(RedisConnectionFactory connection, ObjectMapper json) {
        var types = json.getTypeFactory();
        return RedisCacheManager.builder(connection)
                .withInitialCacheConfigurations(Map.of(
                        "sessions", cache(json, types.constructType(String.class))
                                .prefixCacheNameWith("ricyn:admin:").entryTtl(Duration.ofHours(8)),
                        "posts", cache(json, types.constructCollectionType(List.class, PostSummary.class)),
                        "post", cache(json, types.constructType(PostDetail.class)),
                        "works", cache(json, types.constructCollectionType(List.class, Work.class)),
                        "profile", cache(json, types.constructType(SiteProfile.class))))
                .disableCreateOnMissingCache()
                .build();
    }

    private RedisCacheConfiguration cache(ObjectMapper json, JavaType type) {
        var serializer = new Jackson2JsonRedisSerializer<>(json, type);
        return RedisCacheConfiguration.defaultCacheConfig()
                .prefixCacheNameWith("ricyn:public:v1:")
                .entryTtl(TTL)
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(serializer));
    }
}
