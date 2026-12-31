import { env } from "../../config/env.js";
import { httpError } from "../../lib/http-error.js";

// Uploads a buffer to ImgBB and returns the hosted image URLs.
export async function uploadImageToImgbb(file) {
  if (!file) throw httpError(400, "Image file is required");
  if (!env.imgbbApiKey) throw httpError(503, "Image upload is not configured");

  const form = new FormData();
  form.append("image", file.buffer.toString("base64"));
  form.append("name", `krishihaat-${Date.now()}`);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${env.imgbbApiKey}`, {
    method: "POST",
    body: form,
  });
  const json = await res.json().catch(() => ({}));

  if (!res.ok || !json.success) {
    throw httpError(502, json.error?.message || "Image upload failed");
  }

  return {
    url: json.data.url,
    displayUrl: json.data.display_url,
  };
}
