import { useEffect, useState } from "react";

export function useMotion() {
  const [allowed, setAllowed] = useState(
    () =>
      !document.hidden &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAllowed(!document.hidden && !preference.matches);
    document.addEventListener("visibilitychange", update);
    preference.addEventListener("change", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      preference.removeEventListener("change", update);
    };
  }, []);
  return allowed;
}
