CREATE TABLE "stored_uploads" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "file_name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "received" INTEGER NOT NULL DEFAULT 0,
    "updated_at" DATETIME NOT NULL,
    "complete" BOOLEAN NOT NULL DEFAULT false,
    "purpose" TEXT NOT NULL DEFAULT 'attachment',
    "retained" BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX "stored_uploads_retained_updated_at_idx" ON "stored_uploads"("retained", "updated_at");

CREATE TABLE "stored_upload_chunks" (
    "upload_id" TEXT NOT NULL,
    "offset" INTEGER NOT NULL,
    "data" BLOB NOT NULL,
    PRIMARY KEY ("upload_id", "offset"),
    CONSTRAINT "stored_upload_chunks_upload_id_fkey" FOREIGN KEY ("upload_id") REFERENCES "stored_uploads" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "scheduled_post_files" ADD COLUMN "upload_id" TEXT;
ALTER TABLE "autoresponder_album_files" ADD COLUMN "upload_id" TEXT;
