import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  MAX_IMAGE_SIZE_BYTES,
  supportedImageTypes,
  validateImageBytes,
} from "../src/app/lib/image-storage";
import type { Id } from "./_generated/dataModel";

const http = httpRouter();

const corsHeaders = (request: Request): HeadersInit => ({
  "Access-Control-Allow-Origin": request.headers.get("origin") ?? "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Document-Id",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
});

const jsonResponse = (
  request: Request,
  message: string,
  status: number,
): Response =>
  new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      ...corsHeaders(request),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

const readBoundedBody = async (request: Request): Promise<Uint8Array> => {
  const contentLength = request.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > MAX_IMAGE_SIZE_BYTES) {
    throw new RangeError("Image is too large.");
  }
  if (!request.body) {
    throw new TypeError("Image data is missing.");
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > MAX_IMAGE_SIZE_BYTES) {
      await reader.cancel();
      throw new RangeError("Image is too large.");
    }
    chunks.push(value);
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
};

http.route({
  path: "/images/upload",
  method: "OPTIONS",
  handler: httpAction(async (_ctx, request) =>
    new Response(null, { status: 204, headers: corsHeaders(request) }),
  ),
});

http.route({
  path: "/images/upload",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return jsonResponse(request, "Sign in to upload images.", 401);
    }

    const documentId = request.headers.get("x-document-id");
    if (!documentId) {
      return jsonResponse(request, "The document is required.", 400);
    }

    const ownsDocument = await ctx.runQuery(internal.images.isDocumentOwned, {
      documentId,
      ownerId: identity.subject,
    });
    if (!ownsDocument) {
      return jsonResponse(request, "Document not found or access denied.", 404);
    }

    const contentType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    if (!contentType || !supportedImageTypes.includes(contentType as (typeof supportedImageTypes)[number])) {
      return jsonResponse(request, "Choose a JPEG, PNG, WebP, or GIF image.", 415);
    }

    let bytes: Uint8Array;
    try {
      bytes = await readBoundedBody(request);
    } catch (error) {
      if (error instanceof RangeError) {
        return jsonResponse(request, "Images must be 5 MiB or smaller.", 413);
      }
      if (error instanceof TypeError) {
        return jsonResponse(request, "Image data is missing or incomplete.", 400);
      }
      return jsonResponse(request, "The image upload could not be completed.", 400);
    }

    if (!validateImageBytes(bytes, contentType)) {
      return jsonResponse(request, "The file contents do not match a supported image format.", 415);
    }

    const storageId = await ctx.storage.store(
      new Blob([bytes.buffer as ArrayBuffer], { type: contentType }),
    );
    let assetId: Id<"imageAssets">;
    try {
      assetId = await ctx.runMutation(internal.images.register, {
        documentId,
        ownerId: identity.subject,
        storageId: storageId as Id<"_storage">,
      });
    } catch {
      await ctx.storage.delete(storageId);
      return jsonResponse(request, "The image could not be saved. Please retry.", 500);
    }

    return new Response(JSON.stringify({ assetId }), {
      status: 201,
      headers: {
        ...corsHeaders(request),
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }),
});

http.route({
  path: "/images/get",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return new Response("Unauthorized", { status: 401 });
    }

    const assetId = new URL(request.url).searchParams.get("assetId");
    if (!assetId) {
      return new Response("Image not found", { status: 404 });
    }

    const asset = await ctx.runQuery(internal.images.getForOwner, {
      assetId,
      ownerId: identity.subject,
    });
    if (!asset) {
      return new Response("Image not found", { status: 404 });
    }

    const blob = await ctx.storage.get(asset.storageId);
    if (!blob) {
      return new Response("Image not found", { status: 404 });
    }

    return new Response(blob, {
      status: 200,
      headers: {
        "Content-Type": blob.type,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }),
});

export default http;
