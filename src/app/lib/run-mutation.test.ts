import { afterEach, describe, expect, it, vi } from "vitest";
import { runMutationWithCallbacks } from "./run-mutation";

describe("runMutationWithCallbacks", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps a dialog pending and open until the mutation succeeds", async () => {
    let resolveMutation: ((value: string) => void) | undefined;
    let isOpen = true;
    const pendingChanges: boolean[] = [];
    const action = runMutationWithCallbacks(
      () =>
        new Promise<string>((resolve) => {
          resolveMutation = resolve;
        }),
      {
        onPendingChange: (pending) => pendingChanges.push(pending),
        onSuccess: () => {
          isOpen = false;
        },
        onFailure: vi.fn(),
      },
      "documents.delete",
    );

    expect(pendingChanges).toEqual([true]);
    expect(isOpen).toBe(true);

    resolveMutation?.("deleted");
    await expect(action).resolves.toBe(true);
    expect(pendingChanges).toEqual([true, false]);
    expect(isOpen).toBe(false);
  });

  it("keeps the dialog open after failure and allows a retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let isOpen = true;
    const onPendingChange = vi.fn();
    const onSuccess = vi.fn(() => {
      isOpen = false;
    });
    const onFailure = vi.fn();
    const mutation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("internal failure"))
      .mockResolvedValue("done");
    const callbacks = { onPendingChange, onSuccess, onFailure };

    await expect(
      runMutationWithCallbacks(mutation, callbacks, "documents.delete"),
    ).resolves.toBe(false);
    expect(isOpen).toBe(true);
    expect(onFailure).toHaveBeenCalledOnce();

    await expect(
      runMutationWithCallbacks(mutation, callbacks, "documents.delete"),
    ).resolves.toBe(true);
    expect(isOpen).toBe(false);
    expect(mutation).toHaveBeenCalledTimes(2);
    expect(onPendingChange.mock.calls).toEqual([
      [true],
      [false],
      [true],
      [false],
    ]);
    expect(onSuccess).toHaveBeenCalledOnce();
  });
});
