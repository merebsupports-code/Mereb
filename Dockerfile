# Multi-stage production Dockerfile for AddisBridge (Java 21 + Spring Boot)
FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S addis && adduser -S addis -G addis
COPY --from=build /app/target/*.jar app.jar
RUN mkdir -p /app/data /app/uploads /app/backups && chown -R addis:addis /app
USER addis

ENV SERVER_PORT=8080
ENV SPRING_PROFILES_ACTIVE=dev
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget -qO- http://localhost:8080/api/public/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
