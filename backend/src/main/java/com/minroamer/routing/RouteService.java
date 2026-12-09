package com.minroamer.routing;

import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RouteService {
    /**
     * Provides a stable route-geometry contract while an external road-routing
     * provider is not configured. The returned line joins the requested stops
     * in order, so clients can integrate and retain their existing map fallback.
     */
    public RouteResponse preview(RouteRequest request) {
        List<List<Double>> coordinates = request.stops().stream()
            .map(stop -> List.of(stop.lng(), stop.lat()))
            .toList();
        return new RouteResponse(request.dayIndex(), coordinates);
    }
}
