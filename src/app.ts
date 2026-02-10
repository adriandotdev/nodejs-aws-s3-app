import {
	DeleteObjectCommand,
	GetObjectCommand,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import dotenv from "dotenv";
import "dotenv/config";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import express, { Request, Response } from "express";
import multer from "multer";
import { images } from "./db/schema";
import { randomImageName } from "./lib/utils";

const API_URL = process.env.API_BASE_URL;

const db = drizzle(process.env.DATABASE_URL!);

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

dotenv.config();

const bucketName = process.env.BUCKET_NAME;
const bucketRegion = process.env.BUCKET_REGION;
const accessKey = process.env.ACCESS_KEY;
const secretAccessKey = process.env.SECRET_ACCESS_KEY;

const s3 = new S3Client({
	credentials: {
		accessKeyId: accessKey!,
		secretAccessKey: secretAccessKey!,
	},
	region: bucketRegion,
});
const app = express();

app.use(express.json());

app.post(
	"/api/v1/images/upload",
	upload.single("image"),
	async (req: Request, res: Response) => {
		const imageName = randomImageName();

		const command = new PutObjectCommand({
			Bucket: bucketName,
			Key: imageName,
			Body: req.file?.buffer,
			ContentType: req.file?.mimetype,
		});

		const newImage = await db
			.insert(images)
			.values({
				imageName,
			})
			.returning({ id: images.id });

		await s3.send(command);

		res.setHeader("Location", `${API_URL}/api/v1/images/${newImage[0].id}`);

		return res.status(201).json({
			message: "Image successfully uploaded!",
		});
	},
);

app.get("/api/v1/images/:id", async (req: Request, res: Response) => {
	const { id } = req.params;

	if (!id)
		return res.status(400).json({ message: "Image ID must be provided" });

	const [image] = await db
		.select({ id: images.id, imageName: images.imageName })
		.from(images);

	if (!image) return res.status(404).json({ message: "Image not found" });

	const command = new GetObjectCommand({
		Bucket: bucketName,
		Key: image.imageName,
	});
	const url = await getSignedUrl(s3, command, { expiresIn: 3600 });

	return res.status(200).json({
		message: "Image successfully retrieved.",
		url,
	});
});

app.delete("/api/v1/images/:id", async (req: Request, res: Response) => {
	const { id } = req.params;

	if (!id)
		return res.status(400).json({ message: "Image id must be provided" });

	const [image] = await db
		.select({
			name: images.imageName,
		})
		.from(images)
		.where(eq(images.id, +id));

	if (!image) return res.status(404).json({ message: "Image not found" });

	const command = new DeleteObjectCommand({
		Bucket: bucketName,
		Key: image.name as string,
	});

	await db.delete(images).where(eq(images.id, +id));

	await s3.send(command);

	return res.status(200).json({
		message: "Image successfully deleted.",
	});
});

export default app;
