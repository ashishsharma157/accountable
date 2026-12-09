import { toast } from "sonner";
import { ApiError } from "../../api/client";

export function toastError(e: unknown, fallback = "That didn't save. Try again.") {
  toast.error(e instanceof ApiError ? e.message : fallback);
}
