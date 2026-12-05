import { auth } from "@clerk/nextjs/server";
import {
  getConvexSiteUrl,
  supportedImageTypes,
} from "@/src/app/lib/image-storage";
import {
  logUnexpectedFailure,
  resolveCorrelationId,
} from "@/src/app/lib/error-logging";

export const dynamic = "force-dynamic";

interface ImageRouteProps {
  params: Promise<{ assetId: string }>;
}

export async function GET(request: Request, { params }: ImageRouteProps) {
  const correlationId = resolveCorrelationId(
    request.headers.get("x-request-id"),
  );
  const { assetId } = await params;
  if (!/^[A-Za-z0-9_-]+$/.test(assetId)) {
    return new Response("Image not found.", { status: 404 });
  }

  const { userId, getToken } = await auth();
  if (!userId) {
    return new Response("Unauthorized.", { status: 401 });
  }

  const token = await getToken({ template: "convex" });
  if (!token) {
    return new Response("Unauthorized.", { status: 401 });
  }

  try {
    const siteUrl = getConvexSiteUrl(
      process.env.NEXT_PUBLIC_CONVEX_URL,
      process.env.CONVEX_SITE_URL ?? process.env.NEXT_PUBLIC_CONVEX_SITE_URL,
    );
    const image = await fetch(
      `${siteUrl}/images/get?assetId=${encodeURIComponent(assetId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );
    if (!image.ok) {
      if (image.status >= 500) {
        logUnexpectedFailure(
          "images.proxy.fetch",
          new Error(),
          correlationId,
        );
      }
      return new Response(
        image.status === 401 ? "Unauthorized." : "Image not found.",
        {
          status: image.status === 401 ? 401 : 404,
          headers: { "X-Request-Id": correlationId },
        },
      );
    }

    const contentType = image.headers.get("content-type");
    if (
      !contentType ||
      !supportedImageTypes.includes(
        contentType as (typeof supportedImageTypes)[number],
      )
    ) {
      logUnexpectedFailure(
        "images.proxy.content-type",
        new Error(),
        correlationId,
      );
      return new Response("Image unavailable.", {
        status: 502,
        headers: { "X-Request-Id": correlationId },
      });
    }

    return new Response(image.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logUnexpectedFailure("images.proxy.fetch", error, correlationId);
    return new Response("Image unavailable.", {
      status: 502,
      headers: { "X-Request-Id": correlationId },
    });
  }
}
