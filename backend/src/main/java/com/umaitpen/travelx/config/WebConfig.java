package com.umaitpen.travelx.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    // Let Spring Boot's default static resource handling work.
    // Overriding resource handlers here can cause unexpected responses (e.g., JSON) for CSS/JS paths.
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // no-op
    }
}