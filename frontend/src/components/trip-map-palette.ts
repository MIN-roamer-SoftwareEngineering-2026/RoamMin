// Shared day palette for the trip map and the route list. Kept in its own module
// so the list does not pull Leaflet into the main bundle for this palette alone.

// Mid-tone on purpose: the map is read on both the light and the dark theme,
// so these need enough luminance to survive the inverted dark tile pane.
const DAY_COLORS = ["#2f7f59", "#3f76b5", "#b5762c", "#7f5aa6", "#b04a63"];

/** Muted, one colour per day, wrapping after five days. */
export function tripDayColor(dayIndex: number) {
  const size = DAY_COLORS.length;
  return DAY_COLORS[((dayIndex % size) + size) % size];
}
