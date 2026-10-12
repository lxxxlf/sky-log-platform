package cn.skylog;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * 天空状态记录与可视化平台 - 启动类
 */
@SpringBootApplication
@MapperScan("cn.skylog.mapper")
@EnableAsync
@EnableScheduling
public class SkyLogApplication {

    public static void main(String[] args) {
        SpringApplication.run(SkyLogApplication.class, args);
    }
}
