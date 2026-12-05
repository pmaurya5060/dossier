import { AuthConfig } from "convex/server";

export default {
  providers: [
    {
      // Replace with your Clerk Frontend API URL
      // or with `process.env.CLERK_JWT_ISSUER_DOMAIN`
      // and configure CLERK_JWT_ISSUER_DOMAIN on the Convex Dashboard
      // See https://docs.convex.dev/auth/clerk#configuring-dev-and-prod-instances
      // Team sharing requires Clerk's signed active-organization claim.
      domain: "https://working-leopard-33.clerk.accounts.dev",
      applicationID: "convex",
    },
  ]
} satisfies AuthConfig;