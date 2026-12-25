import { useSyncExternalStore } from "react";

const noSub = () => () => {};

// False on the server and in the first paint, true right after. For anything
// only this device knows (the saved bag), so the page matches the server's HTML.
export default function useInBrowser() {
  return useSyncExternalStore(noSub, () => true, () => false);
}
