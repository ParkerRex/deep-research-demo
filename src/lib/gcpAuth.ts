import { GoogleAuth } from "google-auth-library";
import { readAppConfig } from "@/config/env";
import { OperationControlError } from "@/lib/security/operations";

const SCOPES = [
  "https://www.googleapis.com/auth/cloud-platform",
  "https://www.googleapis.com/auth/generative-language",
];

type ServiceAccountJson = {
  client_email: string;
  private_key: string;
};

function readServiceAccountJson(): ServiceAccountJson | null {
  try {
    if (readAppConfig().aiProviderMode === "disabled") return null;
  } catch {
    throw new OperationControlError("disabled");
  }
  const base64 = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64;
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;

  const jsonString =
    typeof base64 === "string" && base64.trim()
      ? Buffer.from(base64.trim(), "base64").toString("utf8")
      : typeof raw === "string" && raw.trim()
        ? raw.trim()
        : "";

  if (!jsonString) return null;

  let parsed: Partial<ServiceAccountJson>;
  try {
    parsed = JSON.parse(jsonString) as Partial<ServiceAccountJson>;
  } catch {
    throw new OperationControlError("disabled");
  }
  if (!parsed.client_email || !parsed.private_key) return null;

  return {
    client_email: parsed.client_email,
    private_key: parsed.private_key,
  };
}

export async function getGoogleOAuthAccessToken(): Promise<string | null> {
  const creds = readServiceAccountJson();
  if (!creds) return null;

  const auth = new GoogleAuth({
    credentials: creds,
    scopes: SCOPES,
  });

  return (await auth.getAccessToken()) || null;
}

export async function getGeminiRequestAuthHeaders(): Promise<{
  headers: Record<string, string>;
}> {
  const projectForBilling =
    process.env.GOOGLE_GEMINI_USER_PROJECT ||
    process.env.GOOGLE_CLOUD_USER_PROJECT ||
    "";

  const token = await getGoogleOAuthAccessToken();
  if (!token) {
    throw new OperationControlError("disabled");
  }

  return {
    headers: {
      Authorization: `Bearer ${token}`,
      ...(projectForBilling
        ? { "x-goog-user-project": projectForBilling }
        : {}),
    },
  };
}
