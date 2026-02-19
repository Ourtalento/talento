// src/pages/RegistrationPage.tsx

import { useState } from "react";
import { TextField, MenuItem, Button, CircularProgress } from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useNavigate } from "react-router-dom";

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
    .required("Phone number is required"),
  country: yup.string().required("Country is required"),
  state: yup.string().required("State of residence is required"),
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

const countries = ["Nigeria", "Ghana", "Kenya", "United Kingdom"];
const states = ["Lagos", "Abuja", "Rivers", "Delta"];
const occupations = ["Student", "Developer", "Designer", "Other"];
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
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      country: "",
      state: "",
      occupation: "",
      referral: "",
      about: "",
    },
  });

  const onSubmit = async (data: FormValues) => {
    setLoading(true);

    try {
      // simulate API call
      await new Promise((res) => setTimeout(res, 1500));
      console.log("Form submitted:", data);
      alert("Application submitted successfully");
    } catch (err) {
      console.error(err);
      alert("Submission failed");
    } finally {
      setLoading(false);
    }
  };

  const inputStyles = {
    "& .MuiOutlinedInput-root": {
      backgroundColor: "#E5E1ED",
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
    <section className="relative">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage: "url(/homebg.svg)",
          backgroundRepeat: "no-repeat",
          backgroundSize: "",
        }}
      />
      <button
        onClick={() => navigate("/")}
        className="flex items-center space-x-2  text-black ml-4 md:ml-[10%] pt-[5%] px-4 py-2 rounded  transition"
      >
        {/* Placeholder image next to text */}
        <img
          src="/images/go back.png"
          alt="Go Back Icon"
          className="w-5 h-5 object-cover"
        />
        <span>Go Back</span>
      </button>
      <div className="absolute top-[20%] left-[3%] hidden md:block  ">
        <img src="/images/Yellow curve.png" alt="" className="floating " />
      </div>
      <div className="absolute top-[20%] right-[20%] z-0 pointer-events-none hidden md:block">
        <img src="/images/Blue spring.png" alt="" className="floating " />
      </div>
      <div className="absolute top-[40%] right-[5%] hidden md:block">
        <img src="/images/Patrick Star.png" alt="" className="floating " />
      </div>
      <div className="min-h-screen bg-pageBg flex items-center relative justify-center z-20 md:px-4 py-12">
        <div className="w-full max-w-2xl bg-[#F4F0ED] rounded-md shadow-sm py-8 px-4 md:p-10">
          {/* Header */}
          <div className="mb-6">
            <span className="inline-block bg-[#252525] text-white text-xs px-4 py-2 font-semibold mb-4">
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
                    label="Phone Number"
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

            {/* State */}
            <Controller
              name="state"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  fullWidth
                  label="State of Residence"
                  error={!!errors.state}
                  helperText={errors.state?.message}
                  sx={inputStyles}
                >
                  {states.map((item) => (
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
