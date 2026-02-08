import crypto from "crypto";

export const randomImageName = () => crypto.randomBytes(32).toString("hex");
