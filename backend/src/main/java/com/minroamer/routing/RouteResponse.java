package com.minroamer.routing;

import java.util.List;

/** Coordinates follow GeoJSON ordering: longitude, then latitude. */
public record RouteResponse(Integer dayIndex, List<List<Double>> coordinates) {}
