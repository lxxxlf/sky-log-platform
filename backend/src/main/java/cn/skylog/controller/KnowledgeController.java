package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.entity.KnowledgeArticle;
import cn.skylog.mapper.KnowledgeArticleMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Tag(name = "07-天空知识库")
@RestController
@RequestMapping("/api/knowledge")
@RequiredArgsConstructor
public class KnowledgeController {

    private final KnowledgeArticleMapper articleMapper;

    @Operation(summary = "知识库文章列表")
    @GetMapping
    public Result<List<Map<String, Object>>> list() {
        List<KnowledgeArticle> articles = articleMapper.selectList(
                Wrappers.<KnowledgeArticle>lambdaQuery()
                        .eq(KnowledgeArticle::getStatus, 1)
                        .orderByAsc(KnowledgeArticle::getSortNo)
                        .orderByDesc(KnowledgeArticle::getViewCount));
        return Result.success(articles.stream().map(this::toBrief).toList());
    }

    @Operation(summary = "文章详情")
    @GetMapping("/{id}")
    public Result<Map<String, Object>> detail(@PathVariable Long id) {
        KnowledgeArticle a = articleMapper.selectById(id);
        if (a == null) {
            return Result.success(null);
        }
        a.setViewCount(a.getViewCount() + 1);
        articleMapper.updateById(a);

        Map<String, Object> m = toBrief(a);
        m.put("content", a.getContent());
        return Result.success(m);
    }

    /** 列表只返回摘要字段，正文按需再取，减少首屏数据量 */
    private Map<String, Object> toBrief(KnowledgeArticle a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("category", a.getCategory());
        m.put("title", a.getTitle());
        m.put("summary", a.getSummary());
        m.put("coverUrl", a.getCoverUrl());
        m.put("viewCount", a.getViewCount());
        return m;
    }
}