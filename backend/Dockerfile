# Stage 1: Gradle build (production bootJar, 테스트 및 H2 제외)
FROM eclipse-temurin:21-jdk-noble AS builder
WORKDIR /build

COPY gradlew settings.gradle build.gradle ./
COPY gradle ./gradle
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon

COPY src ./src
RUN ./gradlew bootJar -x test --no-daemon

# Stage 2: Minimal non-root JRE runtime
FROM eclipse-temurin:21-jre-noble
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl tzdata \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 1001 homelab \
    && useradd --uid 1001 --gid homelab --shell /usr/sbin/nologin homelab \
    && mkdir -p /app/uploads /app/logs \
    && chown -R homelab:homelab /app

COPY --from=builder --chown=homelab:homelab /build/build/libs/*.jar /app/app.jar

USER homelab
ENV TZ=Asia/Seoul
EXPOSE 8080

ENTRYPOINT ["java", "-Duser.timezone=Asia/Seoul", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
