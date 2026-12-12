package com.minroamer.routing;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class AmapTransitPlanTest {
    @Test
    void readsLineNamesStopsAndGeometryFromAmapTransit() throws Exception {
        var transit = new ObjectMapper().readTree("""
            {"distance":"6120","cost":{"duration":"1980"},"segments":[
              {"walking":{"distance":"320","cost":{"duration":"270"},"steps":[
                {"polyline":{"polyline":"119.297800,26.080600;119.299000,26.081000"}}
              ]},
               "bus":{"buslines":[{"name":"地铁1号线(三叉街--福州火车站)","type":"地铁线路",
                 "departure_stop":{"name":"南门兜"},"arrival_stop":{"name":"达道"},
                 "via_num":"2","distance":"4100","cost":{"duration":"720"},
                 "polyline":{"polyline":"119.299000,26.081000;119.305000,26.070000"}}]}},
              {"walking":{"steps":[]},
               "bus":{"buslines":[{"name":"52路(达道--烟台山)","type":"普通公交线路",
                 "departure_stop":{"name":"达道"},"arrival_stop":{"name":"烟台山"},
                 "via_num":"3","distance":"1700","cost":{"duration":"600"},
                 "polyline":"119.305000,26.070000;119.311100,26.056700"}]}}
            ]}
            """);

        AmapTransitPlan plan = AmapTransitPlan.parse(transit);

        assertThat(plan.distanceMeters()).isEqualTo(6120);
        assertThat(plan.durationSeconds()).isEqualTo(1980);
        assertThat(plan.coordinates()).hasSize(4);
        assertThat(plan.segments()).extracting(RouteController.Segment::kind)
            .containsExactly("walk", "subway", "bus");
        assertThat(plan.segments().get(1).line()).isEqualTo("地铁1号线");
        assertThat(plan.segments().get(1).from()).isEqualTo("南门兜");
        assertThat(plan.segments().get(1).stops()).isEqualTo(3);
        assertThat(plan.segments().get(2).line()).isEqualTo("52路");
    }

    @Test
    void shortNameDropsTheDirectionSuffix() {
        assertThat(AmapTransitPlan.shortName("K2路（北线）")).isEqualTo("K2路");
        assertThat(AmapTransitPlan.shortName("(无名)")).isNull();
    }
}
