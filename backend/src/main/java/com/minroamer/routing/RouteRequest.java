package com.minroamer.routing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record RouteRequest(
    @NotNull @Min(0) Integer dayIndex,
    @NotNull TravelMode mode,
    @NotNull @Size(min = 2, max = 50) List<@Valid Stop> stops
) {
    public record Stop(
        @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double lat,
        @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double lng
    ) {}

    public enum TravelMode {
        driving, walking, cycling, transit
    }
}
