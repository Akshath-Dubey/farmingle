import { z } from "zod";
import { CATEGORIES, ORDER_STATUSES, UNITS } from "./types";

const phone = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number");

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Name is too short").max(80),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters").max(100),
    role: z.enum(["consumer", "farmer"]),
    phone: phone.optional().or(z.literal("")),
    farmName: z.string().trim().max(100).optional(),
    location: z.string().trim().max(100).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.role === "farmer") {
      if (!v.farmName || v.farmName.length < 2)
        ctx.addIssue({ code: "custom", path: ["farmName"], message: "Farm name is required" });
      if (!v.location || v.location.length < 2)
        ctx.addIssue({ code: "custom", path: ["location"], message: "Farm location is required" });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(CATEGORIES),
  description: z.string().trim().max(500).default(""),
  price: z.coerce.number().positive("Price must be greater than 0").max(100000),
  unit: z.enum(UNITS),
  stock: z.coerce.number().int().min(0).max(100000),
  organic: z.coerce.boolean().default(false),
  emoji: z.string().trim().min(1).max(8).default("🥬"),
});

export const productUpdateSchema = productSchema.partial().extend({
  active: z.boolean().optional(),
});

export const checkoutSchema = z.object({
  items: z
    .array(z.object({ productId: z.number().int().positive().max(2_147_483_647), quantity: z.number().int().min(1).max(100) }))
    .min(1, "Your cart is empty")
    .max(50),
  address: z.string().trim().min(10, "Please enter a complete delivery address").max(300),
  phone,
  notes: z.string().trim().max(300).optional(),
});

export const statusSchema = z.object({ status: z.enum(ORDER_STATUSES) });

export const reviewSchema = z.object({
  productId: z.number().int().positive().max(2_147_483_647),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).default(""),
});

export const farmProfileSchema = z.object({
  farmName: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(100),
  bio: z.string().trim().max(1000).default(""),
  phone: phone.optional().or(z.literal("")),
});
