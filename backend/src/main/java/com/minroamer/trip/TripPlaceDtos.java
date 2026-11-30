package com.minroamer.trip;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.List;

public final class TripPlaceDtos {
    private TripPlaceDtos() {}

    public record CreateRequest(
        @NotBlank String destinationId,
        @NotNull @PositiveOrZero Integer dayIndex,
        @NotNull @PositiveOrZero Integer sortOrder
    ) {}

    public record MoveRequest(
        @NotNull @PositiveOrZero Integer dayIndex,
        @NotNull @PositiveOrZero Integer sortOrder
    ) {}

    public record Place(
        Long id,
        String destinationId,
        int dayIndex,
        int sortOrder
    ) {}

    public record Day(
        int dayIndex,
        List<Place> places
    ) {}
}
