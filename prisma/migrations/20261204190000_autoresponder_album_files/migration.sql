CREATE TABLE "autoresponder_album_files" (
    "autoresponder_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "file_name" TEXT NOT NULL,
    "data" BLOB NOT NULL,

    PRIMARY KEY ("autoresponder_id", "position"),
    CONSTRAINT "autoresponder_album_files_autoresponder_id_fkey" FOREIGN KEY ("autoresponder_id") REFERENCES "autoresponders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
