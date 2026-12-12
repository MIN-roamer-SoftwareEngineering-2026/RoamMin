package com.minroamer.routing;

import com.fasterxml.jackson.databind.JsonNode;
import com.minroamer.routing.RouteController.Segment;
import java.util.ArrayList;
import java.util.List;

/**
 * Reads one plan from Amap {@code /v5/direction/transit/integrated} into a single
 * GCJ-02 polyline plus the rides (bus number, subway line) and walks it is made of.
 */
record AmapTransitPlan(
    long distanceMeters,
    long durationSeconds,
    List<List<Double>> coordinates,
    List<Segment> segments
) {
    static AmapTransitPlan parse(JsonNode transit) {
        List<List<Double>> coordinates = new ArrayList<>();
        List<Segment> segments = new ArrayList<>();
        for (JsonNode segment : transit.path("segments")) {
            JsonNode walking = segment.path("walking");
            if (walking.path("steps").size() > 0) {
                for (JsonNode step : walking.path("steps")) {
                    RouteController.appendPolyline(coordinates, polyline(step.path("polyline")));
                }
                segments.add(new Segment(
                    "walk", null, null, null, 0,
                    walking.path("distance").asLong(0),
                    duration(walking)
                ));
            }
            JsonNode line = segment.path("bus").path("buslines").path(0);
            if (!line.isMissingNode()) {
                RouteController.appendPolyline(coordinates, polyline(line.path("polyline")));
                segments.add(new Segment(
                    line.path("type").asText().contains("地铁") ? "subway" : "bus",
                    shortName(line.path("name").asText()),
                    line.path("departure_stop").path("name").asText(null),
                    line.path("arrival_stop").path("name").asText(null),
                    line.path("via_num").asInt(0) + 1,
                    line.path("distance").asLong(0),
                    duration(line)
                ));
            }
        }
        return new AmapTransitPlan(
            transit.path("distance").asLong(-1),
            duration(transit),
            coordinates,
            segments
        );
    }

    /** v5 nests the string as {@code polyline.polyline}; older payloads use a plain string. */
    private static String polyline(JsonNode node) {
        return node.isTextual() ? node.asText() : node.path("polyline").asText("");
    }

    private static long duration(JsonNode node) {
        return node.path("cost").path("duration").asLong(node.path("duration").asLong(-1));
    }

    /** "52路(火车站--五一广场)" becomes "52路"; "地铁1号线(三叉街--福州火车站)" becomes "地铁1号线". */
    static String shortName(String name) {
        int bracket = name.indexOf('(');
        if (bracket < 0) {
            bracket = name.indexOf('（');
        }
        String trimmed = (bracket < 0 ? name : name.substring(0, bracket)).trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
