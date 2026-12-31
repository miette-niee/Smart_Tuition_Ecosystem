import { z } from "zod";
import { Role } from "@prisma/client";

export const credentialsSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, "Enter your full name."),
    email: z.string().email("Enter a valid email address."),
    phone: z
      .string()
      .min(7, "Enter a contact number so the center can reach you."),
    password: z
      .string()
      .min(10, "Use at least 10 characters."),
    confirmPassword: z.string(),
    role: z.nativeEnum(Role),
    gradeLevelId: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  })
  .refine(
    (data) => data.role !== Role.STUDENT || (data.gradeLevelId?.length ?? 0) > 0,
    {
      message: "Select the student's current form/level.",
      path: ["gradeLevelId"],
    },
  );

export const changePasswordSchema = z
  .object({
    password: z
      .string()
      .trim()
      .min(8, "Use at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one digit.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character.")
      .refine((value) => !/\s/.test(value), "No spaces allowed."),
    confirmPassword: z.string().trim(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  });
