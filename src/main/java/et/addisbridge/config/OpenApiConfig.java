package et.addisbridge.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
    @Bean
    public OpenAPI addisBridgeOpenAPI() {
        final String schemeName = "bearerAuth";
        return new OpenAPI()
                .info(new Info()
                        .title("AddisBridge API")
                        .version("1.0.0")
                        .description("Integrated Online Job Recruitment, Employment, and E-Bidding Management System (ETB). " +
                                "Includes Role-Based Access Control, AES-256-GCM Sealed E-Bidding, SHA-256 Hash Integrity Verification, " +
                                "Employment Contract & Payroll Management, and Immutable Chained Audit Logging.")
                        .contact(new Contact().name("AddisBridge Engineering").email("support@addisbridge.et")))
                .addSecurityItem(new SecurityRequirement().addList(schemeName))
                .components(new Components()
                        .addSecuritySchemes(schemeName, new SecurityScheme()
                                .name(schemeName)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")));
    }
}
