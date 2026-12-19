# Ricyn 博客后端

需要 JDK 17 或以上。已用 JDK 25 测试。首次执行 Wrapper 需要联网下载 Maven 和依赖。

## 本地运行

在 `server` 目录打开 PowerShell。

```powershell
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

访问 [文章列表](http://127.0.0.1:8080/api/posts)，按 Ctrl+C 停止。默认 dev 使用 H2 的 MySQL 模式，启动时执行 `src/main/resources/schema.sql` 和 `data.sql`，重启后恢复样例。

| GET 路径 | 返回内容 |
| --- | --- |
| /api/health | 服务状态和环境，不探测数据库 |
| /api/posts | 按发布时间倒序排列的公开摘要 |
| /api/posts/desktop、/api/posts/window | 正文 contentMd，prev 指向更新一篇，next 指向更早一篇，边界为 null |
| /api/posts/draft | 和不存在的文章一样返回 404 |
| /api/works | 按 sortOrder 升序，highlights 为数组 |
| /api/profile | 固定读取 id 为 1 的站点资料，缺失时返回 404 |

从 `controller` 看 URL，跟进 `service` 看缓存和导航，再到 `repository` 看 JDBC 查询。`entity` 映射数据库记录，`dto` 定义文章摘要和详情，`config` 配置缓存。

## 写作与预览

打开 [首页](http://127.0.0.1:8080/) 或 [后台](http://127.0.0.1:8080/admin/)。dev 默认用户名 `admin`，密码 `ricyn-dev`。可用 BLOG_ADMIN_USER、BLOG_ADMIN_PASSWORD 覆盖。BLOG_WEB_DIR 对应 blog.web-dir，默认从启动目录找 ../web。dev 数据仅在本次运行期间保留。

POST /api/admin/login 接收 username 和 password，成功设置 HttpOnly、SameSite=Lax 的 8 小时会话 Cookie。GET /api/admin/me 查看登录状态，POST /api/admin/logout 撤销会话。其余后台接口都需要该 Cookie。文章和作品在 /api/admin/posts、/api/admin/works 用 GET 列表、POST 新建，追加 /{id} 后用 PUT 更新、DELETE 删除。文章状态为 DRAFT 或 PUBLISHED。个人资料用 GET、PUT /api/admin/profile。保存会清除对应公开缓存。

## 腾讯云部署

1. 在 server 执行 `.\mvnw.cmd package`。服务器安装 JDK 17+、MySQL 8、Nginx，创建普通系统用户 ricyn。把 target/blog.jar 放进 /opt/ricyn/server，整个 web 目录上传为 /opt/ricyn/web。让服务账号能读取相应文件。
2. 新建 utf8mb4 数据库，用建表账号导入 src/main/resources/schema.sql。首次可导入 data.sql 后在后台替换示例，或单独插入 id=1 的 site_profile。应用账号在该库需要 SELECT、INSERT、UPDATE、DELETE。prod 不自动建表。
3. 参照 .env.example 在服务器创建 /etc/ricyn-blog.env，属主 root、权限 600。指定 SPRING_PROFILES_ACTIVE=prod，填入数据库连接、BLOG_ADMIN_USER 和独立强密码 BLOG_ADMIN_PASSWORD，缺少管理员配置时 prod 无法启动。不要提交真实配置。默认 Caffeine，开启 BLOG_REDIS_ENABLED 时需填 Redis 连接参数。公开缓存有效期 2 分钟。
4. 将 deploy/ricyn-blog.service.example 复制为 /etc/systemd/system/ricyn-blog.service，执行 `systemctl daemon-reload` 和 `systemctl enable --now ricyn-blog`。用 `curl http://127.0.0.1:8080/api/health` 确认 prod。
5. 绑定域名，替换 deploy/nginx.conf.example 中的域名和证书路径，放入 /etc/nginx/conf.d/ricyn-blog.conf。执行 `nginx -t && systemctl reload nginx`。安全组仅对访客开放 80、443，保留自己的管理入口。通过 HTTPS 检查首页和 /admin/ 登录，prod Cookie 带 Secure。
