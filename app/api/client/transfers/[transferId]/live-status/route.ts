import {
  ClientTransferLiveStatusError,
  getClientTransferLiveStatus
} from "@/features/operations/client-transfer-live-status-server";
import { privateJsonResponse } from "@/lib/security/private-response";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ transferId: string }> }
) {
  const { transferId } = await params;

  try {
    const status = await getClientTransferLiveStatus(transferId);
    return privateJsonResponse(status);
  } catch (error) {
    if (error instanceof ClientTransferLiveStatusError) {
      const status =
        error.code === "unauthenticated"
          ? 401
          : error.code === "invalid_request"
            ? 400
            : error.code === "rate_limited"
              ? 429
              : error.code === "forbidden"
                ? 403
                : 404;
      return privateJsonResponse(
        { error: error.code },
        {
          headers: status === 429 ? { "Retry-After": "60" } : undefined,
          status
        }
      );
    }

    return privateJsonResponse(
      { error: "live_status_unavailable" },
      { status: 503 }
    );
  }
}
