export const supportedImages = ["image/jpeg", "image/png", "image/webp"];
const attachmentLimit = 350000;

export function communityImageUrl(attachment) {
  if (!supportedImages.includes(attachment?.mime) || typeof attachment.data !== "string" ||
      !attachment.data || attachment.data.length > attachmentLimit || !/^[A-Za-z0-9+/]+={0,2}$/.test(attachment.data)) return "";
  return `data:${attachment.mime};base64,${attachment.data}`;
}

export async function prepareCommunityImage(file) {
  if (!supportedImages.includes(file?.type)) throw new Error("Choose a JPG, PNG, or WebP image.");
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error("Choose an image smaller than 10 MB.");

  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error("This file couldn’t be opened as an image.");
  }

  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context || !image.width || !image.height) throw new Error("Couldn’t prepare this image.");
    for (const longestSide of [1080, 810, 600, 450]) {
      const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const encoded = canvas.toDataURL("image/jpeg", 0.77).split(",")[1];
      const attachment = { mime: "image/jpeg", data: encoded };
      if (communityImageUrl(attachment)) return attachment;
    }
    throw new Error("This photo is too large. Try a smaller image.");
  } finally {
    image.close();
  }
}
