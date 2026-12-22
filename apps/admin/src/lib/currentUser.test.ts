import { describe, expect, it } from "vitest";
import { currentUserFrom } from "./currentUser";

describe("currentUserFrom", () => {
  it("shows the name, with the email as detail", () => {
    expect(currentUserFrom({ id: "u1", name: "Asha Rao", email: "asha@example.com" })).toEqual({
      id: "u1",
      label: "Asha Rao",
      detail: "asha@example.com",
      initial: "A",
    });
  });

  it("falls back to the email, without repeating it", () => {
    expect(currentUserFrom({ id: "u1", name: " ", email: "asha@example.com" })).toMatchObject({
      label: "asha@example.com",
      detail: null,
    });
  });

  it("takes the initial of a phone number from its first digit", () => {
    expect(currentUserFrom({ id: "u1", name: "+919800000000" })?.initial).toBe("9");
  });

  it("is null without a session user", () => {
    expect(currentUserFrom(undefined)).toBeNull();
  });
});
