# Stage 1: Build JAR bằng JDK 25
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app

COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
RUN ./mvnw -B -q dependency:go-offline || true

COPY src src
RUN ./mvnw -B clean package -DskipTests

# Stage 2: Runtime gọn bằng JRE 25
FROM eclipse-temurin:25-jre
WORKDIR /app

RUN mkdir -p /app/uploads
COPY --from=build /app/target/backend-*.jar /app/app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-Duser.timezone=Asia/Ho_Chi_Minh", "-jar", "/app/app.jar"]