CREATE TABLE "images" (
	"id" serial PRIMARY KEY NOT NULL,
	"imageName" text NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "images_imageName_unique" UNIQUE("imageName")
);
