import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * A mobile app sign-in. Only a hash of the refresh token is stored. Each
 * refresh replaces the token, and a replaced token used again revokes every
 * sign-in of that user (it was copied).
 */
const appRefreshTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedBy: { type: String, default: null },
    device: { type: String, default: "", trim: true, maxlength: 120 },
  },
  { timestamps: true }
);

// MongoDB removes expired sign-ins by itself.
appRefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AppRefreshTokenDocument = InferSchemaType<typeof appRefreshTokenSchema> & { _id: string };

export const AppRefreshToken =
  models.AppRefreshToken || model("AppRefreshToken", appRefreshTokenSchema);
