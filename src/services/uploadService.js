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