import { toast } from "sonner";
import es from "../../messages/es.json";
import en from "../../messages/en.json";
import { useAtlas } from "@/store/atlas";

const MESSAGES = { es, en } as const;

/** User-facing error toast in the current language. The technical detail goes to the console, never to the user. */
export function notifyError(e: unknown, key: "unexpected" | "invalidInput" = "unexpected") {
  console.error(e);
  toast.error(MESSAGES[useAtlas.getState().locale].errors[key]);
}
