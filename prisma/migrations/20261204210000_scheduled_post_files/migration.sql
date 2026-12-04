CREATE TABLE "scheduled_post_files" (
    "post_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime" TEXT,
    "data" BLOB NOT NULL,

    PRIMARY KEY ("post_id", "position"),
    CONSTRAINT "scheduled_post_files_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "scheduled_posts" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
