-- CreateTable
CREATE TABLE "CarouselPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "photoId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CarouselPhoto_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "Photo" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Photo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "filename" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "thumbnailPath" TEXT,
    "livePhotoVideoPath" TEXT,
    "date" DATETIME NOT NULL,
    "exifDate" DATETIME,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "type" TEXT NOT NULL DEFAULT 'image',
    "width" INTEGER,
    "height" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "PhotoTag" (
    "photoId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    PRIMARY KEY ("photoId", "tagId"),
    CONSTRAINT "PhotoTag_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "Photo" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PhotoTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ShareLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "url" TEXT NOT NULL,
    "expiryDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accessCount" INTEGER NOT NULL DEFAULT 0,
    "adminOnly" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "Settings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "shareBaseUrl" TEXT,
    "updatedAt" DATETIME NOT NULL,
    "adminUsername" TEXT DEFAULT 'admin',
    "adminHash" TEXT,
    "visitorUsername" TEXT DEFAULT 'visitor',
    "visitorHash" TEXT,
    "welcomeMessage" TEXT DEFAULT '',
    "enableCloudAI" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "DeletedPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "filename" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "exifDate" DATETIME,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "type" TEXT NOT NULL DEFAULT 'image',
    "thumbnailPath" TEXT,
    "livePhotoVideoPath" TEXT,
    "tagsJson" TEXT NOT NULL DEFAULT '[]',
    "originalCreatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "CarouselPhoto_order_idx" ON "CarouselPhoto"("order");

-- CreateIndex
CREATE INDEX "Photo_date_idx" ON "Photo"("date");

-- CreateIndex
CREATE INDEX "Photo_order_idx" ON "Photo"("order");

-- CreateIndex
CREATE INDEX "Photo_type_idx" ON "Photo"("type");

-- CreateIndex
CREATE INDEX "Tag_name_idx" ON "Tag"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ShareLink_url_key" ON "ShareLink"("url");

-- CreateIndex
CREATE INDEX "ShareLink_expiryDate_idx" ON "ShareLink"("expiryDate");

-- CreateIndex
CREATE UNIQUE INDEX "DeletedPhoto_filename_key" ON "DeletedPhoto"("filename");

