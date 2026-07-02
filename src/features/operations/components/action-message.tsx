import type { ActionResult } from "@/features/operations/types";

type ActionMessageProps = {
  result: ActionResult | null;
};

export function ActionMessage({ result }: ActionMessageProps) {
  if (!result) {
    return null;
  }

  return (
    <div
      className={
        result.status === "success"
          ? "grid gap-1 text-sm font-medium text-action"
          : "grid gap-1 text-sm font-medium text-danger"
      }
    >
      <p>{result.message}</p>
      {result.detail ? (
        <p className="break-all text-xs font-medium text-muted">
          {result.detail}
        </p>
      ) : null}
    </div>
  );
}
