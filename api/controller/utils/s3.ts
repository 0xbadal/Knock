import { S3Client } from "@aws-sdk/client-s3";

let client: S3Client | undefined;

export function getS3Client(): S3Client {
  if (client) return client;

  const region = process.env.AWS_REGION;
  if (!region) {
    throw new Error(
      "S3 is not configured: AWS_REGION is missing. " +
        "Set AWS_REGION (plus AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY) " +
        "or use UPLOAD_FILE_SERVICE=DISK.",
    );
  }

  client = new S3Client({
    region,
    // Fall back to the default credential provider chain when the static
    // keys are absent instead of passing empty strings.
    credentials:
      process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
        ? {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
          }
        : undefined,
    forcePathStyle: true, // important for MinIO / local S3
  });

  return client;
}
