import type { JSONContent } from "@tiptap/core";
import { validateDocumentContent } from "../../lib/document-content";
import { logUnexpectedFailure } from "../../lib/error-logging";

export type SaveStatus = "Saving" | "Saved" | "Save failed";

interface DocumentAutosaveOptions {
  initialContent: JSONContent;
  save: (content: JSONContent) => Promise<unknown>;
  onStatusChange: (status: SaveStatus) => void;
  onValidationError?: (message: string | null) => void;
  debounceMs?: number;
}

const serialize = (content: JSONContent) => JSON.stringify(content);

export class DocumentAutosave {
  private latestContent: JSONContent;
  private latestSerialized: string;
  private lastSavedSerialized: string;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<void> | null = null;
  private flushAfterFlight = false;
  private timerExpired = false;
  private isDisposed = false;

  constructor(private readonly options: DocumentAutosaveOptions) {
    this.latestContent = options.initialContent;
    this.latestSerialized = serialize(options.initialContent);
    this.lastSavedSerialized = this.latestSerialized;
  }

  activate() {
    this.isDisposed = false;
  }

  update(content: JSONContent) {
    const serialized = serialize(content);
    if (serialized === this.latestSerialized) {
      return;
    }

    this.latestContent = content;
    this.latestSerialized = serialized;
    this.setValidationError(null);
    this.notifyStatus("Saving");
    this.timerExpired = false;
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.timerExpired = true;
      void this.saveLatest();
    }, this.options.debounceMs ?? 900);
  }

  async saveNow() {
    this.clearTimer();
    this.timerExpired = true;
    await this.saveLatest(true);
  }

  dispose() {
    this.isDisposed = true;
    void this.saveNow();
  }

  private async saveLatest(forceAfterFlight = false): Promise<void> {
    if (this.inFlight) {
      if (forceAfterFlight || this.timerExpired) {
        this.flushAfterFlight = true;
      }

      await this.inFlight;
      if (forceAfterFlight && this.hasUnsavedContent()) {
        await this.saveLatest(true);
      }
      return;
    }

    if (!this.hasUnsavedContent()) {
      this.notifyStatus("Saved");
      this.timerExpired = false;
      return;
    }

    const validation = validateDocumentContent(this.latestContent);
    if (!validation.valid) {
      this.setValidationError(validation.error);
      this.timerExpired = false;
      this.flushAfterFlight = false;
      this.notifyStatus("Save failed");
      return;
    }

    this.setValidationError(null);
    const content = this.latestContent;
    const serialized = this.latestSerialized;
    this.flushAfterFlight = false;
    this.timerExpired = false;

    let succeeded = false;
    const request = Promise.resolve()
      .then(() => this.options.save(content))
      .then(
        () => {
          succeeded = true;
          this.lastSavedSerialized = serialized;
        },
        (error) => {
          logUnexpectedFailure("documents.autosave", error);
          this.clearTimer();
          this.timerExpired = false;
          this.flushAfterFlight = false;
          this.notifyStatus("Save failed");
        },
      )
      .then(async () => {
        this.inFlight = null;

        if (!succeeded) {
          return;
        }

        if (!this.hasUnsavedContent()) {
          this.notifyStatus("Saved");
          return;
        }

        this.notifyStatus("Saving");
        if (this.flushAfterFlight || this.timerExpired) {
          this.flushAfterFlight = false;
          this.timerExpired = false;
          await this.saveLatest(true);
        }
      });

    this.inFlight = request;
    this.notifyStatus("Saving");
    await request;
  }

  private hasUnsavedContent() {
    return this.latestSerialized !== this.lastSavedSerialized;
  }

  private notifyStatus(status: SaveStatus) {
    if (!this.isDisposed) {
      this.options.onStatusChange(status);
    }
  }

  private setValidationError(message: string | null) {
    this.options.onValidationError?.(message);
  }

  private clearTimer() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
