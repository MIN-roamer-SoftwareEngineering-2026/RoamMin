package com.minroamer.ai.dto;

import java.util.List;

/** A trip plan whose stops are destination IDs from the fixed catalogue. */
public record RoutePlan(int days, List<Day> dailyPlan, List<String> suggestions) {
    public record Day(int day, String title, List<Stop> stops) {}

    public record Stop(String destinationId, String reason) {}
}
