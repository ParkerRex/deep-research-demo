import { GoogleAuth } from "google-auth-library";

const SCOPES = [
  "https://www.googleapis.com/auth/cloud-platform",
  "https://www.googleapis.com/auth/generative-language",
];

type ServiceAccountJson = {
  client_email: string;
  private_key: string;
};

function readServiceAccountJson(): ServiceAccountJson | null {
  const base64 = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64;
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;

  const jsonString =
    typeof base64 === "string" && base64.trim()
      ? Buffer.from(base64.trim(), "base64").toString("utf8")
      : typeof raw === "string" && raw.trim()
        ? raw.trim()
        : "";

  if (!jsonString) return null;

  const parsed = JSON.parse(jsonString) as Partial<ServiceAccountJson>;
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

export async function getGeminiRequestAuthHeaders(): Promise<
  | { kind: "oauth"; headers: Record<string, string> }
  | { kind: "apiKey"; headers: Record<string, string> }
> {
  const projectForBilling =
    process.env.GOOGLE_GEMINI_USER_PROJECT ||
    process.env.GOOGLE_CLOUD_USER_PROJECT ||
    "";

  const token = await getGoogleOAuthAccessToken();
  if (token) {
    return {
      kind: "oauth",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(projectForBilling
          ? { "x-goog-user-project": projectForBilling }
          : {}),
      },
    };
  }

  const apiKey =
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.API_KEY ||
    "";

  return {
    kind: "apiKey",
    headers: {
      ...(apiKey ? { "x-goog-api-key": apiKey } : {}),
      ...(projectForBilling
        ? { "x-goog-user-project": projectForBilling }
        : {}),
    },
  };
}
