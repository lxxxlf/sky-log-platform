package cn.skylog.vo;

import lombok.Data;

import java.util.List;

/**
 * T06 游标分页结果。
 *
 * @param <T> 记录类型
 */
@Data
public class CursorPageVO<T> {
    private List<T> list;
    /** 下一页游标（base64 编码的 createdAt|id），为 null 表示没有更多 */
    private String nextCursor;
    /** 是否还有下一页 */
    private boolean hasMore;
    /** 筛选条件下的总数（仅首页统计） */
    private long total;
}
