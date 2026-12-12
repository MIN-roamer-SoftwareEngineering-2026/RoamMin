package com.minroamer.trip;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The fixed set of destinations a trip can contain. It mirrors
 * {@code frontend/src/data/destinations.ts}; keep both lists in step.
 */
public final class DestinationCatalog {
    public record Destination(
        String id, String nameZh, String nameEn, String districtZh, String districtEn,
        double lat, double lng
    ) {}

    private static final List<Destination> ALL = List.of(
        new Destination("sanfang-qixiang", "三坊七巷", "Three Lanes and Seven Alleys", "鼓楼区", "Gulou", 26.0806, 119.2978),
        new Destination("yantaishan", "烟台山历史风貌区", "Yantai Hill", "仓山区", "Cangshan", 26.0479, 119.3119),
        new Destination("gushan", "鼓山", "Gushan", "晋安区", "Jin'an", 26.0553, 119.3812),
        new Destination("pingtan-island", "平潭岛", "Pingtan Island", "平潭综合实验区", "Pingtan", 25.5034, 119.7912),
        new Destination("shangxiahang", "上下杭历史文化街区", "Shangxiahang Historic District", "台江区", "Taijiang", 26.0540, 119.3040),
        new Destination("west-lake-park", "福州西湖公园", "Fuzhou West Lake Park", "鼓楼区", "Gulou", 26.0895, 119.2836),
        new Destination("fudao", "福州福道", "Fudao Trail", "鼓楼区", "Gulou", 26.0733, 119.2627),
        new Destination("mawei-shipyard", "中国船政文化城", "China Shipbuilding Culture City", "马尾区", "Mawei", 25.9900, 119.4567),
        new Destination("min-river-waterfront", "闽江滨江", "Min River Waterfront", "台江区 / 仓山区", "Taijiang / Cangshan", 26.0530, 119.3060),
        new Destination("fzu-qishan", "福州大学（旗山校区）", "Fuzhou University (Qishan Campus)", "闽侯县", "Minhou", 26.0614, 119.1933)
    );

    private static final Map<String, Destination> BY_ID = ALL.stream()
        .collect(Collectors.toUnmodifiableMap(Destination::id, Function.identity()));

    private DestinationCatalog() {}

    public static List<Destination> all() {
        return ALL;
    }

    public static boolean contains(String id) {
        return id != null && BY_ID.containsKey(id);
    }
}
