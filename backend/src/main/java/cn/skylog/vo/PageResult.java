package cn.skylog.vo;

import com.baomidou.mybatisplus.core.metadata.IPage;
import lombok.Data;

import java.util.List;

@Data
public class PageResult<T> {
    private List<T> list;
    private long total;
    private int page;
    private int size;

    public static <T> PageResult<T> of(IPage<T> p) {
        PageResult<T> r = new PageResult<>();
        r.setList(p.getRecords());
        r.setTotal(p.getTotal());
        r.setPage((int) p.getCurrent());
        r.setSize((int) p.getSize());
        return r;
    }
}
