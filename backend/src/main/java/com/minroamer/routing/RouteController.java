package com.minroamer.routing;

import com.fasterxml.jackson.databind.JsonNode;
import com.minroamer.api.ApiResponse;
import com.minroamer.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@RestController
@RequestMapping("/api/v1/routes")
public class RouteController {
    private final RestClient amap;
    private final RestClient osrm;
    private final String apiKey;
    private final boolean osrmEnabled;
    private final String transitCity;

    public RouteController(
        @Value("${app.amap.api-key:}") String apiKey,
        @Value("${app.routing.osrm.enabled:true}") boolean osrmEnabled,
        @Value("${app.routing.osrm.base-url:https://router.project-osrm.org}") String osrmBaseUrl,
        @Value("${app.amap.transit-city:0591}") String transitCity
    ) {
        this.apiKey = apiKey;
        this.transitCity = transitCity;
        this.osrmEnabled = osrmEnabled;
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(3));
        requests.setReadTimeout(Duration.ofSeconds(8));
        this.amap = RestClient.builder()
            .baseUrl("https://restapi.amap.com")
            .requestFactory(requests)
            .build();
        SimpleClientHttpRequestFactory osrmRequests = new SimpleClientHttpRequestFactory();
        osrmRequests.setConnectTimeout(Duration.ofSeconds(3));
        osrmRequests.setReadTimeout(Duration.ofSeconds(12));
        this.osrm = RestClient.builder()
            .baseUrl(osrmBaseUrl)
            .requestFactory(osrmRequests)
            .build();
    }

    @PostMapping
    public ApiResponse<RouteResult> route(@Valid @RequestBody RouteRequest request) {
        if (request.mode().isPublicTransport() && !apiKey.isBlank()) {
            return transitRoute(request);
        }
        if (apiKey.isBlank()) {
            if (!osrmEnabled) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Routing service is not configured");
            }
            return osrmRoute(request);
        }

        try {
            String[] locations = toAmapLocations(request);
            JsonNode result = amap.get()
                .uri(uri -> uri.path("/v5/direction/{mode}")
                    .queryParam("origin", locations[0])
                    .queryParam("destination", locations[1])
                    .queryParam("show_fields", "cost,polyline")
                    .queryParam("key", apiKey)
                    .build(request.mode() == TravelMode.cycling ? "bicycling" : request.mode().name()))
                .retrieve()
                .body(JsonNode.class);
            requireSuccess(result);

            JsonNode path = result.path("route").path("paths").path(0);
            if (path.isMissingNode()) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "No route found for this leg");
            }

            long distanceMeters = path.path("distance").asLong(-1);
            long durationSeconds = path.path("cost").path("duration").asLong(path.path("duration").asLong(-1));
            List<List<Double>> coordinates = readCoordinates(path.path("steps"));
            if (distanceMeters < 0 || durationSeconds < 0 || coordinates.size() < 2) {
                throw invalidRoute();
            }

            return ApiResponse.success(new RouteResult(
                request.dayIndex(), distanceMeters, durationSeconds, "GCJ-02", coordinates, List.of(), false
            ));
        } catch (RestClientException | NumberFormatException exception) {
            throw invalidRoute();
        }
    }

    private ApiResponse<RouteResult> transitRoute(RouteRequest request) {
        try {
            String[] locations = toAmapLocations(request);
            // Strategy 5 avoids the subway so 公交 really means buses; 7 prefers the subway.
            String strategy = request.mode() == TravelMode.subway ? "7" : "5";
            JsonNode result = amap.get()
                .uri(uri -> uri.path("/v5/direction/transit/integrated")
                    .queryParam("origin", locations[0])
                    .queryParam("destination", locations[1])
                    .queryParam("city1", transitCity)
                    .queryParam("city2", transitCity)
                    .queryParam("strategy", strategy)
                    .queryParam("show_fields", "cost,polyline")
                    .queryParam("key", apiKey)
                    .build())
                .retrieve()
                .body(JsonNode.class);
            requireSuccess(result);

            JsonNode transit = result.path("route").path("transits").path(0);
            if (transit.isMissingNode()) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "No public transport found for this leg");
            }
            AmapTransitPlan plan = AmapTransitPlan.parse(transit);
            if (plan.distanceMeters() < 0 || plan.durationSeconds() < 0 || plan.coordinates().size() < 2) {
                throw invalidRoute();
            }
            return ApiResponse.success(new RouteResult(
                request.dayIndex(), plan.distanceMeters(), plan.durationSeconds(), "GCJ-02",
                plan.coordinates(), plan.segments(), false
            ));
        } catch (RestClientException | NumberFormatException exception) {
            throw invalidRoute();
        }
    }

    private String[] toAmapLocations(RouteRequest request) {
        Stop from = request.stops().get(0);
        Stop to = request.stops().get(1);
        JsonNode conversion = amap.get()
            .uri(uri -> uri.path("/v3/assistant/coordinate/convert")
                .queryParam("locations", "{locations}")
                .queryParam("coordsys", "gps")
                .queryParam("key", apiKey)
                .build(format(from) + "|" + format(to)))
            .retrieve()
            .body(JsonNode.class);
        requireSuccess(conversion);

        String[] locations = conversion.path("locations").asText().split("[;|]");
        if (locations.length != 2 || locations[0].isBlank() || locations[1].isBlank()) {
            throw invalidRoute();
        }
        return locations;
    }

    private ApiResponse<RouteResult> osrmRoute(RouteRequest request) {
        Stop from = request.stops().get(0);
        Stop to = request.stops().get(1);
        String profile = switch (request.mode()) {
            case walking -> "foot";
            case cycling -> "bike";
            case driving, transit, subway -> "car";
        };
        String coordinates = format(from) + ";" + format(to);
        try {
            JsonNode response = osrm.get()
                .uri(uri -> uri.path("/route/v1/{profile}/{coordinates}")
                    .queryParam("overview", "full")
                    .queryParam("geometries", "geojson")
                    .build(profile, coordinates))
                .retrieve()
                .body(JsonNode.class);
            if (response == null || !"Ok".equals(response.path("code").asText())) {
                throw invalidRoute();
            }
            JsonNode route = response.path("routes").path(0);
            double distance = route.path("distance").asDouble(-1);
            double duration = route.path("duration").asDouble(-1);
            List<List<Double>> points = readOsrmCoordinates(route.path("geometry").path("coordinates"));
            if (distance < 0 || duration < 0 || points.size() < 2) {
                throw invalidRoute();
            }
            // Without the Amap key public transport only borrows the road geometry and a
            // speed-based estimate; no line names are invented.
            boolean preview = request.mode().isPublicTransport();
            long seconds = preview
                ? Math.round(distance / request.mode().previewMetersPerSecond())
                : Math.round(duration);
            return ApiResponse.success(new RouteResult(
                request.dayIndex(), Math.round(distance), seconds, "WGS84", points, List.of(), preview
            ));
        } catch (RestClientException | NumberFormatException exception) {
            throw invalidRoute();
        }
    }

    private static List<List<Double>> readOsrmCoordinates(JsonNode points) {
        List<List<Double>> coordinates = new ArrayList<>();
        for (JsonNode point : points) {
            double lng = point.path(0).asDouble(Double.NaN);
            double lat = point.path(1).asDouble(Double.NaN);
            if (!Double.isFinite(lng) || !Double.isFinite(lat)
                || Math.abs(lng) > 180 || Math.abs(lat) > 90) {
                throw invalidRoute();
            }
            List<Double> coordinate = List.of(lng, lat);
            if (coordinates.isEmpty() || !coordinate.equals(coordinates.get(coordinates.size() - 1))) {
                coordinates.add(coordinate);
            }
        }
        return coordinates;
    }

    private static String format(Stop stop) {
        return String.format(Locale.ROOT, "%.6f,%.6f", stop.lng(), stop.lat());
    }

    private static void requireSuccess(JsonNode response) {
        if (response == null || !"1".equals(response.path("status").asText())) {
            throw invalidRoute();
        }
    }

    private static List<List<Double>> readCoordinates(JsonNode steps) {
        List<List<Double>> coordinates = new ArrayList<>();
        for (JsonNode step : steps) {
            appendPolyline(coordinates, step.path("polyline").asText());
        }
        return coordinates;
    }

    /** Appends an Amap "lng,lat;lng,lat" polyline, skipping repeated points. */
    static void appendPolyline(List<List<Double>> coordinates, String polyline) {
        for (String point : polyline.split(";")) {
            if (point.isBlank()) {
                continue;
            }
            String[] pair = point.split(",");
            if (pair.length != 2) {
                throw invalidRoute();
            }
            double lng = Double.parseDouble(pair[0]);
            double lat = Double.parseDouble(pair[1]);
            if (!Double.isFinite(lng) || !Double.isFinite(lat)
                || Math.abs(lng) > 180 || Math.abs(lat) > 90) {
                throw invalidRoute();
            }
            List<Double> coordinate = List.of(lng, lat);
            if (coordinates.isEmpty() || !coordinate.equals(coordinates.get(coordinates.size() - 1))) {
                coordinates.add(coordinate);
            }
        }
    }

    static ApiException invalidRoute() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "Routing provider did not return usable data");
    }

    public enum TravelMode {
        walking, driving, cycling, transit, subway;

        boolean isPublicTransport() {
            return this == transit || this == subway;
        }

        /** Door-to-door speed used for previews: 22 km/h by bus, 30 km/h by subway. */
        double previewMetersPerSecond() {
            return this == subway ? 30 / 3.6 : 22 / 3.6;
        }
    }

    /** One ride or walk of a public transport plan, e.g. "地铁1号线" from 南门兜 to 达道. */
    public record Segment(
        String kind,
        String line,
        String from,
        String to,
        int stops,
        long distanceMeters,
        long durationSeconds
    ) {}

    public record Stop(
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,
        @NotNull @DecimalMin("-180") @DecimalMax("180") Double lng
    ) {}

    public record RouteRequest(
        @NotNull @Min(0) Integer dayIndex,
        @NotNull TravelMode mode,
        @NotNull @Size(min = 2, max = 2) List<@NotNull @Valid Stop> stops
    ) {}

    public record RouteResult(
        int dayIndex,
        long distanceMeters,
        long durationSeconds,
        String coordinateSystem,
        List<List<Double>> coordinates,
        List<Segment> segments,
        boolean preview
    ) {}
}
