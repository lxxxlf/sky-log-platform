package cn.skylog.storage;

/**
 * 对象存储适配器预留契约（T07）
 *
 * <p>生产环境可接入 S3 / Cloudflare R2 / 腾讯云 COS 等对象存储，
 * 本轮不实现、不引入任何付费 SDK 依赖。实现此接口并注册为 Spring Bean 后，
 * 通过配置 {@code sky.storage.backend=s3|r2} 切换即可，业务代码无需改动。</p>
 *
 * <p>实现要点：{@link StorageService#store} 返回对象访问的公开 URL，
 * {@link StorageService#remove} 调用对象的 DeleteObject。</p>
 */
public interface ObjectStorageAdapter extends StorageService {

    /** 存储桶名称 */
    String bucket();

    /** 区域/端点（如 ap-guangzhou、auto） */
    String endpoint();
}
