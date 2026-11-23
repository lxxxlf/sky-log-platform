package cn.skylog.service;

import cn.skylog.mapper.SkyRecordMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * T12 · 年度聚合单测
 */
@ExtendWith(MockitoExtension.class)
class AnalysisServiceTest {

    @Mock
    private SkyRecordMapper recordMapper;

    private AnalysisService service;

    @BeforeEach
    void setUp() {
        service = new AnalysisService(recordMapper);
    }

    /** 空年份返回全 0 完整字段，且不触发额外查询 */
    @Test
    void emptyYearReturnsAllZeros() {
        when(recordMapper.selectAnnualReport(anyLong(), eq("1999"))).thenReturn(null);
        Map<String, Object> r = service.annualReport(1L, "1999");
        assertEquals("1999", r.get("year"));
        assertEquals(0, r.get("totalRecords"));
        assertEquals(0, r.get("observeDays"));
        assertEquals(0, r.get("cities"));
        assertEquals(0, r.get("avgCloud"));
        assertEquals(0, r.get("topScore"));
        assertEquals(0, r.get("longestStreak"));
        assertTrue(r.containsKey("topTags"));
        assertTrue(r.containsKey("bestRecord"));
        verify(recordMapper, never()).selectList(any());
    }

    /** 10 分钟缓存：同一 key 连续两次只查一次 Mapper */
    @Test
    void cachedReportAvoidsSecondQuery() {
        when(recordMapper.selectAnnualReport(anyLong(), eq("2025"))).thenReturn(null);
        service.annualReportCached(1L, "2025");
        service.annualReportCached(1L, "2025");
        verify(recordMapper, times(1)).selectAnnualReport(anyLong(), eq("2025"));
    }

    /** 不同年份不互相命中缓存 */
    @Test
    void differentYearsNotCachedTogether() {
        when(recordMapper.selectAnnualReport(anyLong(), anyString())).thenReturn(null);
        service.annualReportCached(1L, "2024");
        service.annualReportCached(1L, "2025");
        verify(recordMapper, times(1)).selectAnnualReport(anyLong(), eq("2024"));
        verify(recordMapper, times(1)).selectAnnualReport(anyLong(), eq("2025"));
    }
}
