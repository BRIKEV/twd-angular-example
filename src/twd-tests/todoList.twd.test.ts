import { twd, expect, userEvent, screenDom } from "twd-js";
import { describe, it, beforeEach } from "twd-js/runner";
import type { Todo } from "../api/todos";
import todoListMock from "./mocks/todoList.json";

const mockTodoList = (todos: Todo[]) =>
  twd.mockRequest("getTodoList", {
    method: "GET",
    url: "/api/todos",
    response: todos,
    status: 200,
  });

const fillForm = async () => {
  await userEvent.type(await screenDom.findByLabelText("Title"), "Learn signals");
  await userEvent.type(await screenDom.findByLabelText("Description"), "Read the guide");
  await userEvent.type(await screenDom.findByLabelText("Date"), "2030-06-14");
};

describe("Todo List Page", () => {
  beforeEach(() => {
    twd.clearRequestMockRules();
  });

  it("should display the todo list", async () => {
    await mockTodoList(todoListMock);
    await twd.visit("/todos");

    twd.should(await screenDom.findByRole("heading", { name: "Learn TWD" }), "be.visible");
    twd.should(await screenDom.findByRole("heading", { name: "Build Todo App" }), "be.visible");
    twd.should(
      await screenDom.findByText("Understand how to use TWD for testing web applications"),
      "be.visible",
    );
    twd.should(await screenDom.findByText("Dec 20, 2024"), "be.visible");
    twd.should(await screenDom.findByText("Dec 25, 2024"), "be.visible");
  });

  it("should create a todo", async () => {
    const created = { id: "3", title: "Learn signals", description: "Read the guide", date: "2030-06-14" };
    await mockTodoList([]);
    await twd.mockRequest("createTodo", {
      method: "POST",
      url: "/api/todos",
      response: created,
      status: 201,
    });
    await twd.visit("/todos");
    twd.should(await screenDom.findByText("No todos yet. Create one above!"), "be.visible");

    // The page loads the list again after creating: this is what it will get
    await mockTodoList([created]);
    await fillForm();
    await userEvent.click(await screenDom.findByRole("button", { name: "Create todo" }));

    const { request } = await twd.waitForRequest("createTodo");
    expect(request).to.deep.equal({
      title: "Learn signals",
      description: "Read the guide",
      date: "2030-06-14",
    });
    twd.should(await screenDom.findByRole("heading", { name: "Learn signals" }), "be.visible");
    twd.should(await screenDom.findByLabelText("Title"), "have.value", "");
  });

  it("should delete a todo", async () => {
    await mockTodoList(todoListMock);
    await twd.mockRequest("deleteTodo", {
      method: "DELETE",
      url: "/api/todos/1",
      response: {},
      status: 200,
    });
    await twd.visit("/todos");
    const deleteButton = await screenDom.findByRole("button", { name: "Delete Learn TWD" });

    await mockTodoList(todoListMock.filter((todo) => todo.id !== "1"));
    await userEvent.click(deleteButton);
    await twd.waitForRequest("deleteTodo");

    await twd.waitFor(() => {
      expect(screenDom.queryByRole("heading", { name: "Learn TWD" })).to.equal(null);
    });
    twd.should(await screenDom.findByRole("heading", { name: "Build Todo App" }), "be.visible");
  });

  it("should ask for the missing fields before creating a todo", async () => {
    await mockTodoList([]);
    await twd.visit("/todos");

    await userEvent.type(await screenDom.findByLabelText("Title"), "Learn signals");
    await userEvent.click(await screenDom.findByRole("button", { name: "Create todo" }));

    const alert = await screenDom.findByRole("alert");
    twd.should(alert, "have.text", "Add a title, a description and a date.");
  });

  it("should keep the form filled when the todo cannot be created", async () => {
    await mockTodoList([]);
    await twd.mockRequest("createTodoFail", {
      method: "POST",
      url: "/api/todos",
      response: { message: "Internal server error" },
      status: 500,
    });
    await twd.visit("/todos");
    await fillForm();
    await userEvent.click(await screenDom.findByRole("button", { name: "Create todo" }));

    const alert = await screenDom.findByRole("alert");
    twd.should(alert, "have.text", "The todo could not be created. Try again.");
    twd.should(await screenDom.findByLabelText("Title"), "have.value", "Learn signals");
  });

  it("should show a message when the todos cannot be loaded", async () => {
    await twd.mockRequest("getTodoListFail", {
      method: "GET",
      url: "/api/todos",
      response: { message: "Internal server error" },
      status: 500,
    });
    await twd.visit("/todos");

    const alert = await screenDom.findByRole("alert");
    twd.should(alert, "contain.text", "The todos could not be loaded.");
  });
});
