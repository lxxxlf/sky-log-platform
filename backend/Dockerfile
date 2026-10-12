# ---------- 构建阶段 ----------
FROM maven:3.9.9-eclipse-temurin-21 AS builder
WORKDIR /build

# 先只拷 pom 走依赖预热，利用 Docker 层缓存
COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B -q clean package -DskipTests

# ---------- 运行阶段 ----------
FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

ENV TZ=Asia/Shanghai \
    JAVA_OPTS="-Xms256m -Xmx512m" \
    SKY_UPLOAD_DIR=/app/uploads

RUN mkdir -p /app/uploads

COPY --from=builder /build/target/*.jar app.jar

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://localhost:8080/api/weather/sunset-score?cloudLow=0\&cloudMid=0\&cloudHigh=0\&precipitation=0\&windSpeed=0\&visibility=20000 || exit 1

ENTRYPOINT ["sh","-c","java $JAVA_OPTS -Djava.security.egd=file:/dev/./urandom -jar app.jar"]