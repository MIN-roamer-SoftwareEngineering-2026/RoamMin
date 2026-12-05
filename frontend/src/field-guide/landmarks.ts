import churchEmblem from "../assets/yantai-hill/church-emblem.png";
import hillPanorama from "../assets/yantai-hill/hill-panorama.png";
import stoneChurch from "../assets/yantai-hill/stone-church.png";
import ginkgo from "../assets/yantai-hill/ginkgo.png";
import hillsideLane from "../assets/yantai-hill/hillside-lane.png";
import meadowLandmark from "../assets/yantai-hill/meadow-landmark.png";

export interface Landmark {
  name: string;
  motifs: string[][];
}
export const landmarks: Record<string, Landmark> = {
  "sanfang-qixiang": {
    name: "三坊七巷",
    motifs: [
      ["马鞍墙", "沿屋脊找起伏的山墙，再沿白墙走进坊巷。"],
      ["南后街爱心树", "从街面抬头，看树冠在两排木铺之间形成的心形轮廓。"],
      ["水榭戏台", "在衣锦坊的庭院看临水戏台，留意木柱在池面上的倒影。"],
    ],
  },
  yantaishan: {
    name: "烟台山",
    motifs: [
      ["石厝教堂", "留意灰色石材、尖拱和山坡的高低变化。"],
      ["银杏", "在树下回望石墙，叶色会随季节变化。"],
      ["坡地街巷", "沿坡地和石阶慢走，街角能看到近代建筑。"],
    ],
  },
  gushan: {
    name: "鼓山",
    motifs: [
      ["登山古道", "沿林荫石阶拾级而上。"],
      ["涌泉寺", "从山林轮廓中找寺院的屋檐。"],
      ["摩崖石刻", "沿途留意山石上的题刻。"],
    ],
  },
  "pingtan-island": {
    name: "平潭岛",
    motifs: [
      ["北港石头厝", "看花岗岩砌成的墙面和屋瓦上压着的小石块。"],
      ["龙王头海滩", "沿开阔沙岸看浪线和远处的海平面。"],
      ["长江澳风车", "沿海岸望去，风机的白色叶片会在天际线上转动。"],
    ],
  },
  shangxiahang: {
    name: "上下杭",
    motifs: [
      ["沿河商铺", "水岸的骑行与步行视角各有变化。"],
      ["商帮会馆", "看会馆门面的木作和街区留下的商贸印记。"],
      ["水上石桥", "从桥边看街巷、铺面和河面的倒影。"],
    ],
  },
  "west-lake-park": {
    name: "西湖公园",
    motifs: [
      ["湖畔垂柳", "在绿荫下沿水岸步行。"],
      ["园林亭榭", "从亭旁挑一个看水的角度。"],
      ["湖岛曲桥", "沿园中桥岸观察湖岛之间的关系。"],
    ],
  },
  fudao: {
    name: "福州福道",
    motifs: [
      ["钢构栈道", "看钢架如何架起穿越森林的步道。"],
      ["树冠", "在高处与树冠平视。"],
      ["环形步道", "留意转弯处上下层的步行视角。"],
    ],
  },
  "mawei-shipyard": {
    name: "中国船政文化城",
    motifs: [
      ["船舶模型", "从船体、烟囱和甲板认识近代造船。"],
      ["近代厂房", "看车间和工业遗存的尺度。"],
      ["展馆", "从历史展陈了解马尾船政。"],
    ],
  },
  "min-river-waterfront": {
    name: "闽江滨江",
    motifs: [
      ["沿江桥梁", "在开阔的江岸观察桥跨和水面。"],
      ["江滨步道", "沿步道听水声，感受城市和江岸之间的距离。"],
      ["两岸夜色", "傍晚看江面从天光转为灯光倒影。"],
    ],
  },
};
const yantaiArt: Record<string, string> = {
  icon: churchEmblem,
  scene: hillPanorama,
  spot0: stoneChurch,
  spot1: ginkgo,
  spot2: hillsideLane,
  tile: meadowLandmark,
};

export function illustration(id: string, part: string) {
  if (id === "yantaishan") return yantaiArt[part];
  return "/field-guide/" + id + "-" + part + ".webp";
}
