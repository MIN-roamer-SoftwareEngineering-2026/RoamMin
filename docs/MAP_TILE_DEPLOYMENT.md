# Map tile deployment (Issue #129)

`TripMap` uses `/tiles/{z}/{x}/{y}.png` by default in production, and the existing public OSM endpoint for local development. The browser therefore requests tiles from the RoamMin deployment origin rather than directly from `*.tile.openstreetmap.org`, which is unreachable on the demo network.

The frontend can be overridden with `VITE_TRIP_TILE_URL` at build time, but the Beta deployment should retain the same-origin default. Keep the OSM attribution unless the replacement source has its own required attribution.

## Nginx handoff

The server owner should add a cached proxy at `/tiles/`. This is the intended minimum configuration; adjust the cache directory and DNS resolver for the server environment before enabling it.

```nginx
proxy_cache_path /var/cache/nginx/roammin-tiles
                 levels=1:2
                 keys_zone=roammin_tiles:20m
                 max_size=1g
                 inactive=30d;

server {
    # Existing RoamMin configuration ...

    location /tiles/ {
        proxy_pass https://tile.openstreetmap.org/;
        proxy_set_header Host tile.openstreetmap.org;
        proxy_set_header User-Agent "RoamMin Beta map tile cache";
        proxy_cache roammin_tiles;
        proxy_cache_valid 200 30d;
        proxy_cache_valid 404 5m;
        proxy_cache_lock on;
        add_header X-Map-Tile-Cache $upstream_cache_status always;
    }
}
```

`proxy_pass` ends in `/` deliberately: `/tiles/12/3405/1740.png` is forwarded as `/12/3405/1740.png` to OpenStreetMap.

## Demo verification

1. Deploy the frontend build and nginx configuration together.
2. Open a trip with three places from the same client network used for the demo. In DevTools, tile requests must target the beta domain under `/tiles/`, not `a/b/c.tile.openstreetmap.org`.
3. Wait for the map to finish loading and confirm `loaded > 0` and `broken = 0`. Reload once: `X-Map-Tile-Cache` should show a cache hit for previously viewed tiles.
4. Capture the required desktop (1440 x 900) and mobile (390 x 844) screenshots after testing the walking and driving route controls.

## Optional offline safety net

For a rehearsal that must survive upstream outages, serve pre-fetched Fuzhou tiles from a local directory before the proxy fallback. This is a server-side operational addition and should be owned by the deployment maintainer so the tile set, storage limit and source attribution are reviewed together.
