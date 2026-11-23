package cn.skylog.storage;

import org.springframework.web.multipart.MultipartFile;

/**
 * 文件存储抽象（T07）
 *
 * <p>生产环境可切换 S3/R2 实现，当前仅落地本地磁盘适配器。
 * 接口刻意保持精简：store 返回可访问的相对 URL，remove 用于回滚。</p>
 */
public interface StorageService {

    /**
     * 存储文件并返回可访问 URL（如 /uploads/xxx.webp）
     *
     * @param file 上传文件
     * @param subDir 子目录（如 "records"），可为空
     * @return 相对访问 URL
     */
    String store(MultipartFile file, String subDir);

    /** 删除已存储文件（记录创建失败时回滚） */
    boolean remove(String url);

    /** 存储后端标识，便于监控/日志 */
    String backendName();
}
