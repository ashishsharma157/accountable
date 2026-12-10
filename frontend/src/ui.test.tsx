import { renderHook } from "@testing-library/react";
import { useUI } from "./ui";

test("useUI needs a UIProvider", () => {
  expect(() => renderHook(() => useUI())).toThrow("useUI outside UIProvider");
});
