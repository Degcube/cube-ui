import { UploadInfo } from "./toast.types";

export const isUpload = (data: unknown): data is UploadInfo =>
  typeof data === "object" &&
  data !== null &&
  typeof (data as Partial<UploadInfo>).file === "string" &&
  typeof (data as Partial<UploadInfo>).progress === "number";
