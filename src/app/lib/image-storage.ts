export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const supportedImageTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type SupportedImageType = (typeof supportedImageTypes)[number];

export const validateImageFile = (
  file: Pick<File, "type" | "size">,
): string | null => {
  if (!supportedImageTypes.includes(file.type as SupportedImageType)) {
    return "Choose a JPEG, PNG, WebP, or GIF image.";
  }
  if (file.size === 0) {
    return "The selected image is empty.";
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "Images must be 5 MiB or smaller.";
  }
  return null;
};

export const validateImageBytes = (
  bytes: Uint8Array,
  contentType: string,
): contentType is SupportedImageType => {
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (contentType === "image/webp") {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }
  if (contentType === "image/gif") {
    const signature = String.fromCharCode(...bytes.slice(0, 6));
    return bytes.length >= 6 && (signature === "GIF87a" || signature === "GIF89a");
  }
  return false;
};

export const getConvexSiteUrl = (
  convexUrl: string | undefined,
  explicitSiteUrl?: string,
): string => {
  const siteUrl = explicitSiteUrl?.trim();
  if (siteUrl) {
    return new URL(siteUrl).origin;
  }
  if (!convexUrl) {
    throw new Error("Missing Convex deployment URL.");
  }

  const url = new URL(convexUrl);
  if (url.hostname.endsWith(".convex.cloud")) {
    url.hostname = `${url.hostname.slice(0, -".convex.cloud".length)}.convex.site`;
    return url.origin;
  }
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") {
    url.port = String(Number(url.port || "3210") + 1);
    return url.origin;
  }

  throw new Error("Set NEXT_PUBLIC_CONVEX_SITE_URL for this Convex deployment.");
};
