import { twd, expect, userEvent, screenDom } from "twd-js";
import { describe, it, beforeEach } from "twd-js/runner";
import type { Todo } from "../api/todos";
import plannedTodo from "./mocks/plannedTodo.json";

const mockCreated = () =>
  twd.mockRequest("createTodo", {
    method: "POST",
    url: "/api/todos",
    response: plannedTodo,
    status: 201,
  });

const type = async (label: string, text: string) => {
  await userEvent.type(await screenDom.findByLabelText(label), text);
};

const click = async (role: string, name: string) => {
  await userEvent.click(await screenDom.findByRole(role, { name }));
};

const shouldBeOnStep = async (heading: string) => {
  twd.should(await screenDom.findByRole("heading", { name: heading }), "be.visible");
};

const goToReview = async () => {
  await type("Title", "Prepare the release");
  await type("Description", "Everything the team needs before Friday");
  await click("button", "Continue");
  await type("Date", "2035-06-14");
  await click("button", "Continue");
  await shouldBeOnStep("Is everything right?");
};

describe("Plan a Todo", () => {
  beforeEach(() => {
    twd.clearRequestMockRules();
  });

  it("should plan a todo in three steps and show it in the list", async () => {
    await mockCreated();
    await twd.mockRequest("getTodoList", {
      method: "GET",
      url: "/api/todos",
      response: [plannedTodo as Todo],
      status: 200,
    });
    await twd.visit("/plan");

    // Details
    await type("Title", "Prepare the release");
    await type("Description", "Everything the team needs before Friday");
    await click("button", "Add item");
    await type("Checklist item 1", "Write the changelog");
    await click("button", "Add item");
    await type("Checklist item 2", "Tag the version");
    await click("button", "Continue");

    // Schedule
    await type("Date", "2035-06-14");
    await click("radio", "High");
    await click("checkbox", "Email me a reminder");
    await type("Email", "ada@example.com");
    await click("button", "Continue");

    // Review
    await shouldBeOnStep("Is everything right?");
    twd.should(await screenDom.findByText("Jun 14, 2035"), "be.visible");
    twd.should(await screenDom.findByText("ada@example.com"), "be.visible");
    await click("button", "Create todo");

    const { request } = await twd.waitForRequest("createTodo");
    expect(request).to.deep.equal({
      title: "Prepare the release",
      description: "Everything the team needs before Friday",
      date: "2035-06-14",
      priority: "high",
      checklist: ["Write the changelog", "Tag the version"],
      reminderEmail: "ada@example.com",
    });

    await shouldBeOnStep("Todo planned");
    await click("link", "See it in my todos");
    twd.should(await screenDom.findByRole("heading", { name: "Prepare the release" }), "be.visible");
    twd.should(await screenDom.findByText("High priority"), "be.visible");
  });

  it("should not leave a step until its fields are valid", async () => {
    await twd.visit("/plan");

    await click("button", "Continue");
    expect(await screenDom.findAllByText("This field is required.")).to.have.length(2);
    twd.should(await screenDom.findByLabelText("Title"), "be.focused");

    await type("Title", "Prepare the release");
    await type("Description", "Everything the team needs before Friday");
    await click("button", "Continue");
    await shouldBeOnStep("When, and how important is it?");

    await type("Date", "2020-01-01");
    await click("checkbox", "Email me a reminder");
    await type("Email", "ada");
    await click("button", "Continue");
    twd.should(await screenDom.findByText("Choose today or a later date."), "be.visible");
    twd.should(await screenDom.findByText("Enter a valid email address."), "be.visible");

    // Without a reminder the email no longer counts
    await click("checkbox", "Email me a reminder");
    const date = await screenDom.findByLabelText("Date");
    await userEvent.clear(date);
    await userEvent.type(date, "2035-06-14");
    await click("button", "Continue");
    await shouldBeOnStep("Is everything right?");
  });

  it("should go back to the title when it is already taken", async () => {
    await twd.mockRequest("createTodoTaken", {
      method: "POST",
      url: "/api/todos",
      response: { message: "A todo with this title already exists", field: "title" },
      status: 409,
    });
    await twd.visit("/plan");
    await goToReview();
    await click("button", "Create todo");

    twd.should(await screenDom.findByText("You already have a todo with this title."), "be.visible");
    const title = await screenDom.findByLabelText("Title");
    twd.should(title, "have.value", "Prepare the release");

    // Changing the title clears the error, and the schedule is still there
    await userEvent.type(title, " notes");
    await click("button", "Continue");
    await shouldBeOnStep("When, and how important is it?");
    twd.should(await screenDom.findByLabelText("Date"), "have.value", "2035-06-14");
  });

  it("should keep the plan when the server fails and create it on the next try", async () => {
    await twd.mockRequest("createTodo", {
      method: "POST",
      url: "/api/todos",
      response: { message: "Internal server error" },
      status: 500,
    });
    await twd.visit("/plan");
    await goToReview();
    await click("button", "Create todo");

    const alert = await screenDom.findByRole("alert");
    twd.should(alert, "contain.text", "The todo could not be created.");
    twd.should(await screenDom.findByText("Prepare the release"), "be.visible");

    await mockCreated();
    await click("button", "Create todo");
    await shouldBeOnStep("Todo planned");
  });
});
