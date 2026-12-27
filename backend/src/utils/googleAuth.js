import { OAuth2Client } from "google-auth-library";

const VALID_ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);

export function createGoogleVerifier(clientId) {
  if (!clientId) {
    return null;
  }

  const client = new OAuth2Client(clientId);

  return async function verifyGoogleIdToken(credential) {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new Error("Missing token payload.");
    }

    if (!payload.iss || !VALID_ISSUERS.has(payload.iss)) {
      throw new Error("Invalid token issuer.");
    }

    if (payload.aud !== clientId) {
      throw new Error("Invalid token audience.");
    }

    if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) {
      throw new Error("Token has expired.");
    }

    if (!payload.sub || typeof payload.sub !== "string") {
      throw new Error("Missing Google subject identifier.");
    }

    if (!payload.email || typeof payload.email !== "string") {
      throw new Error("Missing email in Google token.");
    }

    if (payload.email_verified !== true) {
      throw new Error("Google email address is not verified.");
    }

    return {
      sub: payload.sub,
      email: payload.email.trim().toLowerCase(),
      name: (payload.name || payload.email.split("@")[0] || "Cricket Fan").trim().slice(0, 120),
      emailVerified: true,
    };
  };
}
