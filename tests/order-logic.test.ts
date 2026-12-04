import { describe, expect, it } from "vitest";
import {
  canTransition,
  deliveryFee,
  DELIVERY_FEE_PAISE,
  FREE_DELIVERY_THRESHOLD_PAISE,
  groupByFarmer,
  normalizeCart,
} from "@/lib/order-logic";

describe("deliveryFee", () => {
  it("charges a flat fee below the threshold", () => {
    expect(deliveryFee(FREE_DELIVERY_THRESHOLD_PAISE - 1)).toBe(DELIVERY_FEE_PAISE);
  });
  it("is free at or above the threshold", () => {
    expect(deliveryFee(FREE_DELIVERY_THRESHOLD_PAISE)).toBe(0);
  });
});

describe("order status transitions", () => {
  it("lets farmers move orders forward one step at a time", () => {
    expect(canTransition("pending", "accepted", "farmer")).toBe(true);
    expect(canTransition("accepted", "packed", "farmer")).toBe(true);
    expect(canTransition("packed", "out_for_delivery", "farmer")).toBe(true);
    expect(canTransition("out_for_delivery", "delivered", "farmer")).toBe(true);
  });
  it("blocks skipping steps or reopening finished orders", () => {
    expect(canTransition("pending", "delivered", "farmer")).toBe(false);
    expect(canTransition("delivered", "pending", "farmer")).toBe(false);
    expect(canTransition("cancelled", "accepted", "farmer")).toBe(false);
  });
  it("lets consumers cancel only while pending", () => {
    expect(canTransition("pending", "cancelled", "consumer")).toBe(true);
    expect(canTransition("accepted", "cancelled", "consumer")).toBe(false);
    expect(canTransition("pending", "accepted", "consumer")).toBe(false);
  });
  it("gives admins no order transitions", () => {
    expect(canTransition("pending", "accepted", "admin")).toBe(false);
  });
});

describe("cart helpers", () => {
  it("merges duplicate lines and drops empty ones", () => {
    expect(
      normalizeCart([
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 0 },
        { productId: 1, quantity: 3 },
      ]),
    ).toEqual([{ productId: 1, quantity: 5 }]);
  });
  it("groups lines by farmer", () => {
    const groups = groupByFarmer([
      { farmerId: 7, id: "a" },
      { farmerId: 9, id: "b" },
      { farmerId: 7, id: "c" },
    ]);
    expect([...groups.keys()]).toEqual([7, 9]);
    expect(groups.get(7)!.map((l) => l.id)).toEqual(["a", "c"]);
  });
});
