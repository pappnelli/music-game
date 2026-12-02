import type { Instrumentation } from "next";
import { reportError } from "@/lib/monitoring/report";

export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  await reportError(error, { runtime: "server", path: request.path });
};
