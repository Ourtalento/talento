// src/pages/RegistrationPage.tsx

import emailjs from "@emailjs/browser";
import { useState } from "react";
import { TextField, MenuItem, Button, CircularProgress } from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useNavigate } from "react-router-dom";
import { showError, showPromise } from "../lib/toast";

/* ================================
   Validation Schema
================================ */

const schema = yup.object({
  firstName: yup.string().required("First name is required"),
  lastName: yup.string().required("Last name is required"),
  email: yup.string().email("Invalid email").required("Email is required"),
  phone: yup
    .string()
    .matches(/^[0-9+() -]+$/, "Invalid phone number")
    .required("WhatsApp number is required"),
  country: yup.string().required("Country is required"),
  program: yup.string().required("Program is required"),
  occupation: yup.string().required("Occupation is required"),
  referral: yup.string().required("Please tell us how you heard about us"),
  about: yup
    .string()
    .min(10, "Tell us more about yourself")
    .required("This field is required"),
});

type FormValues = yup.InferType<typeof schema>;

/* ================================
   Options (replace with API later)
================================ */

const countries = [
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "Algeria",
  "Austria",
  "Belgium",
  "Bulgaria",
  "Croatia",
  "Cyprus",
  "Czech Republic",
  "Denmark",
  "Estonia",
  "Finland",
  "France",
  "Germany",
  "Greece",
  "Hungary",
  "Iceland",
  "Ireland",
  "Italy",
  "Latvia",
  "Lithuania",
  "Luxembourg",
  "Malta",
  "Netherlands",
  "Norway",
  "Poland",
  "Portugal",
  "Romania",
  "Serbia",
  "Slovakia",
  "Slovenia",
  "Spain",
  "Sweden",
  "Switzerland",
  "Ukraine",
  "United Kingdom",
];
const programs = [
  "Talento Core Program (N45,000)",
  "Talento Private Program (N200,000)",
];
const occupations = [
  "Undergraduate",
  "Graduate",
  "Youth Corper",
  "Creator",
  "Young Professional",
];
const referrals = ["Social Media", "Friend", "Google", "Event"];

/* ================================
   Page Component
================================ */

export default function RegistrationPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      country: "",
      program: "",
      occupation: "",
      referral: "",
      about: "",
    },
  });

  const onSubmit = async (data: FormValues) => {
    setLoading(true);

    try {
      const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
      const templateId =
        import.meta.env.VITE_EMAILJS_REGISTRATION_TEMPLATE_ID ||
        import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
      const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

      if (!serviceId || !templateId || !publicKey) {
        showError("Registration form is not configured yet.");
        return;
      }

      const submission = emailjs.send(
        serviceId,
        templateId,
        {
          first_name: data.firstName,
          last_name: data.lastName,
          email: data.email,
          whatsapp_number: data.phone,
          country: data.country,
          program: data.program,
          occupation: data.occupation,
          referral: data.referral,
          about: data.about,
        },
        { publicKey }
      );

      await showPromise(submission, {
        loading: "Submitting application...",
        success: "Application submitted successfully.",
        error: "Submission failed. Please try again.",
      });

      reset();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const inputStyles = {
    "& .MuiOutlinedInput-root": {
      backgroundColor: "#FFF7F0",
      borderRadius: "10px",

      "& fieldset": {
        border: "none",
      },

      "&:hover fieldset": {
        border: "none",
      },

      "&.Mui-focused fieldset": {
        border: "none",
      },

      "&.Mui-focused": {
        boxShadow: "0 0 0 2px rgba(0,0,0,0.08)",
        backgroundColor: "#FFFDFC",
      },
    },

    // ✅ LABEL DEFAULT COLOR
    "& .MuiInputLabel-root": {
      color: "#786C5C",
      fontSize: "14px",
    },

    // ✅ LABEL FOCUSED COLOR (stops blue)
    "& .MuiInputLabel-root.Mui-focused": {
      color: "#6b7280",
    },
  };

  return (
    <section className="relative isolate min-h-screen bg-white-soft">
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-70"
        style={{
          backgroundImage: "url(/homebg.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />
      <div className="relative z-10">
        <button
          onClick={() => navigate("/")}
          className="ml-4 flex items-center space-x-2 px-4 py-2 pt-[5%] text-black transition md:ml-[10%]"
        >
          <img
            src="/images/go back.png"
            alt="Go Back Icon"
            className="h-5 w-5 object-cover"
          />
          <span>Go Back</span>
        </button>
        <div className="absolute top-60 left-[3%] hidden md:block">
          <img src="/images/Yellow curve.png" alt="" className="floating " />
        </div>
        <div className="pointer-events-none absolute right-[20%] top-60 z-0 hidden md:block">
          <img src="/images/Blue spring.png" alt="" className="floating " />
        </div>
        <div className="absolute top-100 right-[5%] hidden md:block">
          <img src="/images/Patrick Star.png" alt="" className="floating " />
        </div>
      </div>
      <div className="relative z-10 flex min-h-screen items-center justify-center py-12 md:px-4">
        <div className="w-full max-w-2xl bg-[#F4F0ED] rounded-md shadow-sm py-8 px-4 md:p-10">
          {/* Header */}
          <div className="mb-6">
            <span className="inline-block bg-primary text-white text-xs px-4 py-2 font-semibold mb-4">
              Join Talento Today
            </span>

            <h1 className="text-2xl md:text-3xl font-bold text-gray-800 leading-snug">
              Kindly, Fill the Form to <br /> Complete Your Registration
            </h1>
          </div>

          {/* Form */}
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="gap-6 flex flex-col  "
            noValidate
          >
            {/* First Name */}
            <Controller
              name="firstName"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="First Name"
                  error={!!errors.firstName}
                  helperText={errors.firstName?.message}
                  sx={inputStyles}
                />
              )}
            />

            {/* Last Name */}
            <Controller
              name="lastName"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Last Name"
                  error={!!errors.lastName}
                  helperText={errors.lastName?.message}
                  sx={inputStyles}
                />
              )}
            />

            {/* Email + Phone */}
            <div className="grid md:grid-cols-2 gap-5">
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="Email"
                    error={!!errors.email}
                    helperText={errors.email?.message}
                    sx={inputStyles}
                  />
                )}
              />

              <Controller
                name="phone"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    fullWidth
                    label="WhatsApp Number"
                    error={!!errors.phone}
                    helperText={errors.phone?.message}
                    sx={inputStyles}
                  />
                )}
              />
            </div>

            {/* Country */}
            <Controller
              name="country"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  fullWidth
                  label="Country"
                  error={!!errors.country}
                  helperText={errors.country?.message}
                  sx={inputStyles}
                >
                  {countries.map((item) => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />

            {/* Program */}
            <Controller
              name="program"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  fullWidth
                  label="Choose Program"
                  error={!!errors.program}
                  helperText={errors.program?.message}
                  sx={inputStyles}
                >
                  {programs.map((item) => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />

            {/* Occupation */}
            <Controller
              name="occupation"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  fullWidth
                  label="Select Occupation"
                  error={!!errors.occupation}
                  helperText={errors.occupation?.message}
                  sx={inputStyles}
                >
                  {occupations.map((item) => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />

            {/* Referral */}
            <Controller
              name="referral"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  fullWidth
                  label="How did you hear about Us?"
                  error={!!errors.referral}
                  helperText={errors.referral?.message}
                  sx={inputStyles}
                >
                  {referrals.map((item) => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />

            {/* About */}
            <Controller
              name="about"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  multiline
                  minRows={4}
                  fullWidth
                  label="Tell Us a bit About Yourself"
                  error={!!errors.about}
                  helperText={errors.about?.message}
                  sx={inputStyles}
                />
              )}
            />

            {/* Submit */}
            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={loading}
              sx={{
                backgroundColor: "#1f1f1f",
                paddingY: "14px",
                borderRadius: "10px",
                textTransform: "none",
                fontWeight: 600,
                "&:hover": { backgroundColor: "#000" },
              }}
            >
              {loading ? (
                <CircularProgress size={22} color="inherit" />
              ) : (
                "Apply"
              )}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
