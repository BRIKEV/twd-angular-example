import { twd, userEvent, screenDom } from "twd-js";
import { describe, it, beforeEach } from "twd-js/runner";

describe("Home Page", () => {
  beforeEach(() => {
    twd.clearRequestMockRules();
  });

  it("should welcome the visitor and count clicks", async () => {
    await twd.visit("/");
    twd.should(await screenDom.findByRole("heading", { name: "Welcome to TWD" }), "be.visible");

    const counter = await screenDom.findByRole("button", { name: "Count is 0" });
    await userEvent.click(counter);
    await userEvent.click(counter);

    twd.should(await screenDom.findByRole("button", { name: "Count is 2" }), "be.visible");
  });

  it("should go from an unknown page to the home page", async () => {
    await twd.visit("/nothing-here");
    twd.should(await screenDom.findByRole("heading", { name: "Page not found" }), "be.visible");

    await userEvent.click(await screenDom.findByRole("link", { name: "Back to home" }));

    twd.should(await screenDom.findByRole("heading", { name: "Welcome to TWD" }), "be.visible");
    await twd.url().should("have.pathname", "/");
  });

  it("should start the counter again after leaving the page", async () => {
    await twd.visit("/");
    await userEvent.click(await screenDom.findByRole("button", { name: "Count is 0" }));
    twd.should(await screenDom.findByRole("button", { name: "Count is 1" }), "be.visible");

    await twd.visit("/nothing-here");
    await twd.visit("/");

    twd.should(await screenDom.findByRole("button", { name: "Count is 0" }), "be.visible");
  });
});
