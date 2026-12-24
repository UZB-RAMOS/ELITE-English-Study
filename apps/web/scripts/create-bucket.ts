/** Creates the private bucket of Docker Compose. Waits for the storage to start; an existing bucket is left as it is. */
import { CreateBucketCommand, HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';

const { S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_REGION } = process.env;
if (!S3_BUCKET || !S3_ENDPOINT || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) throw new Error('S3_* settings are missing');
const client = new S3Client({
  region: S3_REGION || 'us-east-1',
  endpoint: S3_ENDPOINT,
  forcePathStyle: true,
  credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
});
const Bucket = S3_BUCKET;
const ready = () =>
  client.send(new HeadBucketCommand({ Bucket })).then(
    () => true,
    async (error: { $metadata?: { httpStatusCode?: number } }) => {
      if (error.$metadata?.httpStatusCode === 404) await client.send(new CreateBucketCommand({ Bucket }));
      return error.$metadata?.httpStatusCode === 404;
    },
  );
for (let attempt = 1; !(await ready()); attempt += 1) {
  if (attempt === 30) throw new Error('The file storage does not answer');
  await new Promise((resolve) => setTimeout(resolve, 1_000));
}
console.log(`Bucket ${Bucket} is ready`);
