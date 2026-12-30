import { z } from "zod";

export const emailSchema = z.email("Masukkan alamat email yang valid.").max(254);
export const passwordSchema = z.string().min(8, "Gunakan minimal 8 karakter.").max(72, "Gunakan maksimal 72 karakter.").refine((value) => new TextEncoder().encode(value).length <= 72, "Kata sandi terlalu panjang.");
export const codeSchema = z.string().regex(/^\d{6,10}$/, "Masukkan kode verifikasi dari email Anda.");

export const credentialsSchema = z.object({ email: emailSchema, password: passwordSchema });
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Masukkan kata sandi Anda.").max(72) });
