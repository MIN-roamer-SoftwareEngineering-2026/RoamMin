package com.minroamer.ai.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record RoutePlanRequest(
    @NotNull @Min(1) @Max(5) Integer days,
    @Size(max = 6) List<@NotBlank @Size(max = 80) String> preferences,
    @Size(max = 600) String requirements,
    @Pattern(regexp = "zh|en") String language
) {}
