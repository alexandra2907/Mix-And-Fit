const CLOUD_NAME = "wzgyrzcc";
const UPLOAD_PRESET = "mixfit_unsigned";


// Shrinks a photo before upload: at most 1200 px on the long side, JPEG quality 0.82
async function compressImage(file) {
    if (file.type === "image/png" || file.type === "image/webp") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob || file;
  } catch {
    return file;
  }
}

export async function uploadImage(file) {
  const formData = new FormData();
    const smaller = await compressImage(file);
  formData.append("file", smaller, "photo.jpg");
  formData.append("upload_preset", UPLOAD_PRESET);

  const response = await fetch(
    "https://api.cloudinary.com/v1_1/" + CLOUD_NAME + "/image/upload",
    { method: "POST", body: formData }
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "Upload failed");
  }
  return data.secure_url;
}

// Smaller, optimized version of an image for the cards (faster page)
export function thumbnail(url) {
  return url.replace("/upload/", "/upload/w_400,q_auto,f_auto/");
}

// Opens Google Lens with a photo that is already online
export function lensUrl(url) {
  return "https://lens.google.com/uploadbyurl?url=" + encodeURIComponent(url);
}