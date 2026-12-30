// Uses the shared Node client (same base URL) so an expired session (401)
// is handled like every other protected request (P5).
import api from "../utils/api";

export const generateUploadUrl =
  async (fileType, token) => {

    const response =
      await api.post(

        "/api/upload/generate-url",

        { fileType },

        {
          headers: {
            Authorization:
              `Bearer ${token}`
          }
        }
      );

    return response.data;
  };


  export const uploadToS3 = async (

    uploadUrl,
    file

  ) => {

    const response =

      await fetch(

        uploadUrl,

        {

          method: "PUT",

          headers: {

            "Content-Type":
              file.type
          },

          body: file
        }
      );

    if (!response.ok) {

      const text =
        await response.text();

      console.error(
        "S3 Error:",
        text
      );

      throw new Error(
        "S3 upload failed"
      );
    }

    return true;
  };

// Cloudinary: signed multipart POST. Every field comes from Node
// (/api/upload/generate-url) and is covered by its signature.
export const uploadToCloudinary = async (

  uploadUrl,
  uploadFields,
  file

) => {

  const form = new FormData();

  Object.entries(uploadFields || {}).forEach(([key, value]) => {
    form.append(key, String(value));
  });

  form.append("file", file);

  const response =
    await fetch(uploadUrl, { method: "POST", body: form });

  if (!response.ok) {

    console.error(
      "Cloudinary upload failed:",
      response.status
    );

    throw new Error(
      "Image upload failed"
    );
  }

  return true;
};


// Uploads with the method that matches the storage Node chose
// (`provider`: "cloudinary" or "s3"; older servers send no provider = S3).
export const uploadImage = (uploadData, file) =>
  uploadData?.provider === "cloudinary"
    ? uploadToCloudinary(uploadData.uploadUrl, uploadData.uploadFields, file)
    : uploadToS3(uploadData.uploadUrl, file);
