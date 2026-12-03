import { useSyncExternalStore } from "react";
import { useStore } from "../commands/store";
const query = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const media = matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
export function useReducedMotion(): boolean {
  const application = useStore((state) => state.preferences.reducedMotion);
  const system = useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
  return application || system;
}
