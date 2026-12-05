import { logUnexpectedFailure, type ErrorOperation } from "./error-logging";

interface MutationCallbacks<T> {
  onPendingChange: (pending: boolean) => void;
  onSuccess: (value: T) => void;
  onFailure: () => void;
}

export const runMutationWithCallbacks = async <T>(
  mutation: () => Promise<T>,
  callbacks: MutationCallbacks<T>,
  operation: ErrorOperation,
): Promise<boolean> => {
  callbacks.onPendingChange(true);

  let result: { success: true; value: T } | { success: false };
  try {
    result = { success: true, value: await mutation() };
  } catch (error) {
    logUnexpectedFailure(operation, error);
    callbacks.onFailure();
    result = { success: false };
  } finally {
    callbacks.onPendingChange(false);
  }

  if (!result.success) return false;

  callbacks.onSuccess(result.value);
  return true;
};
