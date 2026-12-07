package com.minroamer.routing;

import com.minroamer.api.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/routes")
public class RouteController {
    private final RouteService routes;

    public RouteController(RouteService routes) {
        this.routes = routes;
    }

    @PostMapping
    public ApiResponse<RouteResponse> route(@Valid @RequestBody RouteRequest request) {
        return ApiResponse.success(routes.preview(request));
    }
}
