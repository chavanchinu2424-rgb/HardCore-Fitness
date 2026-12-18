
import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "crypto";
import { adminAuth, adminDb } from "@/lib/firebase-admin";



const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(request: NextRequest) {
  try {
    // 1. Verify Firebase Authentication token.
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Authentication token is required." },
        { status: 401 }
      );
    }

    const token = authorization.substring(7);
    const decodedToken = await adminAuth.verifyIdToken(token);
    const authenticatedUid = decodedToken.uid;

    // 2. Read the uploaded file and upload purpose.
    const formData = await request.formData();

    const file = formData.get("file");
    const purpose = formData.get("purpose");
    const requestedTargetUid = formData.get("targetUid");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a valid image file." },
        { status: 400 }
      );
    }

    if (
      purpose !== "registration" &&
      purpose !== "admin"
    ) {
      return NextResponse.json(
        { error: "Invalid upload purpose." },
        { status: 400 }
      );
    }

    // 3. Validate file type and size.
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG and WebP images are allowed." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_PHOTO_SIZE) {
      return NextResponse.json(
        { error: "Image size must be greater than 0 and no more than 5 MB." },
        { status: 400 }
      );
    }

    // 4. Registration uploads are restricted to the signed-in user.
    let targetUid = authenticatedUid;

    if (purpose === "registration") {
      if (
        requestedTargetUid &&
        requestedTargetUid !== authenticatedUid
      ) {
        return NextResponse.json(
          { error: "You can only upload your own registration photo." },
          { status: 403 }
        );
      }
    }

    // 5. Admin uploads require an existing admin role.
    if (purpose === "admin") {
      const adminProfile = await adminDb
        .collection("users")
        .doc(authenticatedUid)
        .get();

      if (!adminProfile.exists || adminProfile.data()?.role !== "admin") {
        return NextResponse.json(
          { error: "Only authorized administrators can upload member photos." },
          { status: 403 }
        );
      }

      if (typeof requestedTargetUid === "string" && requestedTargetUid.trim()) {
        targetUid = requestedTargetUid.trim();
      }
    }

    // 6. Confirm Cloudinary configuration.
    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      throw new Error("Cloudinary environment variables are missing.");
    }

    // 7. Upload the image securely from the server.
    const buffer = Buffer.from(await file.arrayBuffer());

    const uploadResult = await new Promise<{
      secure_url: string;
      public_id: string;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `member-photos/${targetUid}`,
          public_id: randomUUID(),
          resource_type: "image",
          overwrite: false,
        },
        (error, result) => {
          if (error || !result) {
            reject(error || new Error("Cloudinary upload failed."));
            return;
          }

          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
        }
      );

      stream.end(buffer);
    });

    // 8. Return the image details to the frontend.
    return NextResponse.json({
      success: true,
      photoUrl: uploadResult.secure_url,
      photoPublicId: uploadResult.public_id,
    });
  } catch (error) {
    console.error("Member photo upload error:", error);

    return NextResponse.json(
      { error: "Photo upload failed. Please try again." },
      { status: 500 }
    );
  }
}
