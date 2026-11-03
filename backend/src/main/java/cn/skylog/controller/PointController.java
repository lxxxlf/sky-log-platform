package cn.skylog.controller;

import cn.skylog.common.result.Result;
import cn.skylog.common.util.JwtUtil;
import cn.skylog.entity.ShootingPoint;
import cn.skylog.entity.SkyRecord;
import cn.skylog.mapper.SkyRecordMapper;
import cn.skylog.mapper.ShootingPointMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Tag(name = "05-拍摄点管理")
@RestController
@RequestMapping("/api/points")
@RequiredArgsConstructor
public class PointController {

    private final ShootingPointMapper pointMapper;
    private final SkyRecordMapper recordMapper;
    private final JwtUtil jwtUtil;

    @Operation(summary = "我的拍摄点列表（含记录数与平均指数）")
    @GetMapping
    public Result<List<Map<String, Object>>> list(@RequestHeader(value = "Authorization", required = false) String header) {
        Long userId = jwtUtil.requireUserId(header);
        List<ShootingPoint> points = pointMapper.selectList(Wrappers.<ShootingPoint>lambdaQuery()
                .eq(ShootingPoint::getUserId, userId));
        List<Map<String, Object>> result = points.stream().map(p -> {
            List<SkyRecord> records = recordMapper.selectList(Wrappers.<SkyRecord>lambdaQuery()
                    .eq(SkyRecord::getUserId, userId)
                    .eq(SkyRecord::getCityName, p.getCityName()));
            Map<String, Object> m = new java.util.HashMap<>();
            m.put("id", p.getId());
            m.put("name", p.getName());
            m.put("cityName", p.getCityName());
            m.put("province", p.getProvince());
            m.put("latitude", p.getLatitude());
            m.put("longitude", p.getLongitude());
            m.put("coordSystem", p.getCoordSystem());
            m.put("isDefault", p.getIsDefault());
            m.put("address", p.getAddress());
            m.put("count", records.size());
            m.put("avgScore", records.stream()
                    .mapToInt(r -> r.getSunsetScore() == null ? 0 : r.getSunsetScore().intValue())
                    .sum() / Math.max(1, records.size()));
            return m;
        }).collect(Collectors.toList());
        return Result.success(result);
    }

    @Operation(summary = "新增拍摄点")
    @PostMapping
    public Result<Void> create(@RequestHeader(value = "Authorization", required = false) String header,
                               @RequestBody ShootingPoint point) {
        Long userId = jwtUtil.requireUserId(header);
        point.setId(null);
        point.setUserId(userId);
        if (point.getCoordSystem() == null) point.setCoordSystem("GCJ02");
        pointMapper.insert(point);
        return Result.success("保存成功", null);
    }

    @Operation(summary = "删除拍摄点")
    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable Long id,
                               @RequestHeader(value = "Authorization", required = false) String header) {
        pointMapper.deleteById(id);
        return Result.success("删除成功", null);
    }
}
