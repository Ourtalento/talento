"use client";

import emailjs from "@emailjs/browser";
import { useState } from "react";
import { TextField, Button, CircularProgress } from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { showError, showPromise } from "../../lib/toast";

/* ----------------------------- Validation ----------------------------- */

const schema = yup.object({
  email: yup
    .string()
    .email("Enter a valid email")
    .required("Email is required"),

  fullName: yup
    .string()
    .min(2, "Enter full name")
    .required("Full name is required"),

  message: yup
    .string()
    .min(10, "Message must be at least 10 characters")
    .required("Message is required"),
});

type FormData = yup.InferType<typeof schema>;

/* ----------------------------- MUI Styles ----------------------------- */

const inputStyles = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "#F4F0ED",
    borderRadius: "10px",

    "& fieldset": { border: "none" },
    "&:hover fieldset": { border: "none" },
    "&.Mui-focused fieldset": { border: "none" },

    "&.Mui-focused": {
      boxShadow: "0 0 0 2px rgba(0,0,0,0.08)",
    },
  },

  // ✅ LABEL DEFAULT COLOR
    "& .MuiInputLabel-root": {
      color: "#786C5C",
      fontSize: "14px",
    },

  "& .MuiInputLabel-root.Mui-focused": {
    color: "#6b7280",
  },
};

/* ----------------------------- Component ----------------------------- */

export default function ContactSection() {
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
    reset,
  } = useForm<FormData>({
    resolver: yupResolver(schema),
    mode: "onChange",
    defaultValues: {
      email: "",
      fullName: "",
      message: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);

    try {
      const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
      const templateId =
        process.env.NEXT_PUBLIC_EMAILJS_CONTACT_TEMPLATE_ID ||
        process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID;
      const publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;

      if (!serviceId || !templateId || !publicKey) {
        showError("Contact form is not configured yet.");
        return;
      }

      const submission = emailjs.send(
        serviceId,
        templateId,
        {
          full_name: data.fullName,
          email: data.email,
          message: data.message,
        },
        { publicKey }
      );

      await showPromise(submission, {
        loading: "Sending message...",
        success: "Message sent successfully.",
        error: "Could not send message. Please try again.",
      });

      reset();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto mt-6 max-w-7xl lg:max-w-[80%] sm:mt-10">
      <div className="mx-auto max-w-7xl rounded-xl px-4 py-6 lg:max-w-[80%] sm:py-8">
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-10">
          {/* LEFT CONTENT */}
          <div>
            <p className="text-sm text-gray-500 mb-3">Contact Us Today</p>

            <h2 className="text-2xl md:text-3xl font-bold text-gray-800 leading-snug">
              Drop A Request Or <br /> Feedback About Our{" "}
              <br className="hidden md:block" /> Services.
            </h2>
          </div>

          {/* FORM */}
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-3"
            noValidate
          >
            {/* Email */}
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Email address"
                  error={!!errors.email}
                  helperText={errors.email?.message}
                  sx={inputStyles}
                />
              )}
            />

            {/* Full name */}
            <Controller
              name="fullName"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Full name"
                  error={!!errors.fullName}
                  helperText={errors.fullName?.message}
                  sx={inputStyles}
                />
              )}
            />

            {/* Message */}
            <Controller
              name="message"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  multiline
                  minRows={4}
                  fullWidth
                  label="Message"
                  error={!!errors.message}
                  helperText={errors.message?.message}
                  sx={inputStyles}
                />
              )}
            />

            {/* Submit */}
            <Button
              className="w-fit tracking-widest font-bold text-2xl transition-colors duration-300"
              type="submit"
              disabled={loading}
              variant="contained"
              sx={{
                backgroundColor: isValid ? "#1f1f1f" : "#cfcfcf",
                color: "#fff",
                paddingY: "14px",
                paddingX: "24px",
                borderRadius: "999px",
                textTransform: "capitalize",
                boxShadow: "none",

                "&:hover": {
                  backgroundColor: isValid ? "#000" : "#cfcfcf",
                  boxShadow: "none",
                },
              }}
            >
              {loading ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                "Send Message"
              )}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
